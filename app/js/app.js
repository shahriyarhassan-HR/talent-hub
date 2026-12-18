// app.js — the router. Each menu item = one file in views/.
import { onChange, takeDailySnapshot, db } from './store.js';
import { $$ } from './utils.js';
import { PROVIDERS } from './ai.js';
import * as dashboard from './views/dashboard.js';
import * as company from './views/company.js';
import * as positions from './views/positions.js';
import * as jobpost from './views/jobpost.js';
import * as sourcing from './views/sourcing.js';
import * as candidates from './views/candidates.js';
import * as reports from './views/reports.js';
import * as settings from './views/settings.js';

const routes = { dashboard, company, positions, jobpost, sourcing, candidates, reports, settings };

export function params() {
  const q = location.hash.split('?')[1] || '';
  return Object.fromEntries(new URLSearchParams(q));
}

function render() {
  const name = location.hash.slice(1).split('?')[0] || 'dashboard';
  const view = routes[name] || dashboard;
  $$('#nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + name));
  const el = document.getElementById('view');
  el.innerHTML = '';
  view.render(el, params());
  const s = db.settings;
  document.getElementById('aiState').innerHTML = s.apiKey
    ? `✅ AI on · ${PROVIDERS[s.aiProvider]?.label.split(' (')[0] || s.aiProvider}`
    : `⚪ AI off · <a href="#settings" style="color:#a5b4fc">add free key</a>`;
}

window.addEventListener('hashchange', render);
// Data changed in another tab or in the extension popup -> refresh screen.
onChange(info => { if (info && info.external) render(); });

takeDailySnapshot();
render();
