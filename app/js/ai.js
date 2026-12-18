// ai.js — one place for all AI calls.
// Works with FREE keys: Google Gemini (free tier), Groq (free tier), OpenRouter (free models), or paid OpenAI.
// The key stays in the user's own browser. Nothing goes to our server (we have none).
import { db, save } from './store.js';
import { list } from './utils.js';

export const PROVIDERS = {
  gemini:     { label: 'Google Gemini (free tier)', model: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey' },
  groq:       { label: 'Groq (free tier)', model: 'llama-3.3-70b-versatile', keyUrl: 'https://console.groq.com/keys', base: 'https://api.groq.com/openai/v1' },
  openrouter: { label: 'OpenRouter (free models)', model: 'meta-llama/llama-3.3-70b-instruct:free', keyUrl: 'https://openrouter.ai/keys', base: 'https://openrouter.ai/api/v1' },
  openai:     { label: 'OpenAI (paid)', model: 'gpt-4o-mini', keyUrl: 'https://platform.openai.com/api-keys', base: 'https://api.openai.com/v1' },
};

export const aiReady = () => !!db.settings.apiKey;

const SYSTEM = 'You are an expert talent acquisition partner. Be accurate, concise and practical. Never invent facts about a candidate that are not in the given text.';

// Turn raw API errors into plain advice.
function explain(status, msg = '') {
  const m = String(msg);
  if (/API key not valid|API_KEY_INVALID|invalid api key|Incorrect API key|401/i.test(m) || status === 401)
    return 'The API key is wrong. Copy it again from the provider (no spaces) and check the Provider box matches the key (Gemini keys start with "AIza", Groq with "gsk_", OpenRouter with "sk-or-").';
  if (status === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(m))
    return 'Free limit reached for now. Wait a minute, or switch provider (Groq is a good free backup).';
  if (/location is not supported|User location/i.test(m))
    return 'Gemini free tier is not available from this location. Switch Provider to Groq or OpenRouter (both free).';
  if (/has not been used|SERVICE_DISABLED|PERMISSION_DENIED|403/i.test(m) || status === 403)
    return 'This key is not allowed to use the AI API. Create the key at aistudio.google.com/apikey (not Google Cloud Console), or use Groq.';
  return m || `AI request failed (${status})`;
}

// Gemini model names change over time. If the saved/default one is gone, find a working Flash model automatically.
async function pickGeminiModel(key) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(explain(res.status, data.error?.message));
  const names = (data.models || [])
    .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => m.name.replace('models/', ''))
    .filter(n => /flash/.test(n) && !/(image|tts|live|audio|embedding|thinking|exp)/.test(n));
  const stable = names.filter(n => !/preview/.test(n));
  const pick = (stable.length ? stable : names).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
  if (!pick) throw new Error('No Gemini Flash model is available for this key. Try Groq.');
  return pick;
}

async function geminiCall(key, model, body) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return { res, data: await res.json().catch(() => ({})) };
}

export async function ask(prompt, { json = false, system = SYSTEM } = {}) {
  const s = db.settings;
  const key = String(s.apiKey || '').trim();
  if (!key) throw new Error('No AI key yet. Add a free key in Settings.');
  const p = PROVIDERS[s.aiProvider] || PROVIDERS.gemini;
  let model = String(s.model || '').trim() || (s.aiProvider === 'gemini' && s.autoModel) || p.model;
  if (json) prompt += '\n\nReturn ONLY valid JSON. No markdown, no explanation.';
  let text;

  if (s.aiProvider === 'gemini' || !p.base) {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, ...(json ? { responseMimeType: 'application/json' } : {}) },
    };
    let { res, data } = await geminiCall(key, model, body);
    // Model retired or renamed -> pick a current one, remember it, retry once.
    if (res.status === 404 || /not found|not supported for generateContent/i.test(data.error?.message || '')) {
      model = await pickGeminiModel(key);
      s.autoModel = model; s.model = ''; save();
      ({ res, data } = await geminiCall(key, model, body));
    }
    if (!res.ok) throw new Error(explain(res.status, data.error?.message));
    text = (data.candidates?.[0]?.content?.parts || []).map(x => x.text).join('');
    if (!text) throw new Error(data.promptFeedback?.blockReason ? 'AI blocked this request: ' + data.promptFeedback.blockReason : 'AI returned an empty answer. Try again.');
  } else {
    const res = await fetch(`${p.base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model, temperature: 0.4,
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
        ...(json && s.aiProvider !== 'openrouter' ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(explain(res.status, data.error?.message));
    text = data.choices?.[0]?.message?.content || '';
  }
  return json ? parseJSON(text) : text.trim();
}

function parseJSON(t) {
  t = String(t).replace(/```json|```/g, '').trim();
  try { return JSON.parse(t); } catch {}
  const m = t.match(/[\[{][\s\S]*[\]}]/);
  if (m) return JSON.parse(m[0]);
  throw new Error('AI did not return clean data. Try again.');
}

const companyBlock = () => {
  const c = db.company;
  return `Company: ${c.name}\nWebsite: ${c.website}\nAbout: ${c.about}\nValues: ${c.values}\nCulture: ${c.culture}\nBenefits: ${c.benefits}\nLocations: ${c.locations}\nHiring process: ${c.hiringProcess}`;
};
const positionBlock = p => `Role: ${p.title}\nDepartment: ${p.department || ''}\nLocation: ${p.location || ''} (${p.workType || ''})\nExperience: ${p.expMin || 0}-${p.expMax || ''} years\nMust-have skills: ${list(p.skills).join(', ')}\nNice to have: ${list(p.niceToHave).join(', ')}\nSalary: ${p.salary || 'not stated'}\nNotes: ${p.notes || ''}`;

// ---------- feature prompts ----------

export const companyFromText = text => ask(
  `From this text about a company, fill a profile. Keys: name, website, about (3-4 sentences), values (bullet lines), culture (bullet lines), benefits (bullet lines), locations, hiringProcess.\n\nTEXT:\n${text.slice(0, 12000)}`, { json: true });

export const writeJD = (p, { tone = 'warm and professional', lang = 'English' } = {}) => ask(
  `Write a job description in ${lang}. Tone: ${tone}. Use the company's values and culture so it feels real, not generic.
Sections: short hook, About us, The role, What you'll do (5-7 bullets), What you need (must-haves), Nice to have, What we offer, Hiring process, How to apply.
Plain text with simple "•" bullets, no markdown symbols like # or **. Keep it under 450 words.

${companyBlock()}

${positionBlock(p)}`);

export const socialPost = (p, jd) => ask(
  `Write a short, friendly LinkedIn/Facebook hiring post (max 90 words, 2-4 relevant hashtags, 1-2 emojis max) for this role. End with "Apply / DM me". Plain text.\n\n${positionBlock(p)}\n\nJD:\n${(jd || '').slice(0, 3000)}`);

export const sourcingPlan = p => ask(
  `Create a sourcing plan to find candidates WITHOUT sending LinkedIn connection requests.
Return JSON: {"titles":[5 alternative job titles], "skills":[top 6 search keywords], "booleanLinkedIn":"Google X-ray string using site:linkedin.com/in", "booleanGitHub":"Google X-ray string for github.com profiles (or empty if not technical)", "booleanGeneral":"boolean string for job boards/CV databases", "otherSources":[{"name":"","why":"","howToSearch":""}] (5 places specific to this role and location), "idealProfile":"2 sentences", "redFlags":[3 items]}

${positionBlock(p)}`, { json: true });

export const parseProfile = (text, url = '') => ask(
  `Extract a candidate profile from this page text. Return JSON: {"name":"","title":"","company":"","location":"","expYears":number or null,"skills":[up to 15],"email":"","phone":"","summary":"2 sentences"}. Use only facts in the text; leave empty if unknown.\nURL: ${url}\n\nTEXT:\n${text.slice(0, 14000)}`, { json: true });

export const extractMany = text => ask(
  `The text below contains several candidate profiles (pasted from search results, a spreadsheet or CVs). Extract each person.
Return JSON: {"candidates":[{"name":"","title":"","location":"","expYears":number or null,"skills":[],"email":"","profileUrl":"","summary":""}]}. Use only facts present.\n\nTEXT:\n${text.slice(0, 20000)}`, { json: true });

export const scoreCandidates = (p, cands) => ask(
  `Rank these candidates for the role. Score 0-100 for fit (skills 50%, experience 25%, location/work type 15%, other 10%).
Return JSON: {"results":[{"i":index,"score":number,"reason":"1 short line why","reachOut":true/false}]}.

${positionBlock(p)}

CANDIDATES:
${cands.map((c, i) => `#${i} ${c.name} | ${c.title} | ${c.location} | ${c.expYears ?? '?'} yrs | skills: ${list(c.skills).join(', ')} | ${c.summary || c.notes || ''}`).join('\n')}`, { json: true });

export const outreach = (p, c) => ask(
  `Write a short, personal outreach message (max 110 words) to this candidate for the role. Mention 1-2 specific things from their profile and 1 thing about our culture. No fake flattery. Plain text, start with "Hi ${(c.name || '').split(' ')[0] || 'there'},". Sign off as ${db.settings.senderName || 'the hiring team'}.

${companyBlock()}

${positionBlock(p)}

CANDIDATE: ${c.name} | ${c.title} | ${c.location} | ${c.expYears ?? '?'} yrs | ${list(c.skills).join(', ')} | ${c.summary || c.notes || ''}`);

export const reportSummary = statsText => ask(
  `You are writing a hiring status update for leadership. Using the numbers below, write 4-6 short bullet points: progress, bottlenecks, risks, and 2 next actions. Plain text with "•".\n\n${statsText}`);

export async function testKey() {
  const r = await ask('Reply with the single word: OK');
  const s = db.settings;
  return { reply: r, model: s.model || (s.aiProvider === 'gemini' && s.autoModel) || PROVIDERS[s.aiProvider]?.model };
}
