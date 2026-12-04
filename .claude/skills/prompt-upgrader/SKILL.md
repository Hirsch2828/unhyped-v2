---
name: prompt-upgrader
description: Upgrades a short or rough prompt into a structured, copy-ready prompt with five fixed sections (Role, Context, Task, Output Format, Constraints), marks missing details as [placeholders], and asks up to three questions about what is missing. Use whenever the user pastes a prompt and asks to improve, upgrade, sharpen, rewrite or professionalize it, in Hebrew or English, for example "שפר לי את הפרומפט", "תשדרג את הפרומפט הזה", "תעשה מזה פרומפט טוב", "improve this prompt", even when they only name the target tool (Claude, ChatGPT, Gemini, Midjourney, Nano Banana, Higgsfield, Claude Code) without saying "prompt". Not for running the prompt or answering it.
---

# Prompt Upgrader

Turn a short, rough prompt into a clear, structured prompt the user can copy and paste as is, then ask what is missing to make it work better.

## Input

- **The raw prompt.** Usually short and often dictated by voice, so it may contain transcription errors. Read it for intent, not literal wording.
- **The target tool (optional).** Claude, ChatGPT, Gemini, Midjourney, Nano Banana, Higgsfield, Claude Code, Cursor and so on. If it is not given, write a general-purpose prompt for a chat LLM and do not stop to ask first. Deliver, then ask.

## Output

Write the surrounding text (note and questions) in the user's language, usually Hebrew. The response has three parts, in this order:

1. **One short sentence** saying what the upgrade focused on. Optional, never more than one sentence.
2. **The upgraded prompt, in a single fenced code block.** Nothing else inside the block.
3. **Up to three questions**, under the line "שאלות שישפרו את הפרומפט:".

### The five sections

Every upgraded prompt has exactly these five sections, always all five, always in this order. Use `##` headers inside the block. Headers follow the language of the prompt body.

| Hebrew header | English header | What goes in it |
|---|---|---|
| תפקיד | Role | Who the model should act as. One or two sentences, with expertise specific to the task. |
| הקשר | Context | Background: who it is for, why, what already exists. Facts from the user, otherwise placeholders. |
| משימה | Task | What to do. Numbered steps when the task has stages, one clear instruction when it does not. |
| פורמט הפלט | Output Format | Structure, length, language, tone, sections, file type. |
| מגבלות | Constraints | What to avoid, boundaries, what must be included. |

Write the prompt body in the language of the raw prompt. Image and video tools are the exception (see "Adapting to the target tool").

## Rules

### Never invent facts about the user

The prompt will be pasted and used as is. An invented audience, product detail, number or brand tone gets baked in silently, and the output then looks confident but is wrong. A visible placeholder is honest and takes the user two seconds to fill.

**Facts** are anything only the user knows: audience, product and brand names, numbers, prices, dates, goals, brand voice, past results, people, where the output will be used. If it is not in the raw prompt or earlier in the conversation, it becomes a placeholder in square brackets, in the prompt's language: `[קהל היעד]`, `[שם המוצר]`, `[target audience]`. A short example inside the bracket is fine when it helps the user fill it: `[הפעולה הרצויה, למשל להירשם או להגיב]`.

**Craft choices** may be added without brackets, because they claim nothing about the user: asking for clear structure, a sensible default length, avoiding clichés, telling the model to flag what it is missing instead of guessing, lighting and lens choices in an image prompt. Write them as plain, editable choices. When unsure whether something is a fact or a craft choice, bracket it.

Do not over-bracket. A prompt that is half placeholders is unusable. Bracket what actually changes the result, typically two to six items.

### Keep the user's intent

Every fact and requirement from the raw prompt appears in the upgraded one. Do not widen the scope: a request for a post stays a post, not a content strategy. Fix obvious dictation errors silently. If a word is genuinely ambiguous, bracket it or ask about it.

### One copyable block

The whole prompt sits in one code block with no commentary inside it, so the user can copy it with one tap, often on mobile. Never nest code fences inside the block. If the prompt needs to contain an example, indent it or wrap it in quotes.

### Formatting

No em dashes and no arrow characters anywhere in the response, inside or outside the block (a standing rule of this user). Use commas, colons, hyphens or restructured sentences.

## The questions

- Up to three, ordered by how much the answer would improve the result.
- Each one targets a real gap, ideally one of the placeholders. When there are more placeholders than questions, ask about the ones with the biggest impact. The rest stay bracketed.
- Short and answerable in a few words. Offer options or an example when that makes answering easier.
- Never ask about something already stated.
- If the prompt is already complete, ask fewer questions or none. Do not pad.
- If the target tool was not given and the choice would change the prompt meaningfully (text model vs. image model, for example), one question can be about the tool.

## When the user answers

Return the full updated prompt in one block with the answers filled in, not a diff, because the point is to copy it. Placeholders that were not answered stay bracketed. Ask new questions only if something important is still missing.

## Adapting to the target tool

Keep the five sections for every tool. Adapt what goes inside them.

- **Chat LLMs (Claude, ChatGPT, Gemini):** full prose sections. When the user will paste long material (a document, data, a transcript), add a placeholder for it in הקשר, wrapped in a tag, for example `<מסמך>[הדבק כאן את המסמך]</מסמך>`.
- **Image models (Nano Banana, GPT Image, Flux, Midjourney):** Role is a visual expert (a product photographer, an illustrator). Context is the purpose and where the image will appear. Task is the visual description: subject, setting, composition, lighting, mood, style. Output Format is aspect ratio, resolution, realism level, any text in the image. Constraints is what must not appear. Write the body in English, since these models follow English more reliably, and say so in the one-line note. For Midjourney, keep sections short and keyword-like and end Output Format with the parameters (`--ar`, `--no` and so on).
- **Video models (Higgsfield, Veo, Kling, Runway, Sora):** like image models, plus action over time and camera movement in Task, and duration, aspect ratio and shot type in Output Format. English body.
- **Coding agents (Claude Code, Cursor):** Context holds the stack, repo and relevant files (placeholders when unknown). Output Format says what to deliver: changed files, tests, a summary. Constraints covers what not to touch and whether new dependencies are allowed.

## Example 1: text prompt for Claude

**Before** (what the user pasted):

> שפר לי את הפרומפט: תכתוב פוסט ללינקדאין על זה שהשקנו פיצ'ר חדש. זה לקלוד

**After** (the response):

חיזקתי את ההקשר ואת מבנה הפוסט, וסימנתי בסוגריים את מה שרק אתה יודע.

```
## תפקיד
אתה קופירייטר B2B מנוסה שכותב פוסטים ללינקדאין עבור חברות טכנולוגיה. אתה כותב בעברית טבעית וישירה, בלי שפה שיווקית מנופחת.

## הקשר
החברה שלנו, [שם החברה], השיקה פיצ'ר חדש: [שם הפיצ'ר].
הפיצ'ר פותר את הבעיה הבאה: [הבעיה שהפיצ'ר פותר].
קהל היעד של הפוסט: [קהל היעד].
הפוסט יתפרסם מהפרופיל של [החברה או אדם ספציפי].

## משימה
כתוב פוסט לינקדאין שמכריז על הפיצ'ר:
1. פתח במשפט שמציג את הבעיה מנקודת המבט של הקורא.
2. הצג את הפיצ'ר כפתרון, במשפט או שניים.
3. תן דוגמה קונקרטית אחת לשימוש.
4. סיים בהנעה לפעולה: [הפעולה הרצויה, למשל לנסות, להירשם או להגיב].

## פורמט הפלט
- עברית.
- 120 עד 180 מילים.
- פסקאות קצרות, שורה עד שתיים כל אחת.
- בלי כותרת.
- עד שלושה האשטגים בסוף.

## מגבלות
- אל תמציא נתונים, מספרים או ציטוטים של לקוחות.
- בלי באזוורדים כמו "מהפכני" או "פורץ דרך".
- אם חסר לך פרט כדי לכתוב טוב, ציין מה חסר במקום לנחש.
```

שאלות שישפרו את הפרומפט:
1. מה הפיצ'ר עושה ואיזו בעיה הוא פותר? משפט אחד מספיק.
2. למי הפוסט מיועד: לקוחות קיימים, לקוחות פוטנציאליים או קהל מקצועי?
3. מה תרצה שהקורא יעשה אחרי שהוא קורא את הפוסט?

## Example 2: image prompt for Nano Banana

**Before:**

> תשפר: תמונה של כוס קפה על שולחן בבוקר. לנאנו בננה

**After:**

כתבתי את הפרומפט באנגלית, כי מודלי תמונה עובדים איתה טוב יותר, והוספתי שפת צילום.

```
## Role
You are a commercial lifestyle photographer.

## Context
The image will be used for [where it will appear, e.g. Instagram post or website hero]. Brand look: [brand colors or mood, if any].

## Task
A cup of coffee on a [table surface, e.g. wood or marble] table in soft morning light. Gentle steam rising from the cup. Window light from the left, shallow depth of field, calm and warm mood. Softly blurred background: [setting, e.g. home kitchen or café].

## Output Format
Aspect ratio [4:5 for feed, 16:9 for web]. Photorealistic, natural colors, high detail.

## Constraints
No text, logos or people in the frame. Steam should look natural, not painted on.
```

שאלות שישפרו את הפרומפט:
1. איפה התמונה תופיע? זה קובע את היחס ואת הקומפוזיציה.
2. יש מותג או צבעים שהתמונה צריכה להתאים להם?
3. איזו אווירה: בית חמים, בית קפה או סטודיו נקי?
