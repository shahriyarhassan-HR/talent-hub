# 2. Setup (all free)

## A. Try it on your computer (1 minute)
Browsers block JavaScript modules from `file://`, so run a tiny local server:

```bash
cd app
python3 -m http.server 8080      # or: npx serve
```
Open http://localhost:8080

## B. Build the two packages
```bash
./scripts/build.sh
```
You get:
- `dist/website/` → upload to a host
- `dist/extension/` → load in Chrome
- `dist/talent-hub-extension-vX.Y.Z.zip` → share or upload to the Chrome Web Store

(On Windows, run it in Git Bash, or just copy `app/` into `extension/app/` by hand.)

## C. Install the extension
1. Open `chrome://extensions` (works in Chrome, Edge, Brave).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** → pick the `dist/extension` folder.
4. Pin the icon. Click it on any profile page → **Capture this page**.
5. Click **Open dashboard** to use the full app inside the extension.

**Give it to other people for free:** send them the zip (they unzip and do step 1-3), or publish on the Chrome Web Store (one-time $5 developer fee, the only cost in this guide; optional).

## D. Host the website free (pick one)
**GitHub Pages**
1. Create a GitHub repo, push this project.
2. Repo → Settings → Pages → Source: `GitHub Actions` or `Deploy from branch`, folder `/app` (or push `dist/website` to a `gh-pages` branch).
3. Your site: `https://<username>.github.io/<repo>/`

**Netlify / Cloudflare Pages**
Drag and drop the `dist/website` folder on app.netlify.com/drop. Done.

## E. Free AI key (needed only for ✨ buttons)
| Provider | Where | Notes |
|---|---|---|
| Google Gemini | https://aistudio.google.com/apikey | Recommended. Generous free tier. |
| Groq | https://console.groq.com/keys | Very fast, free tier. |
| OpenRouter | https://openrouter.ai/keys | Has `:free` models. |

Paste the key in **Settings → AI**, click **Test AI**. Free tiers have daily limits; if you hit one, wait or switch provider. Free model names change over time — if a model stops working, put a new model name in the **Model** box.

## F. First-time checklist
- [ ] Company page filled (values & culture matter most)
- [ ] AI key added and tested
- [ ] Your name + email in Settings
- [ ] Test link (Coderbyte / HackerRank / Google Form)
- [ ] Self-booking link (Calendly free / Google Calendar appointment page / Microsoft Bookings) → makes **Schedule** one click
- [ ] First position added
