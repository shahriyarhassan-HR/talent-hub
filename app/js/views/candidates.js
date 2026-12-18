// Pipeline: every candidate, every stage. One-button actions for one person or a chunk of people.
import { db, STAGES, getPosition, getCandidate, addCandidate, updateCandidate, moveStage, deleteCandidates, save } from '../store.js';
import { esc, toast, $, $$, busy, list, modal, quickScore, scoreBadge, fmtDate } from '../utils.js';
import * as act from '../actions.js';
import * as ai from '../ai.js';

let filter = { pos: '', stage: 'active', q: '' };

export function render(el, params) {
  if (params.pos !== undefined) filter.pos = params.pos;
  const ps = db.state.positions;

  const rows = db.state.candidates.filter(c =>
    (!filter.pos || c.positionId === filter.pos) &&
    (filter.stage === 'all' || (filter.stage === 'active' ? !['hired', 'rejected'].includes(c.stage) : c.stage === filter.stage)) &&
    (!filter.q || JSON.stringify([c.name, c.title, c.location, c.skills, c.email]).toLowerCase().includes(filter.q.toLowerCase()))
  ).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  el.innerHTML = `
    <div class="row spread"><div><h1>Pipeline</h1><p class="sub">Select one or many → one click to reach out, send test, or schedule.</p></div>
      <button class="primary" id="add">+ Add candidate</button></div>
    <div class="card row">
      <select id="fPos" style="max-width:240px"><option value="">All positions</option>${ps.map(p => `<option value="${p.id}" ${filter.pos === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select>
      <select id="fStage" style="max-width:180px">
        <option value="active">Active (not closed)</option><option value="all">All stages</option>
        ${STAGES.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</select>
      <input id="fQ" placeholder="Search name, skill, email…" style="max-width:260px" value="${esc(filter.q)}">
      <span class="muted small">${rows.length} candidate(s)</span>
      ${ai.aiReady() ? '<button class="ai sm" id="scoreAll">✨ AI score shown</button>' : '<button class="sm" id="scoreAll">Quick score shown</button>'}
    </div>
    ${rows.length ? `<div class="table-wrap"><table>
      <tr><th><input type="checkbox" id="all"></th><th>Score</th><th>Candidate</th><th>Position</th><th>Exp / Location</th><th>Stage</th><th>Actions</th></tr>
      ${rows.map(c => `<tr>
        <td><input type="checkbox" class="sel" value="${c.id}"></td>
        <td title="${esc(c.scoreReasons)}">${scoreBadge(c.score)}</td>
        <td><b>${c.profileUrl ? `<a href="${esc(c.profileUrl)}" target="_blank">${esc(c.name)}</a>` : esc(c.name)}</b>
          <div class="small muted">${esc(c.title)}</div><div class="small">${esc(c.email || 'no email')}</div></td>
        <td class="small">${esc(getPosition(c.positionId)?.title || '—')}<div class="muted">${esc(c.source)} · ${fmtDate(c.createdAt)}</div></td>
        <td class="small">${esc(c.expYears ?? '')}${c.expYears ? ' yrs' : ''}<div class="muted">${esc(c.location)}</div></td>
        <td><select class="stage" data-id="${c.id}" style="min-width:120px">${STAGES.map(s => `<option value="${s.id}" ${c.stage === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
          ${c.interviewAt ? `<div class="small muted">📅 ${new Date(c.interviewAt).toLocaleString()}</div>` : ''}</td>
        <td class="row">
          <button class="sm" data-a="reach" data-id="${c.id}">✉ Reach out</button>
          <button class="sm" data-a="test" data-id="${c.id}">🧪 Send test</button>
          <button class="sm" data-a="sched" data-id="${c.id}">📅 Schedule</button>
          <button class="sm" data-a="edit" data-id="${c.id}">✎</button>
        </td></tr>`).join('')}
    </table></div>` : '<div class="card empty">No candidates here yet. Add from <a href="#sourcing">Sourcing</a>, the browser extension, or "+ Add candidate".</div>'}
    <div class="bulkbar row" id="bulk"><b id="nSel"></b>
      <button data-b="reach">✉ Reach out</button><button data-b="test">🧪 Send test</button>
      <button data-b="sched">📅 Schedule</button><button data-b="pick">📅 Pick time</button>
      <select id="bStage" style="max-width:160px;background:#1f2937;color:#fff"><option value="">Move to…</option>${STAGES.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</select>
      <button data-b="reject">Reject + email</button><button data-b="del">Delete</button></div>`;

  $('#fStage', el).value = filter.stage;
  $('#fPos', el).onchange = e => { filter.pos = e.target.value; location.hash = '#candidates' + (filter.pos ? '?pos=' + filter.pos : ''); render(el, {}); };
  $('#fStage', el).onchange = e => { filter.stage = e.target.value; render(el, {}); };
  $('#fQ', el).onchange = e => { filter.q = e.target.value; render(el, {}); };
  $('#add', el).onclick = () => editForm();

  const selected = () => $$('.sel:checked', el).map(x => x.value);
  const refreshBulk = () => { const n = selected().length; $('#bulk', el).classList.toggle('show', n > 0); $('#nSel', el).textContent = `${n} selected`; };
  $$('.sel', el).forEach(x => x.onchange = refreshBulk);
  $('#all', el)?.addEventListener('change', e => { $$('.sel', el).forEach(x => x.checked = e.target.checked); refreshBulk(); });

  const rerender = () => render(el, {});
  $$('.stage', el).forEach(s => s.onchange = () => { moveStage(s.dataset.id, s.value); save(); toast('Stage updated'); });
  $$('[data-a]', el).forEach(b => b.onclick = () => {
    const id = b.dataset.id;
    ({ reach: () => act.reachOut([id]), test: () => { act.sendTest([id]); rerender(); }, sched: () => { act.schedule([id]); rerender(); }, edit: () => editForm(getCandidate(id)) })[b.dataset.a]();
  });
  $$('[data-b]', el).forEach(b => b.onclick = () => {
    const ids = selected(); if (!ids.length) return;
    const a = b.dataset.b;
    if (a === 'reach') act.reachOut(ids);
    if (a === 'test') act.sendTest(ids);
    if (a === 'sched') act.schedule(ids);
    if (a === 'pick') act.schedule(ids, { forcePick: true });
    if (a === 'reject' && confirm(`Reject ${ids.length} candidate(s) and open a polite email?`)) act.reject(ids);
    if (a === 'del' && confirm(`Delete ${ids.length} candidate(s)? This cannot be undone.`)) deleteCandidates(ids);
    setTimeout(rerender, 300);
  });
  $('#bStage', el)?.addEventListener('change', e => {
    if (!e.target.value) return; selected().forEach(id => moveStage(id, e.target.value)); save(); toast('Moved'); rerender();
  });

  $('#scoreAll', el).onclick = async e => {
    const withPos = rows.filter(c => getPosition(c.positionId));
    if (!withPos.length) return toast('Candidates need a position to be scored', 'err');
    if (!ai.aiReady()) { withPos.forEach(c => { const q = quickScore(c, getPosition(c.positionId)); c.score = q.score; c.scoreReasons = q.reasons; }); save(); return rerender(); }
    busy(e.target, true, 'Scoring…');
    try {
      const groups = {}; withPos.forEach(c => (groups[c.positionId] ||= []).push(c));
      for (const [pid, cs] of Object.entries(groups)) {
        for (let i = 0; i < cs.length; i += 25) {
          const chunk = cs.slice(i, i + 25);
          const r = await ai.scoreCandidates(getPosition(pid), chunk);
          (r.results || []).forEach(x => { if (chunk[x.i]) Object.assign(chunk[x.i], { score: x.score, scoreReasons: x.reason }); });
        }
      }
      save(); toast('Scored'); rerender();
    } catch (err) { toast(err.message, 'err'); busy(e.target, false); }
  };

  function editForm(c = { positionId: filter.pos, stage: 'sourced', source: 'manual' }) {
    const d = modal(c.id ? 'Edit candidate' : 'Add candidate', `
      ${!c.id ? `<div class="hint">Tip: paste a CV or profile text and let AI fill the form.<textarea id="raw" style="margin-top:6px;min-height:70px" placeholder="Paste CV / profile text…"></textarea><button class="ai sm" id="aiFill" style="margin-top:6px">✨ Fill from text</button></div>` : ''}
      <form id="cf"><div class="grid g2">
        <div class="field"><label>Name *</label><input name="name" required value="${esc(c.name)}"></div>
        <div class="field"><label>Current title</label><input name="title" value="${esc(c.title)}"></div>
        <div class="field"><label>Email</label><input name="email" type="email" value="${esc(c.email)}"></div>
        <div class="field"><label>Phone</label><input name="phone" value="${esc(c.phone)}"></div>
        <div class="field"><label>Location</label><input name="location" value="${esc(c.location)}"></div>
        <div class="field"><label>Experience (years)</label><input name="expYears" type="number" step="0.5" value="${esc(c.expYears)}"></div>
        <div class="field"><label>Position</label><select name="positionId"><option value="">—</option>${ps.map(p => `<option value="${p.id}" ${c.positionId === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></div>
        <div class="field"><label>Source</label><input name="source" value="${esc(c.source)}"></div>
      </div>
      <div class="field"><label>Profile / CV link</label><input name="profileUrl" value="${esc(c.profileUrl)}"></div>
      <div class="field"><label>Skills (comma separated)</label><input name="skills" value="${esc(list(c.skills).join(', '))}"></div>
      <div class="field"><label>Notes</label><textarea name="notes">${esc(c.notes)}</textarea></div>
      ${c.history ? `<p class="small muted">History: ${c.history.map(h => `${h.stage} (${fmtDate(h.at)})`).join(' → ')}</p>` : ''}
      <button class="primary">Save</button></form>`, { wide: true });
    $('#aiFill', d)?.addEventListener('click', async e => {
      const t = $('#raw', d).value.trim(); if (!t) return;
      busy(e.target, true, 'Reading…');
      try {
        const r = await ai.parseProfile(t);
        ['name', 'title', 'email', 'phone', 'location', 'expYears'].forEach(k => { if (r[k]) d.querySelector(`[name="${k}"]`).value = r[k]; });
        if (r.skills) d.querySelector('[name="skills"]').value = list(r.skills).join(', ');
        if (r.summary) d.querySelector('[name="notes"]').value = r.summary;
      } catch (err) { toast(err.message, 'err'); }
      busy(e.target, false);
    });
    $('#cf', d).onsubmit = e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      data.skills = list(data.skills);
      const pos = getPosition(data.positionId);
      if (pos) { const q = quickScore(data, pos); if (c.score == null) { data.score = q.score; data.scoreReasons = q.reasons; } }
      if (c.id) updateCandidate(c.id, data);
      else { const r = addCandidate(data); if (r.duplicate) toast('Already in pipeline — merged details', 'err'); }
      d.close(); toast('Saved'); rerender();
    };
  }
}
