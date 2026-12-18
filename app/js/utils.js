// utils.js — small helpers used everywhere (no AI, no storage).
import { db } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const list = s => Array.isArray(s) ? s : String(s || '').split(/[,;\n|]/).map(x => x.trim()).filter(Boolean);
export const firstName = n => (String(n || '').trim().split(/\s+/)[0]) || 'there';
export const fmtDate = iso => iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 3800);
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); return true; }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
    ta.select(); document.execCommand('copy'); ta.remove(); toast('Copied'); return true;
  }
}

export function download(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function busy(btn, on, label = 'Working…') {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.textContent; btn.textContent = label; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}

// Simple modal. Returns the <dialog>; call close() to close.
export function modal(title, bodyHtml, { wide = false } = {}) {
  const d = document.createElement('dialog');
  d.className = wide ? 'wide' : '';
  d.innerHTML = `<div class="modal-head"><h3>${esc(title)}</h3><button class="icon" data-close>✕</button></div><div class="modal-body">${bodyHtml}</div>`;
  document.body.appendChild(d);
  d.querySelector('[data-close]').onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}

// ---------- templates: replace {{tags}} ----------
export function fill(tpl, vars) {
  return String(tpl || '').replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
}

export function vars(candidate, position, extra = {}) {
  const s = db.settings, c = db.company;
  return {
    first_name: candidate ? firstName(candidate.name) : 'there',
    name: candidate?.name || '',
    position: position?.title || 'open',
    location: position?.location || '',
    company: c.name || 'our company',
    sender: s.senderName || c.name || '',
    test_link: s.testLink || '[test link]',
    scheduling_link: s.schedulingLink || '',
    why: '',
    slot_text: '',
    ...extra,
  };
}

// ---------- email & calendar links (no server needed) ----------
export function composeUrl({ to = [], bcc = [], subject = '', body = '' }) {
  const client = db.settings.mailClient;
  const T = [].concat(to).filter(Boolean).join(','), B = [].concat(bcc).filter(Boolean).join(',');
  const e = encodeURIComponent;
  if (client === 'outlook') {
    // Outlook web has no bcc param; put everyone in "to" only when single, else bcc via mailto
    if (B) return `mailto:?bcc=${e(B)}&subject=${e(subject)}&body=${e(body)}`;
    return `https://outlook.office.com/mail/deeplink/compose?to=${e(T)}&subject=${e(subject)}&body=${e(body)}`;
  }
  if (client === 'mailto') return `mailto:${e(T)}?${B ? 'bcc=' + e(B) + '&' : ''}subject=${e(subject)}&body=${e(body)}`;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(T)}${B ? '&bcc=' + e(B) : ''}&su=${e(subject)}&body=${e(body)}`;
}

const gcalFmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function calendarUrl({ title, start, minutes = 45, details = '', guests = [] }) {
  const end = new Date(start.getTime() + minutes * 60000);
  const e = encodeURIComponent;
  if (db.settings.mailClient === 'outlook') {
    return `https://outlook.office.com/calendar/0/deeplink/compose?subject=${e(title)}&startdt=${e(start.toISOString())}&enddt=${e(end.toISOString())}&body=${e(details)}&to=${e(guests.join(','))}&online=true`;
  }
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${e(title)}&dates=${gcalFmt(start)}/${gcalFmt(end)}&details=${e(details)}&add=${e(guests.join(','))}`;
}

export function nextWorkSlot(hour = 11) {
  const d = new Date(); d.setDate(d.getDate() + 1);
  while (d.getDay() === 5 || d.getDay() === 6) d.setDate(d.getDate() + 1); // skip Fri/Sat (BD weekend); edit for your region
  d.setHours(hour, 0, 0, 0); return d;
}

export const toLocalInput = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

// ---------- quick match score without AI (fallback) ----------
export function quickScore(candidate, position) {
  if (!position) return { score: null, reasons: '' };
  const text = [candidate.title, candidate.skills?.join?.(' ') || candidate.skills, candidate.notes, candidate.summary].join(' ').toLowerCase();
  const must = list(position.skills), nice = list(position.niceToHave);
  const hit = must.filter(s => text.includes(s.toLowerCase()));
  const niceHit = nice.filter(s => text.includes(s.toLowerCase()));
  let score = must.length ? (hit.length / must.length) * 60 : 30;
  score += nice.length ? (niceHit.length / nice.length) * 10 : 5;
  const exp = parseFloat(candidate.expYears);
  const min = parseFloat(position.expMin) || 0, max = parseFloat(position.expMax) || 99;
  if (!isNaN(exp)) score += exp >= min && exp <= max + 2 ? 20 : exp >= min - 1 ? 10 : 0; else score += 8;
  const loc = (position.location || '').toLowerCase().split(/[,\s]+/)[0];
  if (/remote/i.test(position.workType || '') || (loc && (candidate.location || '').toLowerCase().includes(loc))) score += 10;
  const missing = must.filter(s => !hit.includes(s));
  return {
    score: Math.round(Math.min(100, score)),
    reasons: `Matched: ${hit.join(', ') || 'none'}${missing.length ? ' · Missing: ' + missing.join(', ') : ''}${!isNaN(exp) ? ` · ${exp} yrs exp` : ''}`,
  };
}

export function scoreBadge(s) {
  if (s === null || s === undefined || s === '') return '<span class="badge muted">–</span>';
  const cls = s >= 75 ? 'good' : s >= 50 ? 'mid' : 'low';
  return `<span class="badge ${cls}">${s}</span>`;
}

export function toCSV(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.map(q).join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n');
}
