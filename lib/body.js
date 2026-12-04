// Read a JSON request body. Bad JSON becomes a 400 for the caller, not a 500.
export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); }
  catch { throw Object.assign(new Error('Bad JSON'), { status: 400 }); }
}
