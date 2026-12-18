// Positions: current (open) and future (planned) roles with headcount.
import { db, upsertPosition, deletePosition, getPosition, POSITION_STATUS } from '../store.js';
import { esc, toast, $, $$, list, fmtDate, modal } from '../utils.js';

export function render(el) {
  const ps = [...db.state.positions].sort((a, b) => POSITION_STATUS.indexOf(a.status) - POSITION_STATUS.indexOf(b.status));
  const cands = db.state.candidates;
  el.innerHTML = `
    <div class="row spread"><div><h1>Positions</h1><p class="sub">Current and future roles. Headcount drives the reports.</p></div>
      <button class="primary" id="add">+ New position</button></div>
    ${ps.length ? `<div class="table-wrap"><table>
      <tr><th>Role</th><th>Status</th><th>Headcount</th><th>Location</th><th>Exp</th><th>Core skills</th><th>Pipeline</th><th>Target</th><th></th></tr>
      ${ps.map(p => {
        const cs = cands.filter(c => c.positionId === p.id);
        return `<tr>
          <td><b>${esc(p.title)}</b><div class="small muted">${esc(p.department || '')}</div></td>
          <td><span class="badge ${p.status}">${p.status}</span></td>
          <td>${cs.filter(c => c.stage === 'hired').length}/${p.headcount || 1}</td>
          <td>${esc(p.location || '')}<div class="small muted">${esc(p.workType || '')}</div></td>
          <td>${esc(p.expMin || 0)}–${esc(p.expMax || '')} yrs</td>
          <td>${list(p.skills).slice(0, 5).map(s => `<span class="tag">${esc(s)}</span>`).join('')}</td>
          <td>${cs.length}</td>
          <td class="small">${fmtDate(p.targetDate)}</td>
          <td class="row">
            <button class="sm" data-edit="${p.id}">Edit</button>
            <a class="btn sm" href="#jobpost?id=${p.id}">JD &amp; Post</a>
            <a class="btn sm" href="#sourcing?id=${p.id}">Source</a>
            <a class="btn sm" href="#candidates?pos=${p.id}">Pipeline</a>
            <button class="sm danger" data-del="${p.id}">✕</button>
          </td></tr>`;
      }).join('')}</table></div>` : '<div class="card empty">No positions yet. Add your first open or planned role.</div>'}`;

  $('#add', el).onclick = () => form();
  $$('[data-edit]', el).forEach(b => b.onclick = () => form(getPosition(b.dataset.edit)));
  $$('[data-del]', el).forEach(b => b.onclick = () => {
    if (confirm('Delete this position? Candidates stay, but lose the link.')) { deletePosition(b.dataset.del); render(el); }
  });

  function form(p = { status: 'open', headcount: 1, workType: 'Onsite' }) {
    const d = modal(p.id ? 'Edit position' : 'New position', `
      <form id="pf">
        <div class="grid g2">
          <div class="field"><label>Job title *</label><input name="title" required value="${esc(p.title)}"></div>
          <div class="field"><label>Department</label><input name="department" value="${esc(p.department)}"></div>
          <div class="field"><label>Status</label><select name="status">${POSITION_STATUS.map(s => `<option ${p.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>Headcount</label><input type="number" min="1" name="headcount" value="${esc(p.headcount || 1)}"></div>
          <div class="field"><label>Location</label><input name="location" placeholder="Dhaka, Bangladesh" value="${esc(p.location)}"></div>
          <div class="field"><label>Work type</label><select name="workType">${['Onsite', 'Hybrid', 'Remote'].map(s => `<option ${p.workType === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>Experience min (yrs)</label><input type="number" name="expMin" value="${esc(p.expMin)}"></div>
          <div class="field"><label>Experience max (yrs)</label><input type="number" name="expMax" value="${esc(p.expMax)}"></div>
        </div>
        <div class="field"><label>Must-have skills (comma separated)</label><input name="skills" placeholder="Shopify, Liquid, JavaScript" value="${esc(list(p.skills).join(', '))}"></div>
        <div class="field"><label>Nice to have</label><input name="niceToHave" value="${esc(list(p.niceToHave).join(', '))}"></div>
        <div class="grid g2">
          <div class="field"><label>Salary range (optional)</label><input name="salary" value="${esc(p.salary)}"></div>
          <div class="field"><label>Target hire date</label><input type="date" name="targetDate" value="${esc(p.targetDate)}"></div>
        </div>
        <div class="field"><label>Notes for AI (team, projects, why hiring)</label><textarea name="notes">${esc(p.notes)}</textarea></div>
        <button class="primary">Save</button>
      </form>`);
    $('#pf', d).onsubmit = e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      data.skills = list(data.skills); data.niceToHave = list(data.niceToHave);
      upsertPosition({ ...p, ...data });
      d.close(); toast('Position saved'); render(el);
    };
  }
}
