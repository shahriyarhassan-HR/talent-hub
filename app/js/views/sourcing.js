// Sourcing: find people WITHOUT LinkedIn connection requests.
// 1) Smart search links (Google X-ray, GitHub, etc.)  2) Paste many profiles -> AI ranks who to reach out to.
import { db, getPosition, addCandidate, save } from '../store.js';
import { esc, toast, $, $$, busy, list, copy, quickScore, scoreBadge } from '../utils.js';
import * as ai from '../ai.js';

const g = q => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const or = arr => arr.length ? '(' + arr.map(x => `"${x}"`).join(' OR ') + ')' : '';

function quickPlan(p) {
  const city = (p.location || '').split(',')[0].trim();
  const skills = list(p.skills).slice(0, 4);
  const titles = [p.title];
  return {
    titles, skills,
    booleanLinkedIn: `site:linkedin.com/in ${or(titles)} ${or(skills.slice(0, 3))} ${city ? `"${city}"` : ''} -jobs -hiring`.replace(/\s+/g, ' ').trim(),
    booleanGitHub: `site:github.com ${or(skills.slice(0, 2))} ${city ? `"${city}"` : ''} -topics -trending`.trim(),
    booleanGeneral: `${or(titles)} AND ${or(skills)}`,
    otherSources: [],
  };
}

function links(plan, p) {
  const city = (p.location || '').split(',')[0].trim();
  const lang = (plan.skills || [])[0] || '';
  const tech = /develop|engineer|qa|devops|data|software|front|back|full/i.test(p.title);
  const design = /design|ui|ux/i.test(p.title);
  return [
    ['LinkedIn profiles via Google (no connect needed)', g(plan.booleanLinkedIn)],
    tech && ['GitHub profiles via Google', g(plan.booleanGitHub)],
    tech && ['GitHub user search (location + language)', `https://github.com/search?q=${encodeURIComponent(`location:"${city}" language:${lang}`)}&type=users`],
    tech && ['Stack Overflow users via Google', g(`site:stackoverflow.com/users "${city}" ${or((plan.skills || []).slice(0, 2))}`)],
    design && ['Behance via Google', g(`site:behance.net ${or(plan.titles || [p.title])} "${city}"`)],
    design && ['Dribbble via Google', g(`site:dribbble.com ${or(plan.titles || [p.title])} "${city}"`)],
    ['Resumes / CVs via Google', g(`(intitle:resume OR intitle:cv) ${or(plan.skills || [])} "${city}" -job -jobs -sample -template`)],
    ['Facebook groups posts via Google', g(`site:facebook.com/groups ${or(plan.titles || [p.title])} "${city}"`)],
  ].filter(Boolean);
}

export function render(el, params) {
  const ps = db.state.positions.filter(p => p.status !== 'closed');
  const pid = params.id || ps[0]?.id;
  const p = getPosition(pid);
  if (!p) { el.innerHTML = '<h1>Sourcing</h1><div class="card empty">Add a position first. <a href="#positions">Positions →</a></div>'; return; }
  let plan = p.sourcingPlan || quickPlan(p);
  let found = [];

  el.innerHTML = `
    <h1>Sourcing</h1><p class="sub">Find the right people for the JD — no LinkedIn connection requests needed.</p>
    <div class="card row">
      <label style="margin:0">Position</label>
      <select id="pos" style="max-width:320px">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>
      <span class="small muted">${esc(p.location || '')} · ${esc(p.expMin || 0)}–${esc(p.expMax || '')} yrs · ${list(p.skills).map(esc).join(', ')}</span>
    </div>
    <div class="grid g2">
      <div class="card"><div class="row spread"><h2>1. Search plan</h2><button class="ai" id="genPlan">✨ Smarter plan with AI</button></div>
        <div id="plan"></div></div>
      <div class="card"><h2>2. Paste profiles → ranked shortlist</h2>
        <p class="small muted">Open the search links, then copy results (names, headlines, snippets), CVs, or rows from a sheet and paste here. Separate people with a blank line. Or use the browser extension to capture one profile at a time.</p>
        <textarea id="paste" style="min-height:200px" placeholder="Rahim Uddin — Senior Shopify Developer at X — Dhaka — 5 years — Liquid, React…&#10;&#10;Karim Ahmed — …"></textarea>
        <div class="row" style="margin-top:8px"><button class="ai" id="rank">✨ Extract &amp; rank</button><button id="rankQuick">Quick rank (no AI)</button></div>
      </div>
    </div>
    <div class="card" id="resCard" style="display:none"><div class="row spread"><h2>Who to reach out to</h2>
      <div class="row"><button class="primary" id="addSel">Add selected to pipeline</button></div></div>
      <div class="table-wrap" id="res"></div></div>`;

  $('#pos', el).onchange = e => location.hash = '#sourcing?id=' + e.target.value;

  const drawPlan = () => {
    $('#plan', el).innerHTML = `
      ${links(plan, p).map(([n, u]) => `<div class="row spread" style="padding:4px 0;border-bottom:1px solid var(--line)"><span>🔗 ${esc(n)}</span><a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">Open</a></div>`).join('')}
      <div class="field" style="margin-top:10px"><label>Boolean (LinkedIn X-ray)</label><div class="row"><input readonly value="${esc(plan.booleanLinkedIn)}"><button class="sm" data-cp="${esc(plan.booleanLinkedIn)}">Copy</button></div></div>
      <div class="field"><label>Boolean (job boards / CV databases)</label><div class="row"><input readonly value="${esc(plan.booleanGeneral)}"><button class="sm" data-cp="${esc(plan.booleanGeneral)}">Copy</button></div></div>
      ${plan.titles?.length > 1 ? `<p class="small"><b>Also search titles:</b> ${plan.titles.map(esc).join(', ')}</p>` : ''}
      ${plan.idealProfile ? `<p class="small"><b>Ideal profile:</b> ${esc(plan.idealProfile)}</p>` : ''}
      ${plan.otherSources?.length ? `<p class="small"><b>Other places to look:</b></p><ul class="small">${plan.otherSources.map(s => `<li><b>${esc(s.name)}</b> — ${esc(s.why)} <span class="muted">${esc(s.howToSearch || '')}</span></li>`).join('')}</ul>` : ''}
      ${plan.redFlags?.length ? `<p class="small"><b>Red flags:</b> ${plan.redFlags.map(esc).join(' · ')}</p>` : ''}`;
    $$('[data-cp]', el).forEach(b => b.onclick = () => copy(b.dataset.cp));
  };
  drawPlan();

  $('#genPlan', el).onclick = async e => {
    busy(e.target, true, 'Thinking…');
    try { plan = { ...quickPlan(p), ...(await ai.sourcingPlan(p)) }; p.sourcingPlan = plan; save(); drawPlan(); }
    catch (err) { toast(err.message, 'err'); }
    busy(e.target, false);
  };

  const drawResults = () => {
    found.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    $('#resCard', el).style.display = '';
    $('#res', el).innerHTML = `<table><tr><th><input type="checkbox" id="all"></th><th>Score</th><th>Name</th><th>Title</th><th>Location</th><th>Exp</th><th>Why</th></tr>
      ${found.map((c, i) => `<tr><td><input type="checkbox" data-i="${i}" ${c.reachOut !== false && (c.score ?? 0) >= 60 ? 'checked' : ''}></td>
        <td>${scoreBadge(c.score)}</td>
        <td><b>${c.profileUrl ? `<a href="${esc(c.profileUrl)}" target="_blank">${esc(c.name)}</a>` : esc(c.name)}</b></td>
        <td>${esc(c.title)}</td><td>${esc(c.location)}</td><td>${esc(c.expYears ?? '')}</td><td class="small">${esc(c.scoreReasons)}</td></tr>`).join('')}</table>`;
    $('#all', el).onchange = e => $$('[data-i]', el).forEach(x => x.checked = e.target.checked);
  };

  $('#rank', el).onclick = async e => {
    const text = $('#paste', el).value.trim(); if (!text) return toast('Paste some profiles first', 'err');
    busy(e.target, true, 'Reading profiles…');
    try {
      const r = await ai.extractMany(text);
      found = (r.candidates || []).filter(c => c.name);
      if (!found.length) throw new Error('No profiles found in the text');
      e.target.textContent = 'Ranking…';
      const s = await ai.scoreCandidates(p, found);
      (s.results || []).forEach(x => { if (found[x.i]) Object.assign(found[x.i], { score: x.score, scoreReasons: x.reason, reachOut: x.reachOut }); });
      drawResults();
    } catch (err) { toast(err.message, 'err'); }
    busy(e.target, false);
  };

  $('#rankQuick', el).onclick = () => {
    const blocks = $('#paste', el).value.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    found = blocks.map(b => {
      const first = b.split('\n')[0];
      const parts = first.split(/\s[-–—|·]\s/);
      const exp = (b.match(/(\d+(?:\.\d+)?)\+?\s*(?:years|yrs)/i) || [])[1];
      const c = { name: parts[0].slice(0, 60), title: parts[1] || '', location: parts[2] || '', expYears: exp ? Number(exp) : null,
        summary: b, skills: list(p.skills).filter(s => b.toLowerCase().includes(s.toLowerCase())),
        email: (b.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [])[0] || '', profileUrl: (b.match(/https?:\/\/\S+/) || [])[0] || '' };
      const q = quickScore(c, p); return { ...c, score: q.score, scoreReasons: q.reasons };
    });
    drawResults();
  };

  $('#addSel', el).onclick = () => {
    let n = 0, d = 0;
    $$('[data-i]:checked', el).forEach(x => {
      const c = found[x.dataset.i];
      const r = addCandidate({ name: c.name, title: c.title, location: c.location, expYears: c.expYears, skills: list(c.skills),
        email: c.email || '', profileUrl: c.profileUrl || '', notes: c.summary || '', positionId: p.id, source: 'sourcing',
        score: c.score, scoreReasons: c.scoreReasons }, { silent: true });
      r.duplicate ? d++ : n++;
    });
    save(); toast(`${n} added to pipeline${d ? `, ${d} already existed` : ''}`);
  };
}
