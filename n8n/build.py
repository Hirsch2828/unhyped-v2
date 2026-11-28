"""Builds hourly-update.json from the Code-node scripts in src/. Run: python3 n8n/build.py"""
import json, pathlib
here = pathlib.Path(__file__).parent
src = lambda f: (here / 'src' / f).read_text()
SB = 'https://jkmsxmqlixegztkuefix.supabase.co/rest/v1'
GEM = 'https://generativelanguage.googleapis.com/v1beta/models/'

def sb(name, pos, method, url, body=None, extra=None):
    p = {"method": method, "url": url, "authentication": "predefinedCredentialType",
         "nodeCredentialType": "supabaseApi", "options": {}}
    if body:
        p.update({"sendHeaders": True, "headerParameters": {"parameters": [{"name": "Prefer", "value": "return=minimal"}]},
                  "sendBody": True, "specifyBody": "json", "jsonBody": body})
    n = {"parameters": p, "name": name, "type": "n8n-nodes-base.httpRequest", "typeVersion": 4.2, "position": pos}
    if extra: n.update(extra)
    return n

def gemini(name, pos, model_key, req_key):
    return {"parameters": {"method": "POST", "url": "=" + GEM + "{{ $('Config').first().json." + model_key + " }}:generateContent",
            "authentication": "genericCredentialType", "genericAuthType": "httpHeaderAuth",
            "sendBody": True, "specifyBody": "json", "jsonBody": "={{ JSON.stringify($json." + req_key + ") }}",
            "options": {"timeout": 120000, "batching": {"batch": {"batchSize": 1, "batchInterval": 4000}}}},
            "name": name, "type": "n8n-nodes-base.httpRequest", "typeVersion": 4.2, "position": pos,
            "retryOnFail": True, "maxTries": 5, "waitBetweenTries": 5000,
            "onError": "continueRegularOutput"}

def code(name, pos, file):
    return {"parameters": {"jsCode": src(file)}, "name": name, "type": "n8n-nodes-base.code", "typeVersion": 2, "position": pos}

nodes = [
    {"parameters": {"rule": {"interval": [{"field": "hours", "hoursInterval": 1}]}}, "name": "Every hour",
     "type": "n8n-nodes-base.scheduleTrigger", "typeVersion": 1.2, "position": [0, 0]},
    {"parameters": {}, "name": "Run by hand", "type": "n8n-nodes-base.manualTrigger", "typeVersion": 1, "position": [0, 200]},
    {"parameters": {"assignments": {"assignments": [
        {"id": "1", "name": "topic_slug", "value": "tesla", "type": "string"},
        {"id": "2", "name": "filter_model", "value": "gemini-3.1-flash-lite", "type": "string"},
        {"id": "3", "name": "write_model", "value": "gemini-3.5-flash", "type": "string"},
        {"id": "4", "name": "hours_back", "value": 6, "type": "number"},
        {"id": "5", "name": "max_articles", "value": 30, "type": "number"},
        {"id": "6", "name": "min_importance", "value": 3, "type": "number"}]}, "options": {}},
     "name": "Config", "type": "n8n-nodes-base.set", "typeVersion": 3.4, "position": [220, 100]},
    sb("Get topic", [440, 100], "GET", "=" + SB + "/topics?slug=eq.{{ $json.topic_slug }}&active=eq.true&select=*"),
    sb("Update last_run_at", [660, 300], "PATCH", "=" + SB + "/topics?id=eq.{{ $json.id }}",
       body='={{ JSON.stringify({ last_run_at: $now.toUTC().toISO() }) }}'),
    sb("Get recent stories", [660, 100], "GET",
       "=" + SB + "/stories?topic_id=eq.{{ $json.id }}&created_at=gte.{{ $now.minus({hours: 48}).toUTC().toISO() }}&select=id,headline,sections,sources,edited_by_admin",
       extra={"alwaysOutputData": True}),
    code("Collect RSS", [880, 100], "collect-rss.js"),
    gemini("Filter (Flash-Lite)", [1100, 100], "filter_model", "filter_request"),
    code("Group stories", [1320, 100], "group-stories.js"),
    gemini("Write (Flash)", [1540, 100], "write_model", "writer_request"),
    code("Validate & build row", [1760, 100], "validate.js"),
    {"parameters": {"conditions": {"options": {"caseSensitive": True, "typeValidation": "strict"},
        "conditions": [{"id": "c1", "leftValue": "={{ $json.mode }}", "rightValue": "insert",
                        "operator": {"type": "string", "operation": "equals"}}], "combinator": "and"}, "options": {}},
     "name": "New story?", "type": "n8n-nodes-base.if", "typeVersion": 2, "position": [1980, 100]},
    sb("Insert story", [2200, 0], "POST", SB + "/stories", body="={{ JSON.stringify($json.body) }}"),
    sb("Update story", [2200, 200], "PATCH", "=" + SB + "/stories?id=eq.{{ $json.id }}", body="={{ JSON.stringify($json.body) }}"),
]
for n in nodes:
    n["id"] = n["name"].lower().replace(" ", "-").replace("(", "").replace(")", "").replace("&", "and")

def link(a, b, out=0): return (a, b, out)
edges = [link("Every hour", "Config"), link("Run by hand", "Config"), link("Config", "Get topic"),
         link("Get topic", "Get recent stories"), link("Get topic", "Update last_run_at"),
         link("Get recent stories", "Collect RSS"), link("Collect RSS", "Filter (Flash-Lite)"),
         link("Filter (Flash-Lite)", "Group stories"), link("Group stories", "Write (Flash)"),
         link("Write (Flash)", "Validate & build row"), link("Validate & build row", "New story?"),
         link("New story?", "Insert story", 0), link("New story?", "Update story", 1)]
conns = {}
for a, b, o in edges:
    outs = conns.setdefault(a, {"main": []})["main"]
    while len(outs) <= o: outs.append([])
    outs[o].append({"node": b, "type": "main", "index": 0})

wf = {"name": "Unhyped v2 - hourly update", "nodes": nodes, "connections": conns, "settings": {"executionOrder": "v1"}}
(here / 'hourly-update.json').write_text(json.dumps(wf, indent=2, ensure_ascii=False))
print("built", len(nodes), "nodes")
