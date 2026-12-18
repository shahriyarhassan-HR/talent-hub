// popup.js — the small window when you click the extension icon.
// It reads ONLY the page you are looking at, ONLY when you click "Capture". No background scraping.
import { db, addCandidate, getPosition } from './app/js/store.js';
import { list, quickScore, esc } from './app/js/utils.js';
import * as ai from './app/js/ai.js';
import * as act from './app/js/actions.js';

const $ = s => document.querySelector(s);
const status = t => $('#status').textContent = t;

$('#openApp').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('app/index.html') });
$('#ai').textContent = ai.aiReady() ? '✨ AI on' : 'AI off (add key in dashboard)';

const ps = db.state.positions.filter(p => p.status !== 'closed');
$('#pos').innerHTML = `<option value="">— no position —</option>` + ps.map(p => `<option value="${p.id}">${esc(p.title)}</option>`).join('');
try { const last = localStorage.getItem('talenthub:lastPos'); if (last && getPosition(last)) $('#pos').value = last; } catch {}
$('#pos').onchange = () => { try { localStorage.setItem('talenthub:lastPos', $('#pos').value); } catch {} };

// Runs inside the page (only on click).
function grabPage() {
  const pick = sel => document.querySelector(sel)?.innerText?.trim() || '';
  const mail = [...document.querySelectorAll('a[href^="mailto:"]')].map(a => a.href.slice(7).split('?')[0])[0] || '';
  return {
    url: location.href.split('?')[0], title: document.title,
    h1: pick('h1'), headline: pick('.text-body-medium') || pick('h2'),
    selection: String(window.getSelection() || ''),
    email: mail || (document.body.innerText.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [''])[0],
    text: document.body.innerText.slice(0, 15000),
  };
}

let page = null;

$('#capture').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || /^(chrome|edge|about):/.test(tab.url || '')) return status('Open a profile page first (LinkedIn, GitHub, a CV, etc.).');
  status('Reading page…');
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grabPage });
    page = result;
  } catch (e) { return status('Cannot read this page: ' + e.message); }

  const text = page.selection || page.text;
  let c = { name: page.h1, title: page.headline, email: page.email, profileUrl: page.url, notes: '' };
  if (ai.aiReady()) {
    status('AI is reading the profile…');
    try {
      const r = await ai.parseProfile(text, page.url);
      c = { ...c, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v != null)), notes: r.summary || '' };
    } catch (e) { status('AI failed, filled basics only: ' + e.message); }
  } else {
    const pos = getPosition($('#pos').value);
    c.skills = pos ? list(pos.skills).filter(s => text.toLowerCase().includes(s.toLowerCase())) : [];
    c.notes = text.slice(0, 600);
  }
  fillForm(c);
  status('Check the details, then save.');
};

function fillForm(c) {
  const f = $('#f'); f.style.display = '';
  ['name', 'title', 'location', 'expYears', 'email', 'phone', 'notes', 'profileUrl'].forEach(k => f.elements[k].value = c[k] ?? '');
  f.elements.skills.value = list(c.skills).join(', ');
  showScore();
}

function current() {
  const d = Object.fromEntries(new FormData($('#f')));
  d.skills = list(d.skills); d.positionId = $('#pos').value; d.source = 'extension';
  return d;
}

function showScore() {
  const pos = getPosition($('#pos').value);
  if (!pos) return $('#score').textContent = 'Pick a position to see the match score.';
  const q = quickScore(current(), pos);
  $('#score').innerHTML = `Match: <b>${q.score}/100</b> — ${esc(q.reasons)}`;
}
$('#f').addEventListener('input', showScore);
$('#pos').addEventListener('change', () => $('#f').style.display !== 'none' && showScore());

async function saveCand() {
  const d = current();
  const pos = getPosition(d.positionId);
  if (pos) {
    const q = quickScore(d, pos); d.score = q.score; d.scoreReasons = q.reasons;
    if (ai.aiReady()) {
      try { status('AI scoring…'); const r = await ai.scoreCandidates(pos, [d]); const x = r.results?.[0]; if (x) { d.score = x.score; d.scoreReasons = x.reason; } } catch {}
    }
  }
  const r = addCandidate(d);
  status(r.duplicate ? 'Already in pipeline — details merged.' : `Saved ✓ ${d.score != null ? `(score ${d.score})` : ''}`);
  return r.candidate;
}

$('#f').onsubmit = async e => { e.preventDefault(); await saveCand(); };
$('#saveTest').onclick = async () => {
  if (!$('#f').reportValidity()) return;
  const c = await saveCand(); act.sendTest([c.id]);
};
$('#saveSched').onclick = async () => {
  if (!$('#f').reportValidity()) return;
  const c = await saveCand();
  if (db.settings.schedulingLink) act.schedule([c.id]);
  else chrome.tabs.create({ url: chrome.runtime.getURL('app/index.html#candidates') });
};

// toast() needs a container in the popup
document.body.insertAdjacentHTML('beforeend', '<div id="toasts"></div>');
