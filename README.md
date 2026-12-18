# Talent Hub — lightweight Talent Acquisition (website + Chrome extension)

One small tool for the whole hiring flow:
**company info → positions (now & future) → JD → post everywhere → source → shortlist → test → interview → hire → reports.**

- **Zero cost:** no server, no database bill. Runs in the browser. Host the website free.
- **Lightweight:** plain HTML + CSS + JavaScript. No npm, no framework, no build step. About 100 KB.
- **AI everywhere:** uses a **free** AI key (Google Gemini or Groq). Works without AI too (simpler templates and keyword scoring).
- **Two ways to use it:** as a **website**, or as a **Chrome extension** that captures candidates from any page.
- **Easy to move:** all your data exports to one JSON file. The code is simple to move to any host or to a real backend later.

---

## Bangla quick start (সংক্ষেপে)

1. `app/index.html` browser e open korlei website cholbe. Free hosting er jonno `docs/02-setup.md` dekho.
2. Extension: `./scripts/build.sh` chalao → Chrome e `chrome://extensions` → Developer mode ON → **Load unpacked** → `dist/extension` folder select koro.
3. Settings e giye free Gemini key dao (aistudio.google.com/apikey). Test link (Coderbyte) ar booking link (Calendly) dao.
4. Company page e values/culture dao → Positions e role add koro → JD & Post → Sourcing → Pipeline → Reports.
5. Proti shoptahe Settings theke **Export** kore backup rakho.

---

## Folder map

```
talent-hub/
├── app/                  ← the website (also used inside the extension)
│   ├── index.html
│   ├── icon.svg
│   ├── css/style.css     ← all styling (change colors at the top)
│   └── js/
│       ├── app.js        ← menu + page switching
│       ├── store.js      ← ALL data: save, load, backup (swap this to add a backend)
│       ├── ai.js         ← ALL AI calls and prompts
│       ├── actions.js    ← one-button actions: reach out, send test, schedule, reject
│       ├── utils.js      ← small helpers (email/calendar links, scoring, CSV…)
│       └── views/        ← one file per screen
├── extension/            ← Chrome extension (manifest, popup, icons)
├── scripts/build.sh      ← makes dist/website and dist/extension (+ zip)
└── docs/                 ← simple documentation (start here)
```

## Docs

| File | What it covers |
|---|---|
| [docs/01-overview.md](docs/01-overview.md) | What the product does, who it's for, the flow |
| [docs/02-setup.md](docs/02-setup.md) | Run it, install the extension, host the website free, get a free AI key |
| [docs/03-user-guide.md](docs/03-user-guide.md) | How to use each screen, step by step |
| [docs/04-architecture.md](docs/04-architecture.md) | How the code works, data model, how to change or move it |
| [docs/05-roadmap.md](docs/05-roadmap.md) | What comes next: sync, team login, auto email reports, paid plan |
| [docs/06-privacy-and-rules.md](docs/06-privacy-and-rules.md) | Data privacy, LinkedIn rules, safe use |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each version |
