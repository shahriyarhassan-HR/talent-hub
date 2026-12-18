# 3. User guide

## Dashboard
Open positions, planned positions, hired vs total headcount, pipeline by stage, upcoming interviews, today's activity. A setup checklist shows until the basics are done.

## Company
Fill once. Paste your About/Careers page text and click **✨ Fill the form from this text**. Check it, then **Save**. All JDs and outreach messages use this, so they sound like your company and not like a template.

## Positions
- **Status:** `open` (hiring now), `planned` (future role), `on-hold`, `closed`.
- **Headcount:** how many people you need. Reports compare hired vs headcount.
- **Skills, experience, location, work type:** used for sourcing and scoring. Be specific.
- **Notes for AI:** team, projects, why you are hiring. This makes the JD better.
- Row buttons jump straight to **JD & Post**, **Source**, **Pipeline**.

## JD & Post
1. Pick the position, language (English/Bangla) and tone.
2. **✨ Write with AI** (or **Use template**). Edit. **Save JD**.
3. **✨ Write** a short social post.
4. In **Post it**, click **Copy & open** on each site: the right text is copied and the site opens. Paste → publish. Each click is logged in reports.
5. **⬇ Careers page (Google for Jobs):** downloads one HTML page for the job with Google's job data built in. Put it on your free site (GitHub Pages/Netlify). Google can then show it in Google job search for free. Add the link to your posts.

To add or remove job sites, edit the `BOARDS` list at the top of `app/js/views/jobpost.js`.

## Sourcing (no LinkedIn connection requests)
1. **Search plan:** ready-made Google X-ray searches (LinkedIn profiles, GitHub, Stack Overflow, Behance/Dribbble for design, CVs, Facebook groups). Click **Open**. **✨ Smarter plan with AI** adds other job titles, extra places to search and red flags.
2. **Paste profiles:** copy results from those searches, CVs, or a sheet. Put a blank line between people.
3. **✨ Extract & rank** → AI pulls out each person and scores them 0-100 against the JD, with a one-line reason and a reach-out yes/no. (**Quick rank** works without AI.)
4. Tick who to keep → **Add selected to pipeline**. Duplicates are merged automatically.

Faster for single profiles: use the **extension** (see below).

## Pipeline
- Filter by position, stage, or search.
- **Per person:** ✉ Reach out · 🧪 Send test · 📅 Schedule · ✎ Edit. Change the stage from the dropdown.
- **For a group:** tick boxes → the black bar appears → act on all at once.

| Button | What happens | Stage moves to |
|---|---|---|
| ✉ Reach out | Message box (✨ personalise with AI), copy for LinkedIn/WhatsApp or open email | Contacted |
| 🧪 Send test | Opens Gmail/Outlook with your test link and message filled in (group = BCC) | Test sent |
| 📅 Schedule | With a booking link: email with link opens, one click. Without: pick a time → calendar invite opens with candidate + interviewers | Interview |
| 📅 Pick time | Always ask for a time and create calendar invites (group = 1 hour apart) | Interview |
| Reject + email | Polite rejection email | Rejected |

Nothing is sent by itself: the email/invite opens filled in, you press **Send**. This keeps it free (no email server) and safe.

**✨ AI score shown** scores all visible candidates against their position, in chunks of 25.

## Reports
- **Daily / Weekly / Monthly / Quarterly** buttons and a position filter.
- Activity counts, headcount table (start → final hire per stage), days open, sources, average days to hire.
- **Copy report** → paste in Teams/email. **✨ AI summary** adds progress, bottlenecks, risks, next actions.
- **⬇ Candidates CSV** for Excel/Sheets.
- **Daily history:** a snapshot is saved automatically each day you open the app.

## Settings
AI provider/key/model · email & calendar app · your name/email · booking link · test link · interview length & interviewers · all message templates (with `{{tags}}`) · **Export / Import / Delete**.

## Extension
Click the icon on a LinkedIn profile, GitHub profile, CV page, portfolio, etc.
1. Pick the position (it remembers the last one).
2. **Capture this page** → AI fills name, title, location, experience, skills, email, summary. Tip: select part of the page first to capture only that part.
3. See the **match score**. Edit if needed.
4. **Save to pipeline**, or **Save + send test**, or **Save + schedule**.

The extension only reads the page you are on, only when you click.

## Moving data between website and extension
They keep separate data (each browser place has its own storage). Use **Settings → Export**, then **Import (merge)** on the other one. Real sync is on the roadmap.
