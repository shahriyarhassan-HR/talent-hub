// Company: info, values and culture. Every AI feature uses this, so JDs and messages sound like YOU.
import { db, saveCompany } from '../store.js';
import { esc, toast, $, busy } from '../utils.js';
import * as ai from '../ai.js';

const FIELDS = [
  ['name', 'Company name', 'input'], ['website', 'Website / careers page', 'input'],
  ['about', 'About the company', 'textarea'], ['values', 'Values (one per line)', 'textarea'],
  ['culture', 'Culture & ways of working', 'textarea'], ['benefits', 'Benefits & perks', 'textarea'],
  ['locations', 'Office locations / remote policy', 'input'], ['hiringProcess', 'Hiring process (steps)', 'textarea'],
];

export function render(el) {
  const c = db.company;
  el.innerHTML = `
    <h1>Company profile</h1>
    <p class="sub">Fill once. AI uses this in every JD, post and outreach message.</p>
    <div class="card">
      <h2>✨ Fast fill with AI</h2>
      <p class="small muted">Paste text from your website's About/Careers page, a company deck or LinkedIn page.</p>
      <textarea id="src" placeholder="Paste company text here…"></textarea>
      <div class="row" style="margin-top:8px"><button class="ai" id="fillAI">✨ Fill the form from this text</button></div>
    </div>
    <div class="card"><form id="f">
      <div class="grid g2">${FIELDS.map(([k, l, t]) => `<div class="field" style="${t === 'textarea' ? 'grid-column:span 1' : ''}">
        <label>${l}</label>${t === 'input' ? `<input name="${k}" value="${esc(c[k])}">` : `<textarea name="${k}">${esc(c[k])}</textarea>`}</div>`).join('')}</div>
      <button class="primary">Save company profile</button>
    </form></div>`;

  $('#f', el).onsubmit = e => {
    e.preventDefault();
    saveCompany(Object.fromEntries(new FormData(e.target)));
    toast('Company profile saved');
  };
  $('#fillAI', el).onclick = async e => {
    const text = $('#src', el).value.trim();
    if (!text) return toast('Paste some text first', 'err');
    busy(e.target, true, 'Reading…');
    try {
      const r = await ai.companyFromText(text);
      FIELDS.forEach(([k]) => {
        const v = Array.isArray(r[k]) ? r[k].join('\n') : r[k];
        if (v) el.querySelector(`[name="${k}"]`).value = v;
      });
      toast('Filled. Check it, then click Save.');
    } catch (err) { toast(err.message, 'err'); }
    busy(e.target, false);
  };
}
