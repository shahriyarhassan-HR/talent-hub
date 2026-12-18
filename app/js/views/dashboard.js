// Dashboard: the whole hiring picture on one screen.
import { db, STAGES } from '../store.js';
import { esc } from '../utils.js';

export function render(el) {
  const { positions, candidates, events, company } = db.state;
  const open = positions.filter(p => p.status === 'open');
  const planned = positions.filter(p => p.status === 'planned');
  const need = [...open, ...planned].reduce((n, p) => n + (Number(p.headcount) || 1), 0);
  const hired = candidates.filter(c => c.stage === 'hired').length;
  const active = candidates.filter(c => !['hired', 'rejected'].includes(c.stage)).length;
  const today = new Date().toISOString().slice(0, 10);
  const todayEv = events.filter(e => e.at.slice(0, 10) === today);
  const interviews = candidates.filter(c => c.interviewAt && c.interviewAt >= new Date().toISOString()).sort((a, b) => a.interviewAt.localeCompare(b.interviewAt)).slice(0, 6);

  const setup = [
    [!!company.name, 'Add company info, values & culture', '#company'],
    [!!db.settings.apiKey, 'Add a free AI key (Gemini / Groq)', '#settings'],
    [positions.length > 0, 'Add your first position', '#positions'],
    [!!db.settings.testLink, 'Add your test link & booking link', '#settings'],
  ].filter(x => !x[0]);

  el.innerHTML = `
    <h1>${esc(company.name || 'Your company')} · Hiring dashboard</h1>
    <p class="sub">Everything from headcount to hire, in one place.</p>
    ${setup.length ? `<div class="card"><h2>Quick setup (${4 - setup.length}/4 done)</h2>${setup.map(s => `<div>☐ <a href="${s[2]}">${s[1]}</a></div>`).join('')}</div>` : ''}
    <div class="grid g4">
      <div class="stat"><b>${open.length}</b><span>Open positions</span></div>
      <div class="stat"><b>${planned.length}</b><span>Planned (future) positions</span></div>
      <div class="stat"><b>${hired} / ${need + hired}</b><span>Hired vs total headcount</span></div>
      <div class="stat"><b>${active}</b><span>Candidates in pipeline</span></div>
    </div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card">
        <h2>Open positions</h2>
        ${open.length ? `<table><tr><th>Role</th><th>Need</th><th>In pipeline</th><th>Hired</th><th></th></tr>
          ${open.map(p => {
            const cs = candidates.filter(c => c.positionId === p.id);
            return `<tr><td><b>${esc(p.title)}</b><div class="small muted">${esc(p.location || '')}</div></td>
              <td>${p.headcount || 1}</td><td>${cs.filter(c => !['hired', 'rejected'].includes(c.stage)).length}</td>
              <td>${cs.filter(c => c.stage === 'hired').length}</td>
              <td><a href="#candidates?pos=${p.id}">Pipeline →</a></td></tr>`;
          }).join('')}</table>` : '<div class="empty">No open positions. <a href="#positions">Add one</a></div>'}
      </div>
      <div class="card">
        <h2>Pipeline by stage</h2>
        <div class="funnel">${STAGES.map(s => {
          const n = candidates.filter(c => c.stage === s.id).length;
          const max = Math.max(1, ...STAGES.map(x => candidates.filter(c => c.stage === x.id).length));
          return `<div class="bar"><span>${s.label}</span><i style="width:${(n / max) * 70}%"></i><b>${n}</b></div>`;
        }).join('')}</div>
      </div>
    </div>
    <div class="grid g2">
      <div class="card"><h2>Upcoming interviews</h2>
        ${interviews.length ? interviews.map(c => `<div>📅 ${new Date(c.interviewAt).toLocaleString()} — <b>${esc(c.name)}</b></div>`).join('') : '<div class="muted">None scheduled with a fixed time.</div>'}
      </div>
      <div class="card"><h2>Today</h2>
        <div>${todayEv.filter(e => e.type === 'candidate_added').length} candidates added · ${todayEv.filter(e => e.type === 'stage').length} stage moves</div>
        <p><a href="#reports">Open full report →</a></p>
      </div>
    </div>`;
}
