// JD & Post: write a JD from company values + role, then post it everywhere with "Copy & open".
import { db, getPosition, upsertPosition, logEvent, save } from '../store.js';
import { esc, toast, $, $$, copy, busy, list, download, slug } from '../utils.js';
import * as ai from '../ai.js';

// Edit this list to add/remove job boards. {text} = short post, {url} = your careers page link.
export const BOARDS = [
  { name: 'LinkedIn – free job post', why: 'Free basic job post, biggest reach for tech & corporate roles.', url: () => 'https://www.linkedin.com/talent/post-a-job', copy: 'jd' },
  { name: 'LinkedIn – feed post', why: 'Your own post. Often more reach than the job post itself.', url: t => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(t)}`, copy: 'social' },
  { name: 'Facebook groups', why: 'Strong in Bangladesh: dev, design, QA, job groups.', url: () => 'https://www.facebook.com/groups/feed/', copy: 'social' },
  { name: 'X / Twitter', why: 'Good for dev and remote roles.', url: t => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t.slice(0, 270))}`, copy: 'social' },
  { name: 'WhatsApp / Teams', why: 'Share in referral & community groups.', url: t => `https://wa.me/?text=${encodeURIComponent(t)}`, copy: 'social' },
  { name: 'Indeed', why: 'Free organic posting in many countries.', url: () => 'https://employers.indeed.com/', copy: 'jd' },
  { name: 'Wellfound', why: 'Free for startups; tech & remote talent.', url: () => 'https://wellfound.com/recruit', copy: 'jd' },
  { name: 'Glassdoor', why: 'Employer brand + job listings.', url: () => 'https://www.glassdoor.com/employers/', copy: 'jd' },
  { name: 'Bdjobs', why: 'Largest Bangladesh job board (paid listing).', url: () => 'https://recruiter.bdjobs.com/', copy: 'jd' },
];

function templateJD(p) {
  const c = db.company;
  return `${p.title} — ${c.name}
${p.location || ''} · ${p.workType || ''} · ${p.expMin || 0}+ years

About us
${c.about || ''}

Our values
${(c.values || '').split('\n').filter(Boolean).map(v => '• ' + v.replace(/^[-•*]\s*/, '')).join('\n')}

What you need
${list(p.skills).map(s => '• ' + s).join('\n')}

Nice to have
${list(p.niceToHave).map(s => '• ' + s).join('\n')}

What we offer
${(c.benefits || '').split('\n').filter(Boolean).map(v => '• ' + v.replace(/^[-•*]\s*/, '')).join('\n')}

Hiring process
${c.hiringProcess || 'Short call → skills test → interview → offer'}

How to apply: ${c.website || 'reply to this post'}`.trim();
}

function templateSocial(p) {
  return `We're hiring! 🚀 ${db.company.name} is looking for a ${p.title} (${p.location || ''}, ${p.workType || ''}).
Must-haves: ${list(p.skills).slice(0, 4).join(', ')}. ${p.expMin ? p.expMin + '+ years experience.' : ''}
Apply / DM me. #hiring #${slug(p.title).replace(/-/g, '')}`;
}

// A single HTML page per job with Google "JobPosting" data -> free listing on Google for Jobs once hosted.
function careersPage(p) {
  const c = db.company;
  const remote = /remote/i.test(p.workType || '');
  const ld = {
    '@context': 'https://schema.org/', '@type': 'JobPosting',
    title: p.title, description: (p.jd || templateJD(p)).replace(/\n/g, '<br>'),
    datePosted: (p.openedAt || new Date().toISOString()).slice(0, 10),
    validThrough: p.targetDate || new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10),
    employmentType: 'FULL_TIME',
    hiringOrganization: { '@type': 'Organization', name: c.name, sameAs: c.website },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: (p.location || '').split(',')[0], addressCountry: (p.location || '').split(',').pop().trim() } },
    ...(remote ? { jobLocationType: 'TELECOMMUTE' } : {}),
  };
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)} – ${esc(c.name)}</title><meta name="description" content="${esc(c.name)} is hiring a ${esc(p.title)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#1f2330}h1{margin-bottom:0}.meta{color:#6b7280}pre{white-space:pre-wrap;font:inherit}a.apply{display:inline-block;background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none}</style>
</head><body><h1>${esc(p.title)}</h1><p class="meta">${esc(c.name)} · ${esc(p.location || '')} · ${esc(p.workType || '')}</p>
<pre>${esc(p.jd || templateJD(p))}</pre>
<p><a class="apply" href="mailto:${esc(db.settings.senderEmail || '')}?subject=${encodeURIComponent('Application: ' + p.title)}">Apply now</a></p></body></html>`;
}

export function render(el, params) {
  const ps = db.state.positions.filter(p => p.status !== 'closed');
  const pid = params.id || ps[0]?.id;
  const p = getPosition(pid);
  if (!p) { el.innerHTML = '<h1>JD &amp; Post</h1><div class="card empty">Add a position first. <a href="#positions">Positions →</a></div>'; return; }

  el.innerHTML = `
    <h1>JD &amp; Post</h1><p class="sub">Write once with your values & culture, then post to every site in a few clicks.</p>
    <div class="card row">
      <label style="margin:0">Position</label>
      <select id="pos" style="max-width:320px">${ps.map(x => `<option value="${x.id}" ${x.id === pid ? 'selected' : ''}>${esc(x.title)} (${x.status})</option>`).join('')}</select>
      <select id="lang" style="max-width:140px"><option>English</option><option>Bangla</option></select>
      <select id="tone" style="max-width:200px"><option>warm and professional</option><option>startup, energetic</option><option>formal, corporate</option></select>
    </div>
    <div class="grid g2">
      <div class="card">
        <div class="row spread"><h2>Job description</h2>
          <div class="row"><button class="ai" id="genJD">✨ Write with AI</button><button id="tplJD">Use template</button></div></div>
        <textarea id="jd" style="min-height:420px">${esc(p.jd || '')}</textarea>
        <div class="row" style="margin-top:8px"><button class="primary" id="saveJD">Save JD</button><button id="cpJD">Copy JD</button><button id="dlPage">⬇ Careers page (Google for Jobs)</button></div>
      </div>
      <div class="card">
        <div class="row spread"><h2>Short social post</h2>
          <div class="row"><button class="ai" id="genSoc">✨ Write with AI</button><button id="tplSoc">Template</button></div></div>
        <textarea id="soc" style="min-height:160px">${esc(p.social || '')}</textarea>
        <div class="row" style="margin-top:8px"><button id="cpSoc">Copy post</button></div>
        <h2 style="margin-top:18px">Post it</h2>
        <p class="small muted">"Copy &amp; open" copies the right text, then opens the site. Paste and publish there.</p>
        <div class="boards">${BOARDS.map((b, i) => `<div class="board"><b>${esc(b.name)}</b><p>${esc(b.why)}</p><button class="sm" data-board="${i}">Copy &amp; open</button></div>`).join('')}</div>
      </div>
    </div>`;

  const jd = $('#jd', el), soc = $('#soc', el);
  $('#pos', el).onchange = e => location.hash = '#jobpost?id=' + e.target.value;
  $('#tplJD', el).onclick = () => jd.value = templateJD(p);
  $('#tplSoc', el).onclick = () => soc.value = templateSocial(p);
  $('#genJD', el).onclick = async e => {
    busy(e.target, true, 'Writing…');
    try { jd.value = await ai.writeJD(p, { lang: $('#lang', el).value, tone: $('#tone', el).value }); toast('Draft ready. Edit, then Save.'); }
    catch (err) { toast(err.message, 'err'); }
    busy(e.target, false);
  };
  $('#genSoc', el).onclick = async e => {
    busy(e.target, true, 'Writing…');
    try { soc.value = await ai.socialPost(p, jd.value); } catch (err) { toast(err.message, 'err'); }
    busy(e.target, false);
  };
  const persist = () => { upsertPosition({ ...p, jd: jd.value, social: soc.value }); };
  $('#saveJD', el).onclick = () => { persist(); toast('Saved'); };
  $('#cpJD', el).onclick = () => copy(jd.value);
  $('#cpSoc', el).onclick = () => copy(soc.value);
  $('#dlPage', el).onclick = () => { persist(); download(`${slug(p.title)}.html`, careersPage(getPosition(p.id)), 'text/html'); toast('Upload this file to your free site (GitHub Pages / Netlify). See docs.'); };
  $$('[data-board]', el).forEach(b => b.onclick = async () => {
    const board = BOARDS[b.dataset.board];
    if (!jd.value.trim()) jd.value = templateJD(p);
    if (!soc.value.trim()) soc.value = templateSocial(p);
    persist();
    const text = board.copy === 'social' ? soc.value : jd.value;
    await copy(text);
    window.open(board.url(text), '_blank', 'noopener');
    logEvent('job_posted', { positionId: p.id, board: board.name }); save();
  });
}
