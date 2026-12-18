// store.js — all data lives here.
// Today: saved in the browser (localStorage). Free, no server.
// Later: swap load()/persist() for Supabase/Firebase without touching the screens.

const KEY = 'talenthub:v1';

export const STAGES = [
  { id: 'sourced',     label: 'Sourced' },
  { id: 'contacted',   label: 'Contacted' },
  { id: 'test_sent',   label: 'Test sent' },
  { id: 'test_passed', label: 'Test passed' },
  { id: 'interview',   label: 'Interview' },
  { id: 'offer',       label: 'Offer' },
  { id: 'hired',       label: 'Hired' },
  { id: 'rejected',    label: 'Rejected' },
];

export const POSITION_STATUS = ['open', 'planned', 'on-hold', 'closed'];

const DEFAULT_TEMPLATES = {
  outreach:
`Hi {{first_name}},

I'm {{sender}} from {{company}}. We're hiring a {{position}} ({{location}}) and your background looks like a strong fit{{why}}.

Would you be open to a short chat this week?

Best,
{{sender}}`,
  test:
`Hi {{first_name}},

Thank you for your interest in the {{position}} role at {{company}}.
As the next step, please complete this short assessment: {{test_link}}

Please try to finish it within 3 days. Reply to this email if you have any questions.

Best,
{{sender}}`,
  interview:
`Hi {{first_name}},

Great news. We'd like to invite you to an interview for the {{position}} role at {{company}}.

{{slot_text}}

Looking forward to talking with you.

Best,
{{sender}}`,
  rejection:
`Hi {{first_name}},

Thank you for your time and interest in the {{position}} role at {{company}}.
After careful review we've decided to move forward with other candidates. We'll keep your profile for future roles.

Best wishes,
{{sender}}`,
};

function empty() {
  return {
    version: 1,
    company: { name: '', website: '', about: '', values: '', culture: '', benefits: '', locations: '', hiringProcess: '' },
    positions: [],
    candidates: [],
    events: [],      // every action is logged here -> reports
    snapshots: [],   // one auto snapshot per day -> daily/weekly/monthly history
    settings: {
      aiProvider: 'gemini', apiKey: '', model: '',
      mailClient: 'gmail', senderName: '', senderEmail: '',
      schedulingLink: '', testLink: '', interviewMinutes: 45, interviewers: '',
      templates: { ...DEFAULT_TEMPLATES },
    },
  };
}

function merge(base, data) {
  data = data || {};
  return {
    ...base, ...data,
    company: { ...base.company, ...(data.company || {}) },
    settings: {
      ...base.settings, ...(data.settings || {}),
      templates: { ...base.settings.templates, ...((data.settings || {}).templates || {}) },
    },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(empty(), JSON.parse(raw));
  } catch (e) { console.warn('Could not read saved data', e); }
  return empty();
}

let state = load();
const listeners = new Set();

export const db = {
  get state() { return state; },
  get settings() { return state.settings; },
  get company() { return state.company; },
};

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { alert('Could not save. Browser storage may be full. Export your data from Settings.'); }
  listeners.forEach(fn => fn());
}

// Another tab/popup changed data -> reload it here.
window.addEventListener('storage', e => {
  if (e.key === KEY) { state = load(); listeners.forEach(fn => fn({ external: true })); }
});

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const now = () => new Date().toISOString();

// ---------- events (the base of every report) ----------
export function logEvent(type, data = {}) {
  state.events.push({ id: uid(), type, at: now(), ...data });
}

// ---------- company ----------
export function saveCompany(c) { state.company = { ...state.company, ...c }; save(); }

// ---------- positions ----------
export function getPosition(id) { return state.positions.find(p => p.id === id); }

export function upsertPosition(p) {
  if (p.id && getPosition(p.id)) {
    const old = getPosition(p.id);
    if (old.status !== p.status) logEvent('position_status', { positionId: p.id, from: old.status, to: p.status });
    Object.assign(old, p, { updatedAt: now() });
  } else {
    p.id = uid(); p.createdAt = now();
    if (p.status === 'open') p.openedAt = now();
    state.positions.push(p);
    logEvent('position_created', { positionId: p.id, status: p.status });
  }
  if (p.status === 'open' && !getPosition(p.id).openedAt) getPosition(p.id).openedAt = now();
  save();
  return getPosition(p.id);
}

export function deletePosition(id) {
  state.positions = state.positions.filter(p => p.id !== id);
  save();
}

// ---------- candidates ----------
export function getCandidate(id) { return state.candidates.find(c => c.id === id); }

export function findDuplicate(c) {
  const url = (c.profileUrl || '').split('?')[0].replace(/\/$/, '').toLowerCase();
  const email = (c.email || '').toLowerCase();
  return state.candidates.find(x =>
    (url && (x.profileUrl || '').split('?')[0].replace(/\/$/, '').toLowerCase() === url) ||
    (email && (x.email || '').toLowerCase() === email));
}

export function addCandidate(c, { silent = false } = {}) {
  const dup = findDuplicate(c);
  if (dup) {
    Object.keys(c).forEach(k => { if (c[k] && !dup[k]) dup[k] = c[k]; });
    if (!silent) save();
    return { candidate: dup, duplicate: true };
  }
  const cand = {
    id: uid(), name: '', title: '', location: '', expYears: '', skills: [], email: '', phone: '',
    profileUrl: '', source: 'manual', notes: '', positionId: '', score: null, scoreReasons: '',
    ...c, stage: c.stage || 'sourced', createdAt: now(), history: [{ stage: c.stage || 'sourced', at: now() }],
  };
  state.candidates.push(cand);
  logEvent('candidate_added', { candidateId: cand.id, positionId: cand.positionId, source: cand.source });
  if (!silent) save();
  return { candidate: cand, duplicate: false };
}

export function updateCandidate(id, patch) {
  const c = getCandidate(id); if (!c) return;
  Object.assign(c, patch); save();
}

export function moveStage(id, stage, meta = {}) {
  const c = getCandidate(id); if (!c || c.stage === stage) return;
  logEvent('stage', { candidateId: id, positionId: c.positionId, from: c.stage, to: stage, ...meta });
  c.stage = stage;
  c.history = c.history || [];
  c.history.push({ stage, at: now() });
  if (stage === 'hired') c.hiredAt = now();
}

export function deleteCandidates(ids) {
  const set = new Set(ids);
  state.candidates = state.candidates.filter(c => !set.has(c.id));
  save();
}

// ---------- daily snapshot (automatic history for reports) ----------
export function takeDailySnapshot() {
  const day = new Date().toISOString().slice(0, 10);
  if (state.snapshots.some(s => s.day === day)) return;
  const byStage = {};
  STAGES.forEach(s => byStage[s.id] = state.candidates.filter(c => c.stage === s.id).length);
  state.snapshots.push({
    day,
    openPositions: state.positions.filter(p => p.status === 'open').length,
    headcountNeeded: state.positions.filter(p => p.status === 'open' || p.status === 'planned')
      .reduce((n, p) => n + (Number(p.headcount) || 1), 0),
    byStage,
  });
  if (state.snapshots.length > 400) state.snapshots = state.snapshots.slice(-400);
  save();
}

// ---------- backup ----------
export function exportAll() { return JSON.stringify(state, null, 2); }
export function importAll(json, mode = 'replace') {
  const data = JSON.parse(json);
  if (mode === 'merge') {
    const ids = new Set(state.candidates.map(c => c.id));
    const pids = new Set(state.positions.map(p => p.id));
    (data.positions || []).forEach(p => { if (!pids.has(p.id)) state.positions.push(p); });
    (data.candidates || []).forEach(c => { if (!ids.has(c.id) && !findDuplicate(c)) state.candidates.push(c); });
    const eids = new Set(state.events.map(e => e.id));
    (data.events || []).forEach(e => { if (!eids.has(e.id)) state.events.push(e); });
  } else {
    state = merge(empty(), data);
  }
  save();
}
export function resetAll() { state = empty(); save(); }
