# 1. Overview

## The problem
Talent Acquisition work is spread across too many places: JD in Word, posts on 5 sites, candidates in a sheet, tests in Coderbyte, interviews in the calendar, reports made by hand every Friday. Data gets lost between steps.

## The idea
One light tool that keeps **every step in one box** and carries the data from start to final hire, with AI doing the boring parts.

## The flow

```
Company profile (values, culture, benefits)
        ↓
Positions — open now + planned for the future, with headcount
        ↓
JD & Post — AI writes JD in your voice → "Copy & open" on each job site
        ↓
Sourcing — smart search links (no LinkedIn connect needed) → paste results → AI ranks who to reach out to
        ↓            ↖ Browser extension: capture any profile in 1 click
Pipeline — Sourced → Contacted → Test sent → Test passed → Interview → Offer → Hired / Rejected
        ↓   one button for 1 person or a whole group: Reach out · Send test · Schedule · Reject
Reports — daily / weekly / monthly, headcount start → hire, sources, days to hire, AI summary
```

## Two products, one codebase

| | Extension (free) | Website |
|---|---|---|
| Who | Recruiters who want to try fast | Teams / companies |
| Capture profiles from any page | ✅ | – (paste instead) |
| Full dashboard | ✅ (opens inside the extension) | ✅ |
| Hosting needed | No | Free static host (GitHub Pages / Netlify) |
| Later: team login + shared data | – | ✅ (see roadmap) |

Both use the **same `app/` folder**, so every improvement reaches both.

## Design rules (keep these when you add features)
1. **Light first.** No framework, no heavy library. If a feature needs a server, put it behind an option.
2. **AI helps, never blocks.** Every AI button has a non-AI fallback.
3. **One click where possible.** Prefill everything; the user only checks and sends.
4. **The user owns the data.** Local by default, export anytime.
5. **Log every action.** Reports are built from the action log, so they are always right.
