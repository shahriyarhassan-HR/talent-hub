# 4. Architecture (for you or any developer)

## The short version
- Plain **HTML + CSS + JavaScript modules**. No framework, no npm. Any developer can read it.
- **One app, two shells:** `app/` is the website. The build copies it into the extension as `extension/app/`.
- **Three central files:** `store.js` (data), `ai.js` (AI), `actions.js` (one-button actions). Screens in `views/` only draw and call these.

```
 views/*.js  ──►  store.js   (data: positions, candidates, events, settings)
     │       ──►  ai.js      (prompts + provider calls)
     └──────────► actions.js (email / calendar / stage changes) ──► store.js
 extension/popup.js uses the same store.js, ai.js, actions.js
```

## Data model (saved as one JSON object, key `talenthub:v1`)
```js
{
  company:   { name, website, about, values, culture, benefits, locations, hiringProcess },
  positions: [{ id, title, department, status, headcount, location, workType, expMin, expMax,
                skills[], niceToHave[], salary, targetDate, notes, jd, social, sourcingPlan,
                createdAt, openedAt }],
  candidates:[{ id, name, title, location, expYears, skills[], email, phone, profileUrl, source,
                notes, positionId, stage, score, scoreReasons, interviewAt, hiredAt,
                history:[{stage, at}], createdAt }],
  events:    [{ id, type, at, candidateId?, positionId?, from?, to?, board?, source? }],
  snapshots: [{ day, openPositions, headcountNeeded, byStage:{...} }],
  settings:  { aiProvider, apiKey, model, mailClient, senderName, senderEmail,
               schedulingLink, testLink, interviewMinutes, interviewers, templates:{...} }
}
```
**Events are the source of truth for reports.** Any new action should call `logEvent(type, {...})` or `moveStage()`.

## How to add things
| You want to… | Do this |
|---|---|
| Add a screen | New file in `app/js/views/` with `export function render(el, params)`, add it to `routes` in `app.js`, add a link in `index.html` |
| Add a stage | Add to `STAGES` in `store.js` |
| Add a job site | Add to `BOARDS` in `views/jobpost.js` |
| Change an AI prompt | Edit the function in `ai.js` |
| Add an AI provider | Add to `PROVIDERS` in `ai.js` (OpenAI-compatible ones only need `base` and `model`) and to `host_permissions` in `extension/manifest.json` |
| Change colors | `:root` in `css/style.css` |
| Change weekend days for scheduling | `nextWorkSlot()` in `utils.js` (now skips Fri/Sat) |

## Moving to a real backend (when you need team login & sync)
Only `store.js` changes. The screens stay the same.
1. Create a free **Supabase** project (Postgres + login, free tier).
2. Make tables `positions`, `candidates`, `events`, `company`, `settings` with an `org_id` column; turn on Row Level Security so each company sees only its own rows.
3. In `store.js`, keep the same function names (`addCandidate`, `moveStage`, …) but also write to Supabase; on load, read from Supabase into `state`.
4. Keep localStorage as an offline cache.
Firebase or PocketBase work the same way. Because all data goes through `store.js`, this is a contained change.

## Moving the AI key off the browser (for a paid/team version)
Today the key lives in the user's browser and calls the AI directly (fine for "bring your own free key"). For a hosted paid version, add one small serverless function (Cloudflare Workers / Supabase Edge Functions, both have free tiers) that holds your key, and point `ask()` in `ai.js` to it.

## Versioning
- Bump `version` in `extension/manifest.json` → run `./scripts/build.sh` → add a line in `CHANGELOG.md`.
- Use Git. Commit small. Tag releases (`v0.1.0`).
