// Settings: AI key, email/calendar choice, links, templates, backup.
import { db, save, exportAll, importAll, resetAll } from '../store.js';
import { esc, toast, $, download, busy } from '../utils.js';
import { PROVIDERS, testKey } from '../ai.js';

export function render(el) {
  const s = db.settings;
  el.innerHTML = `
    <h1>Settings</h1><p class="sub">Everything is saved only in this browser. Nothing is sent anywhere except to the AI provider you choose.</p>
    <form id="sf">
    <div class="grid g2">
      <div class="card"><h2>🤖 AI (free options)</h2>
        <div class="field"><label>Provider</label><select name="aiProvider">${Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}" ${s.aiProvider === k ? 'selected' : ''}>${p.label}</option>`).join('')}</select></div>
        <div class="field"><label>API key <a id="keyLink" target="_blank" href="${PROVIDERS[s.aiProvider]?.keyUrl}">get a free key ↗</a></label><input name="apiKey" type="password" value="${esc(s.apiKey)}" autocomplete="off"></div>
        <div class="field"><label>Model (leave empty for default: <span id="defModel">${PROVIDERS[s.aiProvider]?.model}</span>)</label><input name="model" value="${esc(s.model)}"></div>
        <button type="button" id="test">Test AI</button>
        <div id="testOut" class="small" style="margin-top:8px"></div>
      </div>
      <div class="card"><h2>✉️ Email &amp; calendar</h2>
        <div class="field"><label>Open emails &amp; invites in</label><select name="mailClient">
          ${[['gmail', 'Gmail + Google Calendar'], ['outlook', 'Outlook / Microsoft 365'], ['mailto', 'Default mail app']].map(([v, l]) => `<option value="${v}" ${s.mailClient === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="grid g2">
          <div class="field"><label>Your name (signature)</label><input name="senderName" value="${esc(s.senderName)}"></div>
          <div class="field"><label>Your email (Apply button)</label><input name="senderEmail" value="${esc(s.senderEmail)}"></div>
        </div>
        <div class="field"><label>Self-booking link (Calendly / Google appointment / MS Bookings) — makes "Schedule" one click</label><input name="schedulingLink" value="${esc(s.schedulingLink)}"></div>
        <div class="field"><label>Test link (Coderbyte / HackerRank / Google Form) — used by "Send test"</label><input name="testLink" value="${esc(s.testLink)}"></div>
        <div class="grid g2">
          <div class="field"><label>Interview length (min)</label><input type="number" name="interviewMinutes" value="${esc(s.interviewMinutes)}"></div>
          <div class="field"><label>Default interviewers (emails)</label><input name="interviewers" value="${esc(s.interviewers)}"></div>
        </div>
      </div>
    </div>
    <div class="card"><h2>📄 Message templates</h2>
      <p class="small muted">Tags: {{first_name}} {{name}} {{position}} {{location}} {{company}} {{sender}} {{test_link}} {{scheduling_link}} {{slot_text}} {{why}}</p>
      <div class="grid g2">${Object.entries(s.templates).map(([k, v]) => `<div class="field"><label>${k}</label><textarea name="tpl_${k}" style="min-height:170px">${esc(v)}</textarea></div>`).join('')}</div>
    </div>
    <button class="primary">Save settings</button>
    </form>
    <div class="card" style="margin-top:16px"><h2>💾 Backup &amp; move data</h2>
      <p class="small muted">Use this to move data between the website and the extension, to another computer, or to keep a backup. Do it weekly.</p>
      <div class="row"><button id="exp">⬇ Export all data (JSON)</button>
        <label class="btn" style="margin:0;font-weight:400">⬆ Import (merge)<input type="file" id="impM" accept=".json" hidden></label>
        <label class="btn" style="margin:0;font-weight:400">⬆ Import (replace all)<input type="file" id="impR" accept=".json" hidden></label>
        <button class="danger" id="reset">Delete everything</button></div>
    </div>`;

  const sel = el.querySelector('[name="aiProvider"]');
  sel.onchange = () => { $('#keyLink', el).href = PROVIDERS[sel.value].keyUrl; $('#defModel', el).textContent = PROVIDERS[sel.value].model; };

  const collect = () => {
    const f = Object.fromEntries(new FormData($('#sf', el)));
    const templates = {};
    Object.keys(f).filter(k => k.startsWith('tpl_')).forEach(k => { templates[k.slice(4)] = f[k]; delete f[k]; });
    f.apiKey = String(f.apiKey || '').trim(); f.model = String(f.model || '').trim();
    Object.assign(db.settings, f, { interviewMinutes: Number(f.interviewMinutes) || 45, templates });
    save();
  };
  $('#sf', el).onsubmit = e => { e.preventDefault(); collect(); toast('Settings saved'); };
  $('#test', el).onclick = async e => {
    collect(); busy(e.target, true, 'Testing…');
    const out = $('#testOut', el);
    try { const r = await testKey(); out.innerHTML = `<span style="color:var(--good)">✅ AI works (model: ${esc(r.model)}).</span>`; toast('AI works'); }
    catch (err) { out.innerHTML = `<span style="color:var(--low)">❌ ${esc(err.message)}</span>`; toast('AI test failed', 'err'); }
    busy(e.target, false);
  };
  $('#exp', el).onclick = () => download(`talent-hub-backup-${new Date().toISOString().slice(0, 10)}.json`, exportAll(), 'application/json');
  const imp = mode => async e => {
    const f = e.target.files[0]; if (!f) return;
    try { importAll(await f.text(), mode); toast('Imported'); render(el); } catch (err) { toast('Import failed: ' + err.message, 'err'); }
  };
  $('#impM', el).onchange = imp('merge');
  $('#impR', el).onchange = e => { if (confirm('Replace ALL current data with this file?')) imp('replace')(e); };
  $('#reset', el).onclick = () => { if (confirm('Delete ALL data in this browser? Export a backup first.')) { resetAll(); render(el); } };
}
