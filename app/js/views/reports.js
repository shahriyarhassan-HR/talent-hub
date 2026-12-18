// Reports: daily / weekly / monthly. Built from the action log, so every step is counted automatically.
import { db, STAGES, getPosition } from '../store.js';
import { esc, $, copy, download, toCSV, busy, toast, fmtDate } from '../utils.js';
import * as ai from '../ai.js';

let period = 'week', posFilter = '';

function range(p) {
  const end = new Date(), start = new Date(); start.setHours(0, 0, 0, 0);
  if (p === 'week') start.setDate(start.getDate() - 6);
  if (p === 'month') start.setDate(start.getDate() - 29);
  if (p === 'quarter') start.setDate(start.getDate() - 89);
  return [start, end];
}

export function buildStats(p = period, pos = posFilter) {
  const [start, end] = range(p);
  const ev = db.state.events.filter(e => new Date(e.at) >= start && new Date(e.at) <= end && (!pos || e.positionId === pos));
  const moved = to => ev.filter(e => e.type === 'stage' && e.to === to).length;
  const cands = db.state.candidates.filter(c => !pos || c.positionId === pos);
  const positions = db.state.positions.filter(x => !pos || x.id === pos);
  const bySource = {}; ev.filter(e => e.type === 'candidate_added').forEach(e => bySource[e.source || 'other'] = (bySource[e.source || 'other'] || 0) + 1);
  const hiredC = cands.filter(c => c.hiredAt && new Date(c.hiredAt) >= start);
  const tth = hiredC.map(c => (new Date(c.hiredAt) - new Date(c.createdAt)) / 864e5);
  return {
    label: { today: 'Today', week: 'Last 7 days', month: 'Last 30 days', quarter: 'Last 90 days' }[p],
    start, end,
    added: ev.filter(e => e.type === 'candidate_added').length,
    contacted: moved('contacted'), tests: moved('test_sent'), passed: moved('test_passed'),
    interviews: moved('interview'), offers: moved('offer'), hired: moved('hired'), rejected: moved('rejected'),
    posted: ev.filter(e => e.type === 'job_posted').length,
    bySource,
    avgDaysToHire: tth.length ? Math.round(tth.reduce((a, b) => a + b, 0) / tth.length) : null,
    positions: positions.filter(x => x.status !== 'closed').map(x => {
      const cs = db.state.candidates.filter(c => c.positionId === x.id);
      return { title: x.title, status: x.status, headcount: Number(x.headcount) || 1, hired: cs.filter(c => c.stage === 'hired').length,
        active: cs.filter(c => !['hired', 'rejected'].includes(c.stage)).length,
        daysOpen: x.openedAt ? Math.round((Date.now() - new Date(x.openedAt)) / 864e5) : null, target: x.targetDate,
        stages: Object.fromEntries(STAGES.map(s => [s.id, cs.filter(c => c.stage === s.id).length])) };
    }),
    pipeline: Object.fromEntries(STAGES.map(s => [s.id, cands.filter(c => c.stage === s.id).length])),
  };
}

export function statsText(s) {
  return `Hiring report — ${db.company.name || ''} — ${s.label} (${fmtDate(s.start)} to ${fmtDate(s.end)})

Activity
• New candidates: ${s.added}
• Reached out: ${s.contacted}
• Tests sent: ${s.tests} · passed: ${s.passed}
• Interviews: ${s.interviews}
• Offers: ${s.offers} · Hired: ${s.hired} · Rejected: ${s.rejected}
• Job posts shared: ${s.posted}${s.avgDaysToHire != null ? `\n• Avg days to hire: ${s.avgDaysToHire}` : ''}

Positions (hired / headcount · active pipeline · days open)
${s.positions.map(p => `• ${p.title} [${p.status}]: ${p.hired}/${p.headcount} · ${p.active} active${p.daysOpen != null ? ` · ${p.daysOpen} days open` : ''}${p.target ? ` · target ${fmtDate(p.target)}` : ''}`).join('\n') || '• none'}

Sources: ${Object.entries(s.bySource).map(([k, v]) => `${k} ${v}`).join(', ') || 'n/a'}`;
}

export function render(el) {
  const s = buildStats();
  const ps = db.state.positions;
  const snaps = db.state.snapshots.slice(-30);
  el.innerHTML = `
    <h1>Reports</h1><p class="sub">Every action is logged automatically. A snapshot is saved each day you open the app.</p>
    <div class="card row">
      ${['today', 'week', 'month', 'quarter'].map(p => `<button class="${p === period ? 'primary' : ''}" data-p="${p}">${{ today: 'Daily', week: 'Weekly', month: 'Monthly', quarter: 'Quarterly' }[p]}</button>`).join('')}
      <select id="pos" style="max-width:240px"><option value="">All positions</option>${ps.map(p => `<option value="${p.id}" ${p.id === posFilter ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select>
      <span style="flex:1"></span>
      <button id="cp">Copy report (for Teams / email)</button>
      <button class="ai" id="aiSum">✨ AI summary</button>
      <button id="csv">⬇ Candidates CSV</button>
    </div>
    <div class="grid g4">
      ${[['New candidates', s.added], ['Reached out', s.contacted], ['Tests sent', s.tests], ['Interviews', s.interviews], ['Offers', s.offers], ['Hired', s.hired], ['Rejected', s.rejected], ['Avg days to hire', s.avgDaysToHire ?? '–']]
        .map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l} · ${s.label}</span></div>`).join('')}
    </div>
    <div class="card" style="margin-top:16px"><h2>Headcount: start → final hire</h2>
      <div class="table-wrap"><table><tr><th>Position</th><th>Status</th><th>Hired / Need</th>${STAGES.map(x => `<th>${x.label}</th>`).join('')}<th>Days open</th></tr>
      ${s.positions.map(p => `<tr><td><b>${esc(p.title)}</b></td><td><span class="badge ${p.status}">${p.status}</span></td><td>${p.hired}/${p.headcount}</td>${STAGES.map(x => `<td>${p.stages[x.id]}</td>`).join('')}<td>${p.daysOpen ?? '–'}</td></tr>`).join('') || `<tr><td colspan="12" class="empty">No positions</td></tr>`}
      </table></div></div>
    <div class="grid g2">
      <div class="card"><h2>Report text</h2><pre class="out" id="txt">${esc(statsText(s))}</pre></div>
      <div class="card"><h2>Daily history (last 30 snapshots)</h2>
        ${snaps.length ? `<div class="table-wrap" style="max-height:340px"><table><tr><th>Day</th><th>Open roles</th><th>Need</th><th>Active</th><th>Hired</th></tr>
        ${snaps.slice().reverse().map(x => `<tr><td>${x.day}</td><td>${x.openPositions}</td><td>${x.headcountNeeded}</td><td>${['sourced', 'contacted', 'test_sent', 'test_passed', 'interview', 'offer'].reduce((n, k) => n + (x.byStage[k] || 0), 0)}</td><td>${x.byStage.hired || 0}</td></tr>`).join('')}</table></div>` : '<p class="muted">Snapshots appear from tomorrow.</p>'}
      </div>
    </div>`;

  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { period = b.dataset.p; render(el); });
  $('#pos', el).onchange = e => { posFilter = e.target.value; render(el); };
  $('#cp', el).onclick = () => copy($('#txt', el).textContent);
  $('#csv', el).onclick = () => download(`candidates-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(db.state.candidates.map(c => ({
    name: c.name, email: c.email, phone: c.phone, title: c.title, location: c.location, expYears: c.expYears, skills: (c.skills || []).join?.('; ') ?? c.skills,
    position: getPosition(c.positionId)?.title || '', stage: c.stage, score: c.score, source: c.source, profileUrl: c.profileUrl, added: c.createdAt, interviewAt: c.interviewAt || '', hiredAt: c.hiredAt || '',
  }))), 'text/csv');
  $('#aiSum', el).onclick = async e => {
    busy(e.target, true, 'Summarising…');
    try { $('#txt', el).textContent = (await ai.reportSummary(statsText(s))) + '\n\n—\n' + statsText(s); }
    catch (err) { toast(err.message, 'err'); }
    busy(e.target, false);
  };
}
