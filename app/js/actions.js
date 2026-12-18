// actions.js — the "one button" actions: reach out, send test, schedule interview, reject.
// They open the user's own Gmail/Outlook/Calendar with everything pre-filled. No server needed.
import { db, getCandidate, getPosition, moveStage, save, logEvent, updateCandidate } from './store.js';
import { fill, vars, composeUrl, calendarUrl, nextWorkSlot, toLocalInput, toast, modal, esc, busy, copy, $ } from './utils.js';
import * as ai from './ai.js';

const open = url => window.open(url, '_blank', 'noopener');
const emails = cs => cs.map(c => c.email).filter(Boolean);

function warnNoEmail(cs) {
  const miss = cs.filter(c => !c.email);
  if (miss.length) toast(`${miss.length} candidate(s) have no email: ${miss.map(c => c.name).slice(0, 3).join(', ')}…`, 'err');
  return cs.filter(c => c.email);
}

function samePosition(cs) {
  const ids = [...new Set(cs.map(c => c.positionId))];
  return ids.length === 1 ? getPosition(ids[0]) : null;
}

// ---------- Send test (one click) ----------
export function sendTest(ids) {
  const s = db.settings;
  if (!s.testLink) { toast('Add your test link in Settings first (e.g. Coderbyte / Google Form).', 'err'); location.hash = '#settings'; return; }
  const cs = warnNoEmail(ids.map(getCandidate).filter(Boolean));
  if (!cs.length) return;
  const pos = samePosition(cs);
  const single = cs.length === 1 ? cs[0] : null;
  const body = fill(s.templates.test, vars(single, pos));
  const subject = `Next step: assessment for ${pos?.title || 'the role'} at ${db.company.name || 'our company'}`;
  open(composeUrl(single ? { to: single.email, subject, body } : { bcc: emails(cs), subject, body }));
  cs.forEach(c => moveStage(c.id, 'test_sent', { via: 'email' }));
  save(); toast(`Test email ready for ${cs.length} candidate(s). Moved to "Test sent".`);
}

// ---------- Reach out ----------
export async function reachOut(ids, { useAI = true } = {}) {
  const s = db.settings;
  const cs = ids.map(getCandidate).filter(Boolean);
  if (cs.length === 1) {
    const c = cs[0], pos = getPosition(c.positionId);
    let body = fill(s.templates.outreach, vars(c, pos));
    const d = modal(`Reach out to ${c.name}`, `
      <div class="field"><label>Message</label><textarea id="msg" style="min-height:220px">${esc(body)}</textarea></div>
      <div class="row">
        ${ai.aiReady() ? '<button class="ai" id="aiw">✨ Personalise with AI</button>' : ''}
        <button id="cp">Copy (for LinkedIn InMail / WhatsApp)</button>
        ${c.email ? '<button class="primary" id="em">Open email</button>' : ''}
        ${c.profileUrl ? `<a class="btn" href="${esc(c.profileUrl)}" target="_blank">Open profile</a>` : ''}
      </div>`);
    const done = () => { moveStage(c.id, 'contacted'); save(); d.close(); toast('Marked as contacted'); };
    $('#aiw', d)?.addEventListener('click', async e => {
      busy(e.target, true); try { $('#msg', d).value = await ai.outreach(pos || {}, c); } catch (err) { toast(err.message, 'err'); } busy(e.target, false);
    });
    $('#cp', d).onclick = async () => { await copy($('#msg', d).value); done(); };
    $('#em', d)?.addEventListener('click', () => {
      open(composeUrl({ to: c.email, subject: `${pos?.title || 'Opportunity'} at ${db.company.name}`, body: $('#msg', d).value })); done();
    });
    return;
  }
  const ok = warnNoEmail(cs); if (!ok.length) return;
  const pos = samePosition(ok);
  open(composeUrl({ bcc: emails(ok), subject: `${pos?.title || 'Opportunity'} at ${db.company.name}`, body: fill(s.templates.outreach, vars(null, pos)) }));
  ok.forEach(c => moveStage(c.id, 'contacted')); save();
  toast(`Outreach email ready for ${ok.length} candidates.`);
}

// ---------- Schedule interview ----------
// If you set a self-booking link (Calendly / Google appointment page / Microsoft Bookings) it is truly one click.
// Otherwise a small box asks for the time and opens a calendar invite.
export function schedule(ids, { forcePick = false } = {}) {
  const s = db.settings;
  const cs = warnNoEmail(ids.map(getCandidate).filter(Boolean));
  if (!cs.length) return;
  const pos = samePosition(cs);
  const subject = `Interview invitation: ${pos?.title || 'the role'} at ${db.company.name}`;

  if (s.schedulingLink && !forcePick) {
    const slot = `Please pick a time that suits you here: ${s.schedulingLink}`;
    const single = cs.length === 1 ? cs[0] : null;
    const body = fill(s.templates.interview, vars(single, pos, { slot_text: slot }));
    open(composeUrl(single ? { to: single.email, subject, body } : { bcc: emails(cs), subject, body }));
    cs.forEach(c => moveStage(c.id, 'interview', { via: 'booking-link' })); save();
    toast(`Interview invite ready for ${cs.length} candidate(s).`);
    return;
  }

  const d = modal('Schedule interview', `
    <div class="grid g2">
      <div class="field"><label>Start</label><input type="datetime-local" id="dt" value="${toLocalInput(nextWorkSlot())}"></div>
      <div class="field"><label>Minutes</label><input type="number" id="mins" value="${s.interviewMinutes || 45}"></div>
    </div>
    <div class="field"><label>Interviewers (emails, comma separated)</label><input id="iv" value="${esc(s.interviewers || '')}"></div>
    <p class="small muted">${cs.length > 1 ? `${cs.length} candidates: one calendar invite each will open, 1 hour apart. Allow pop-ups for this site.` : `Candidate: ${esc(cs[0].name)} &lt;${esc(cs[0].email)}&gt;`}</p>
    <button class="primary" id="go">Create invite${cs.length > 1 ? 's' : ''}</button>`);
  $('#go', d).onclick = () => {
    let start = new Date($('#dt', d).value);
    const mins = Number($('#mins', d).value) || 45;
    const iv = $('#iv', d).value.split(',').map(x => x.trim()).filter(Boolean);
    cs.forEach(c => {
      const details = fill(s.templates.interview, vars(c, getPosition(c.positionId) || pos, { slot_text: `Time: ${start.toLocaleString()}` }));
      open(calendarUrl({ title: `${db.company.name || ''} interview: ${c.name} – ${(getPosition(c.positionId) || pos)?.title || ''}`, start, minutes: mins, details, guests: [c.email, ...iv] }));
      updateCandidate(c.id, { interviewAt: start.toISOString() });
      moveStage(c.id, 'interview', { at_time: start.toISOString() });
      start = new Date(start.getTime() + 60 * 60000);
    });
    save(); d.close(); toast('Calendar invite(s) opened. Click Save/Send in your calendar.');
  };
}

// ---------- Reject (polite email) ----------
export function reject(ids, { email = true } = {}) {
  const cs = ids.map(getCandidate).filter(Boolean);
  if (email) {
    const ok = cs.filter(c => c.email);
    if (ok.length) {
      const pos = samePosition(ok); const single = ok.length === 1 ? ok[0] : null;
      open(composeUrl(single ? { to: single.email, subject: `Your application: ${pos?.title || ''}`, body: fill(db.settings.templates.rejection, vars(single, pos)) }
        : { bcc: emails(ok), subject: `Your application: ${pos?.title || ''}`, body: fill(db.settings.templates.rejection, vars(null, pos)) }));
    }
  }
  cs.forEach(c => moveStage(c.id, 'rejected')); save();
  toast(`${cs.length} moved to Rejected.`);
}

export { logEvent };
