// Forever Gold CRM front end. Plain ES modules with no build step.
// This file is public, so it holds no client names and no customer data. Everything comes from the Worker
// after sign-in. All sheet text is untrusted (it comes from callers and forms), so it is only ever
// placed with text nodes, never as HTML.
import { HAND_SOURCES, MONEY_FIELDS, NOTES_MAX, STATUS_OPTIONS, adIdFromSource, digitsOnly, needsFollowUp, summarize } from './shared/leads.js';

const API_BASE = 'https://forever-gold-crm.forevergoldai.workers.dev';
const SESSION_KEY = 'fg_crm_session';
const TIME_ZONE = 'America/Denver';
const HELP_PHONE = '(406) 698-6693';
// Live updates: an open dashboard checks for new customers and numbers on its own.
// It never redraws while someone is typing, saving, or has touched the page in the last QUIET_MS,
// and the lead and add-a-customer pages never redraw on their own at all.
const LIVE_EVERY_MS = 60_000;
const QUIET_MS = 20_000;

class ApiError extends Error {
  constructor(status, code, message, data = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function call(path, { method = 'GET', body, token, form } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form || (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(0, 'offline', 'Could not reach the CRM. Check your connection and try again.');
  }
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) throw new ApiError(response.status, data.error || 'server_error', data.message || 'Something went wrong. Nothing was changed.', data);
  return data;
}

const liveApi = {
  businesses: () => call('/api/businesses'),
  login: (email, password, remember) => call('/api/login', { method: 'POST', body: { email, password, remember } }),
  password: (payload, token) => call('/api/password', { method: 'POST', body: payload, token }),
  forgot: (email) => call('/api/forgot', { method: 'POST', body: { email } }),
  reset: (payload) => call('/api/reset', { method: 'POST', body: payload }),
  me: (token, as) => call(`/api/me${as ? `?as=${encodeURIComponent(as)}` : ''}`, { token }),
  rank: (token) => call('/api/rank', { token }),
  requests: (token, business) => call(`/api/requests${business ? `?business=${encodeURIComponent(business)}` : ''}`, { token }),
  sendRequest: (token, form) => call('/api/requests', { method: 'POST', token, form }),
  requestReply: (payload, token) => call('/api/requests/reply', { method: 'POST', body: payload, token }),
  requestRead: (payload, token) => call('/api/requests/read', { method: 'POST', body: payload, token }),
  requestStatus: (payload, token) => call('/api/requests/status', { method: 'POST', body: payload, token }),
  person: (payload, token) => call('/api/people', { method: 'POST', body: payload, token }),
  leads: (business, token) => call(`/api/leads?business=${encodeURIComponent(business)}`, { token }),
  overview: (token) => call('/api/overview', { token }),
  update: (payload, token) => call('/api/leads/update', { method: 'POST', body: payload, token }),
  add: (payload, token) => call('/api/leads/add', { method: 'POST', body: payload, token }),
  ads: (business, range, token) => call(`/api/ads?business=${encodeURIComponent(business)}&range=${encodeURIComponent(range)}`, { token }),
  site: (business, range, token) => call(`/api/site?business=${encodeURIComponent(business)}&range=${encodeURIComponent(range)}&t=${Date.now()}`, { token }),
};
const api = () => window.CRM_API || liveApi;

const state = {
  ticket: 0,
  businesses: null,
  teamSlug: 'forever-gold',
  cache: {},
  drafts: {},
  replyDrafts: {},
  requestDrafts: {},
  openThreads: {},
  requestCache: {},
  filter: { view: 'follow', source: 'all', q: '', showTests: false },
  adsRange: '30d',
  siteRange: '30d',
  siteCache: {},
  adsCache: {},
  adNames: {},
  lastTouch: 0,
  saving: 0,
  liveTimer: null,
  teamData: null,
  prints: {},
};

// Sessions: the token only, never customer data. A browser may refuse storage, so every touch is guarded.
function readStore(store) {
  try {
    return JSON.parse(window[store].getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}
function getSession() {
  const session = readStore('localStorage') || readStore('sessionStorage') || state.memorySession || null;
  if (session && session.expiresAt && session.expiresAt * 1000 <= Date.now()) {
    clearSession();
    return null;
  }
  return session;
}
function saveSession(session, remember) {
  clearSession();
  state.memorySession = session;
  try {
    window[remember ? 'localStorage' : 'sessionStorage'].setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage blocked: the session lasts until this page closes.
  }
}
function clearSession() {
  state.memorySession = null;
  for (const store of ['localStorage', 'sessionStorage']) {
    try {
      window[store].removeItem(SESSION_KEY);
    } catch {
      // Nothing to clear.
    }
  }
}
function signOut() {
  clearTheme();
  clearSession();
  state.cache = {};
  state.siteCache = {};
  state.adsCache = {};
  state.drafts = {};
  state.replyDrafts = {}; state.requestDrafts = {}; state.openThreads = {}; state.requestCache = {};
  state.teamData = null;
  state.prints = {};
  state.brands = {};
  state.brand = null;
  go('#/');
}

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'value') {
      el.value = value;
      el.setAttribute('value', value);
    } else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return el;
}

function setBrand(name, themed) {
  const slot = document.getElementById('brand-name');
  const label = themed ? (name || 'Your CRM') : (name ? `Forever Gold CRM / ${name}` : 'Forever Gold CRM');
  if (slot) slot.textContent = label;
  document.title = label;
}

const THEME_VARS = ['--theme-bg', '--theme-card', '--theme-ink', '--theme-accent', '--theme-accent-text', '--theme-link', '--theme-display', '--theme-body'];

function clearTheme() {
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  for (const name of THEME_VARS) root.style.removeProperty(name);
  const mark = document.querySelector('header .brand img');
  if (mark) mark.hidden = false;
  if (mark && mark.dataset.forever) {
    mark.src = mark.dataset.forever;
    mark.alt = '';
    mark.classList.remove('brand-logo-client');
  }
  const call = document.querySelector('header .call-now');
  if (call) {
    call.hidden = false;
    call.href = 'tel:+14066986693';
    call.setAttribute('aria-label', 'Call Forever Gold AI at (406) 698-6693');
    call.replaceChildren(document.createTextNode('Call support'), (() => {
      const number = document.createElement('span');
      number.className = 'call-number';
      number.textContent = ' (406) 698-6693';
      return number;
    })());
  }
  setBrand('');
}

function applyTheme(brand) {
  if (!brand) {
    clearTheme();
    setBrand('');
    return;
  }
  const root = document.documentElement;
  root.dataset.theme = 'client';
  root.style.setProperty('--theme-bg', brand.bg || '#ffffff');
  root.style.setProperty('--theme-card', brand.card || '#ffffff');
  root.style.setProperty('--theme-ink', brand.ink || '#1a1a1a');
  root.style.setProperty('--theme-accent', brand.accent || '#1a1a1a');
  root.style.setProperty('--theme-accent-text', brand.accentText || '#ffffff');
  root.style.setProperty('--theme-link', brand.link || brand.accent || '#1a1a1a');
  root.style.setProperty('--theme-display', brand.display || 'Georgia, serif');
  root.style.setProperty('--theme-body', brand.body || 'Inter, system-ui, sans-serif');
  setBrand(brand.name, true);
  const mark = document.querySelector('header .brand img');
  if (mark) {
    if (!mark.dataset.forever) mark.dataset.forever = mark.getAttribute('src') || '';
    if (brand.logo) {
      mark.src = brand.logo;
      mark.alt = brand.name || '';
      mark.classList.add('brand-logo-client');
      mark.hidden = false;
    } else {
      mark.hidden = true; // No logo on their site: their name alone, never another company's mark.
    }
  }
  const call = document.querySelector('header .call-now');
  if (call) {
    call.hidden = false;
    call.href = 'tel:+14066986693';
    call.setAttribute('aria-label', 'Call Forever Gold support at (406) 698-6693');
    call.textContent = 'Call support';
  }
}
const appEl = () => document.getElementById('app');
function show(...nodes) {
  const app = appEl();
  app.replaceChildren(...nodes.flat().filter(Boolean));
  if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  if (typeof app.focus === 'function') app.focus({ preventScroll: true });
}
// A live redraw: same page, same scroll spot, and focus stays where the person left it.
function showQuietly(...nodes) {
  const y = typeof window.scrollY === 'number' ? window.scrollY : 0;
  appEl().replaceChildren(...nodes.flat().filter(Boolean));
  if (y && typeof window.scrollTo === 'function') window.scrollTo(0, y);
}
function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

const fmtMoney = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
function fmtWhen(ms) {
  if (ms === null || ms === undefined) return 'No date recorded';
  return new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
}
function fmtClock(ms) {
  return new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
}
// Speed to lead: how long an inquiry has sat with nobody recorded as contacting it.
// It counts from when the inquiry came in, so it is only as right as the Contact column.
function waitedFor(ms) {
  const minutes = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (minutes < 1) return 'under 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}
function waitTier(ms) {
  const minutes = (Date.now() - ms) / 60000;
  if (minutes < 5) return 'fresh';
  return minutes < 60 ? 'warm' : 'late';
}
function fmtDay(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
  if (!match) return text;
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'medium' }).format(new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])));
}
function fmtPhone(phone) {
  const digits = digitsOnly(phone);
  return digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : phone;
}
function telHref(phone) {
  const digits = digitsOnly(phone);
  if (digits.length === 10) return `tel:+1${digits}`;
  return digits.length > 10 && digits.length <= 15 ? `tel:+${digits}` : null;
}
const safeMail = (email) => (/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email || '') ? `mailto:${email}` : null);

const SOURCE_LABEL = { ad: 'Tracked ad', 'reported-ad': 'Reported ad (unverified)', social: 'Social referral', other: 'Other source', none: 'Source not recorded' };

function errorBox(error, retry) {
  return h('div', { class: 'page wrap' },
    h('h1', {}, 'That did not load'),
    h('p', { class: 'message', role: 'alert' }, error.message),
    h('p', { class: 'note' }, `This does not mean there are no records. If it keeps happening, call ${HELP_PHONE}.`),
    retry && h('button', { class: 'btn', type: 'button', onClick: retry }, 'Try again'));
}

// A session expired or the PIN changed: back to the sign-in for that business.
function handleSignedOut(error, slug) {
  if (error.status === 403 && error.code === 'set_password') {
    go('#/password');
    return true;
  }
  if (error.status !== 401) return false;
  clearSession();
  go(`#/sign-in/${encodeURIComponent(slug)}`);
  return true;
}

async function loadBusinesses() {
  if (state.businesses) return state.businesses;
  const data = await api().businesses();
  state.businesses = data.businesses;
  state.teamSlug = data.teamSlug || state.teamSlug;
  return state.businesses;
}

// ---------- Sign in ----------
function loginFields() {
  const message = h('p', { class: 'message', role: 'alert' });
  const email = h('input', { id: 'email', name: 'email', type: 'email', autocomplete: 'username', required: true, maxlength: 80 });
  const password = h('input', { id: 'password', name: 'password', type: 'password', autocomplete: 'current-password', required: true, maxlength: 64 });
  const reveal = h('button', { class: 'text-btn', type: 'button', 'aria-controls': 'password', 'aria-pressed': 'false', onClick: (event) => { const shown = password.type === 'password'; password.type = shown ? 'text' : 'password'; event.currentTarget.textContent = shown ? 'Hide password' : 'Show password'; event.currentTarget.setAttribute('aria-pressed', String(shown)); } }, 'Show password');
  const remember = h('input', { id: 'remember', type: 'checkbox', checked: true });
  const submit = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Sign in');
  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      message.textContent = '';
      if (!email.value.trim() || !password.value) {
        message.textContent = 'Enter your email and password.';
        (email.value.trim() ? password : email).focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Checking...';
      try {
        const keep = remember.checked !== false;
        const result = await api().login(email.value.trim(), password.value, keep);
        saveSession({
          token: result.token,
          slug: result.slug,
          isTeam: result.isTeam,
          mustSetPassword: Boolean(result.mustSetPassword),
          expiresAt: result.expiresAt,
        }, keep);
        state.cache = {};
        state.siteCache = {};
        state.adsCache = {};
        state.drafts = {};
  state.replyDrafts = {}; state.requestDrafts = {}; state.openThreads = {}; state.requestCache = {};
        state.teamData = null;
        state.prints = {};
        state.brands = {};
        state.brand = null;
        if (result.mustSetPassword) {
          go('#/password');
          return;
        }
        go(result.isTeam ? '#/team' : `#/b/${encodeURIComponent(result.slug)}`);
      } catch (error) {
        message.textContent = error.message;
        password.value = '';
        submit.disabled = false;
        submit.textContent = 'Sign in';
        password.focus();
      }
    },
  },
  h('label', { for: 'email' }, 'Email', email),
  h('label', { for: 'password' }, 'Password', password),
  reveal,
  h('label', { class: 'check', for: 'remember' }, remember, 'Keep me signed in on this device'),
  h('p', { class: 'note' }, 'On a shared device, uncheck this and sign out when you finish.'),
  submit);
  return { form, message };
}

function renderLogin() {
  clearTheme();
  const session = getSession();
  if (session?.mustSetPassword) {
    go('#/password');
    return;
  }
  if (session?.isTeam) {
    go('#/team');
    return;
  }
  if (session?.slug) {
    go(`#/b/${encodeURIComponent(session.slug)}`);
    return;
  }
  const { form, message } = loginFields();
  show(h('section', { class: 'signin wrap' },
    h('h1', {}, 'Sign in'),
    h('p', {}, 'Use your email and password.'),
    message,
    form,
    h('p', { class: 'note' }, h('a', { class: 'recovery-link', href: '#/forgot' }, 'Forgot your password? Click here.'))));
}

// "Forgot your password?": the link is emailed to the address on the login, and the answer is the same
// whether or not that email has one.
function renderForgot() {
  clearTheme();
  const message = h('p', { class: 'message', role: 'alert' });
  const email = h('input', { id: 'forgot-email', name: 'email', type: 'email', autocomplete: 'username', required: true, maxlength: 80 });
  const submit = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Email me a link');
  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      message.textContent = '';
      if (!email.value.trim()) {
        message.textContent = 'Enter the email you sign in with.';
        email.focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Sending...';
      try {
        const result = await api().forgot(email.value.trim());
        show(h('section', { class: 'signin wrap' },
          h('h1', {}, 'Check your email'),
          h('p', { role: 'status' }, result.message || 'If that email has a login, a link to make a new password is on its way. It works for 1 hour.'),
          h('p', { class: 'note' }, `Nothing after a few minutes? Check your spam folder, or call ${HELP_PHONE}.`),
          h('p', {}, h('a', { href: '#/sign-in' }, 'Back to sign in'))));
      } catch (error) {
        message.textContent = error.message;
        submit.disabled = false;
        submit.textContent = 'Email me a link';
      }
    },
  },
  h('label', { for: 'forgot-email' }, 'Email', email),
  submit);
  show(h('section', { class: 'signin wrap' },
    h('h1', {}, 'Forgot your password?'),
    h('p', {}, 'Enter the email you sign in with. We will email you a link to make a new password.'),
    message,
    form,
    h('p', {}, h('a', { href: '#/sign-in' }, 'Back to sign in'))));
}

// The emailed link opens #/reset/<code>. The code is taken off the address bar right away, so it is not
// left in the browser history, and kept only in memory until the new password is saved.
function renderReset(code) {
  clearTheme();
  if (code) {
    state.resetCode = code;
    if (typeof history !== 'undefined' && typeof history.replaceState === 'function') history.replaceState(null, '', '#/reset');
  }
  const message = h('p', { class: 'message', role: 'alert' });
  if (!state.resetCode) {
    show(h('section', { class: 'signin wrap' },
      h('h1', {}, 'That link did not work'),
      h('p', {}, 'Open the newest link from your email, or ask for a new one.'),
      h('p', {}, h('a', { class: 'btn btn-gold', href: '#/forgot' }, 'Email me a new link'))));
    return;
  }
  const password = h('input', { id: 'reset-password', name: 'password', type: 'password', autocomplete: 'new-password', required: true, maxlength: 64 });
  const confirm = h('input', { id: 'reset-confirm', name: 'confirm', type: 'password', autocomplete: 'new-password', required: true, maxlength: 64 });
  const submit = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Save password');
  const again = h('p', { hidden: true }, h('a', { href: '#/forgot' }, 'Email me a new link'));
  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      message.textContent = '';
      if (!password.value || password.value !== confirm.value) {
        message.textContent = password.value ? 'Those passwords did not match.' : 'Enter a password.';
        password.focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Saving...';
      try {
        const result = await api().reset({ token: state.resetCode, password: password.value, confirm: confirm.value, remember: true });
        state.resetCode = '';
        clearSession();
        saveSession({
          token: result.token,
          slug: result.slug,
          isTeam: result.isTeam,
          mustSetPassword: false,
          expiresAt: result.expiresAt,
        }, true);
        state.cache = {};
        state.siteCache = {};
        state.adsCache = {};
        state.drafts = {};
  state.replyDrafts = {}; state.requestDrafts = {}; state.openThreads = {}; state.requestCache = {};
        state.teamData = null;
        state.prints = {};
        state.brands = {};
        state.brand = null;
        go(result.isTeam ? '#/team' : `#/b/${encodeURIComponent(result.slug)}`);
      } catch (error) {
        message.textContent = error.message;
        if (error.code === 'reset_expired') {
          state.resetCode = '';
          again.hidden = false;
          return;
        }
        submit.disabled = false;
        submit.textContent = 'Save password';
      }
    },
  },
  h('label', { for: 'reset-password' }, 'New password', password),
  h('label', { for: 'reset-confirm' }, 'Type it again', confirm),
  submit);
  show(h('section', { class: 'signin wrap' },
    h('h1', {}, 'Make a new password'),
    h('p', {}, 'Any password works, even a short one.'),
    message,
    form,
    again));
}

function renderSetPassword() {
  const session = getSession();
  if (!session) {
    go('#/');
    return;
  }
  const message = h('p', { class: 'message', role: 'alert' });
  const password = h('input', { id: 'new-password', name: 'password', type: 'password', autocomplete: 'new-password', required: true, maxlength: 64 });
  const confirm = h('input', { id: 'confirm-password', name: 'confirm', type: 'password', autocomplete: 'new-password', required: true, maxlength: 64 });
  const submit = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Save password');
  const remember = Boolean(readStore('localStorage'));
  const finish = (result) => {
    saveSession({
      token: result.token,
      slug: result.slug,
      isTeam: result.isTeam,
      mustSetPassword: false,
      expiresAt: result.expiresAt,
    }, remember);
    go(result.isTeam ? '#/team' : `#/b/${encodeURIComponent(result.slug)}`);
  };
  const keep = h('button', {
    class: 'btn',
    type: 'button',
    onClick: async (event) => {
      message.textContent = '';
      event.currentTarget.disabled = true;
      try {
        finish(await api().password({ keep: true, remember }, session.token));
      } catch (error) {
        message.textContent = error.message;
        event.currentTarget.disabled = false;
      }
    },
  }, 'Keep the password I was given');
  const form = h('form', {
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      message.textContent = '';
      if (!password.value || password.value !== confirm.value) {
        message.textContent = password.value ? 'Those passwords did not match.' : 'Enter a password.';
        password.focus();
        return;
      }
      submit.disabled = true;
      try {
        finish(await api().password({ password: password.value, confirm: confirm.value, remember }, session.token));
      } catch (error) {
        message.textContent = error.message;
        submit.disabled = false;
      }
    },
  },
  h('label', { for: 'new-password' }, 'Password', password),
  h('label', { for: 'confirm-password' }, 'Type it again', confirm),
  h('p', { class: 'note' }, 'Any password works, even a short one. Or keep the one you were given.'),
  h('div', { class: 'save-row' }, submit, keep));
  show(h('section', { class: 'signin wrap' },
    h('h1', {}, 'Create your password'),
    message,
    form));
}

// One /api/me per business per visit. Painted before the records load, so there is no Forever Gold flash.
async function ensureBrand(slug) {
  const session = getSession();
  if (!session || typeof api().me !== 'function') return null;
  state.brands = state.brands || {};
  if (!(slug in state.brands)) {
    try {
      const me = await api().me(session.token, session.isTeam ? slug : '');
      state.brands[slug] = me?.brand || null;
    } catch {
      return state.brand || null; // A failed brand read never blocks the records.
    }
  }
  state.brand = state.brands[slug];
  if (state.brand) applyTheme(state.brand);
  else clearTheme();
  return state.brand;
}

// ---------- Dashboard ----------
function statBox(label, value, note, extra) {
  const known = value !== null && value !== undefined;
  return h('div', { class: 'stat' },
    h('dt', {}, label),
    h('dd', { class: known ? null : 'unknown' }, known ? value : 'Not available'),
    note && h('small', {}, note),
    extra || null);
}

// Each step reads as its recorded share of all inquiries, with the count and the updates still missing
// beside it. A blank is not a no: it stays counted as needing an update, never as a recorded result.
function stageBox(stage, inquiries) {
  if (stage.key === 'inquiries') return statBox(stage.label, count(stage.count || 0), 'Each percentage here is out of this number');
  const note = inquiries
    ? `${count(stage.count || 0)} of ${count(inquiries)} recorded as ${stage.label.toLowerCase()}${pendingNote(stage.notRecorded)}`
    : 'No inquiries yet';
  return statBox(stage.label, share(stage.count, inquiries), note);
}

function statsBlock(summary) {
  const moneyNote = item => `Recorded total · ${item.recorded || 0} customer amounts entered`;
  const inquiries = summary.total || 0;
  return [
    h('dl', { class: 'stats funnel', 'aria-label': 'Where your leads stand' },
      summary.stages.map(stage => stageBox(stage, inquiries))),
    h('dl', { class: 'stats money', 'aria-label': 'Money recorded' },
      statBox('Potential money', fmtMoney(summary.potential.total || 0), moneyNote(summary.potential)),
      statBox('Money collected', fmtMoney(summary.collected.total || 0), moneyNote(summary.collected)),
      statBox('Job costs', fmtMoney(summary.directCosts.total || 0), moneyNote(summary.directCosts)),
      statBox('Other costs', fmtMoney(summary.otherCosts.total || 0), moneyNote(summary.otherCosts))),
  ];
}

const VIEWS = [
  ['follow', 'Needs follow-up', needsFollowUp],
  ['all', 'All', () => true],
  ['booked', 'Booked', (lead) => ['Booked', 'Rescheduled'].includes(lead.bookingStatus)],
  ['paid', 'Paid', (lead) => ['Deposit paid', 'Paid in full'].includes(lead.paymentStatus)],
];

function filteredLeads(leads) {
  const { view, source, q, showTests } = state.filter;
  const test = VIEWS.find(([id]) => id === view)[2];
  const needle = q.trim().toLowerCase();
  const needleDigits = needle.replace(/\D/g, '');
  return leads.filter((lead) => {
    if (lead.isTest && !showTests) return false;
    if (!lead.isTest && !test(lead)) return false;
    if (source !== 'all' && lead.sourceKind !== source) return false;
    if (!needle) return true;
    if ([lead.name, lead.displayEmail, lead.project, lead.outcomeNotes].some((text) => (text || '').toLowerCase().includes(needle))) return true;
    return needleDigits.length >= 3 && digitsOnly(lead.phone).includes(needleDigits);
  });
}

function waitPill(lead) {
  if (lead.receivedAt === null || lead.receivedAt === undefined) return h('span', { class: 'pill todo' }, 'Needs follow-up');
  return h('span', { class: `pill wait ${waitTier(lead.receivedAt)}`, 'data-since': String(lead.receivedAt) }, `Waiting ${waitedFor(lead.receivedAt)}`);
}

// Live ticks keep every waiting time current without redrawing the page.
function refreshWaitTimes() {
  for (const pill of document.querySelectorAll('.pill.wait[data-since]')) {
    const since = Number(pill.getAttribute('data-since'));
    pill.textContent = `Waiting ${waitedFor(since)}`;
    pill.className = `pill wait ${waitTier(since)}`;
  }
  for (const slot of document.querySelectorAll('.wait-text[data-since]')) slot.textContent = waitedFor(Number(slot.getAttribute('data-since')));
}

// The one thing to do next: call whoever has waited longest. Nothing here is a guess; it reads the Contact column.
function callNext(slug, data) {
  const waiting = data.leads.filter(needsFollowUp);
  if (!data.leads.some((lead) => !lead.isTest)) return null;
  if (!waiting.length) {
    return h('section', { class: 'next-up clear', 'aria-label': 'Who to call next' },
      h('div', { class: 'next-copy' },
        h('h2', {}, 'No one is waiting on a call'),
        h('p', {}, 'No inquiry is waiting for its first successful contact or a retry.')));
  }
  const dated = waiting.filter((lead) => lead.receivedAt !== null && lead.receivedAt !== undefined).sort((a, b) => a.receivedAt - b.receivedAt);
  const first = dated[0] || waiting[0];
  const name = first.name || 'No name recorded';
  const tel = telHref(first.phone);
  const n = waiting.length;
  return h('section', { class: 'next-up', 'aria-label': 'Who to call next' },
    h('div', { class: 'next-copy' },
      h('h2', {}, `${count(n)} ${n === 1 ? 'person is' : 'people are'} waiting on a call`),
      dated.length
        ? h('p', {}, 'Longest wait: ', h('strong', {}, name), ', ', h('span', { class: 'wait-text', 'data-since': String(first.receivedAt) }, waitedFor(first.receivedAt)), '.')
        : h('p', {}, 'Next up: ', h('strong', {}, name), '.')),
    h('div', { class: 'next-actions' },
      tel && h('a', { class: 'btn btn-gold', href: tel, 'aria-label': `Call ${name} at ${fmtPhone(first.phone)}` }, 'Call now'),
      h('a', { class: 'btn', href: `#/b/${encodeURIComponent(slug)}/lead/${encodeURIComponent(first.key)}` }, 'Open')));
}

function leadCard(slug, lead, labels, onContacted = () => {}) {
  const pills = [
    lead.isTest && h('span', { class: 'pill test' }, 'Test'),
    needsFollowUp(lead) && waitPill(lead),
    lead.contactStatus && h('span', { class: 'pill' }, lead.contactStatus),
    lead.bookingStatus && h('span', { class: 'pill' }, lead.bookingStatus),
    lead.jobStatus && h('span', { class: 'pill' }, `Job: ${lead.jobStatus}`),
    lead.paymentStatus && h('span', { class: 'pill' }, lead.paymentStatus),
  ];
  const tel = telHref(lead.phone);
  const name = lead.name || 'No name recorded';
  const box = h('select', { 'aria-label': `Contact status for ${name}` },
    ['', 'Attempted', 'Reached', 'Qualified', 'Not a fit'].map(value => h('option', { value, selected: value === lead.contactStatus }, value || 'Not recorded')));
  box.addEventListener('change', () => onContacted(lead, box));
  return h('li', { class: 'lead' },
    h('a', { class: 'lead-main', href: `#/b/${encodeURIComponent(slug)}/lead/${encodeURIComponent(lead.key)}` },
      h('span', { class: 'lead-name' }, name),
      h('span', { class: 'lead-meta' }, fmtWhen(lead.receivedAt)),
      h('span', { class: 'lead-meta' }, [lead.project && `${labels.project || 'Project'}: ${lead.project}`, state.adNames[adIdFromSource(lead.source)] ? `Ad: ${state.adNames[adIdFromSource(lead.source)]}` : SOURCE_LABEL[lead.sourceKind]].filter(Boolean).join(' · ')),
      h('span', { class: 'pills' }, pills)),
    !lead.isTest && h('label', { class: 'lead-contacted' }, box, h('span', {}, 'Contact status')),
    tel && h('a', { class: 'lead-call', href: tel, 'aria-label': `Call ${name} at ${fmtPhone(lead.phone)}` }, 'Call'));
}

// Explicit status changes preserve Qualified and Not a fit until the user changes them.
async function saveContacted(slug, data, lead, box) {
  const session = getSession();
  box.disabled = true;
  state.saving += 1;
  try {
    const result = await api().update({ business: slug, key: lead.key, changes: { contactStatus: box.value }, expectedUpdatedAt: lead.crmUpdatedAt }, session.token);
    const index = data.leads.findIndex((item) => item.key === lead.key);
    if (index >= 0) data.leads[index] = result.lead;
    data.summary = result.summary;
    data.fetchedAt = result.fetchedAt;
    route();
  } catch (error) {
    if (handleSignedOut(error, slug)) return;
    box.value = lead.contactStatus || '';
    box.disabled = false;
    const card = box.closest('.lead');
    if (card) card.append(h('p', { class: 'message', role: 'alert' }, error.message));
  } finally {
    state.saving -= 1;
  }
}

function renderList(container, slug, data) {
  const shown = filteredLeads(data.leads);
  const labels = data.business.labels || {};
  if (shown.length) {
    container.replaceChildren(h('ul', { class: 'leads', 'aria-label': `${shown.length} leads` }, shown.map((lead) => leadCard(slug, lead, labels, (item, box) => saveContacted(slug, data, item, box)))));
    return;
  }
  const words = data.leads.some((lead) => !lead.isTest)
    ? 'Nothing matches this view. Try All.'
    : 'No inquiries on your records yet. New ones show up here when you refresh.';
  container.replaceChildren(h('p', { class: 'empty' }, words));
}

// ---------- Ad numbers ----------
const AD_RANGES = [['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['launch', 'All available']];
const count = (value) => value === null || value === undefined ? 'Not available' : new Intl.NumberFormat('en-US').format(value);
const moneyOr = (value, fallback) => (value === null || value === undefined ? fallback : fmtMoney(value));

// Thomas 2026-12-22 and 2026-12-24: the CRM reads in percentages; the raw count stays in the note.
// Bases stay as numbers, because every percentage is out of one: inquiries, browsers, times shown,
// people reached, link clicks, page events, spend and money.
const share = (value, total) => percent(Number(value) || 0, Number(total) || 0);
const percent = (value, total) => total > 0 && value != null ? `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value / total * 100)}%` : '0%';
// A report that did not come back stays Not available. It is never shown as 0%.
const shareOrNull = (value, total) => (value === null || value === undefined ? null : share(value, total));
// With nothing to be out of, the raw count shows instead of a false 0%.
const shareOrCount = (value, total) => (Number(total) > 0 ? share(value, total) : recordedCount(value));
const plural = (n, one, many = `${one}s`) => `${count(n ?? 0)} ${n === 1 ? one : many}`;
const pendingNote = n => (n ? ` · ${n} need an update` : ' · Recorded results');
const recordedCount = value => count(value ?? 0);
const recordedMoney = value => fmtMoney(value ?? 0);

function adCard(ad) {
  const metric = (label, value, note) => h('div', {}, h('dt', {}, label), h('dd', {}, value), note && h('small', {}, note));
  const clicks = ad.linkClicks;
  const actions = ad.websiteActions || {};
  const inquiries = ad.forms || 0;
  const outcome = (value, missing, word) => metric(word.replace(/^./, c => c.toUpperCase()), share(value, inquiries),
    inquiries ? `${recordedCount(value)} of ${count(inquiries)} recorded as ${word}${pendingNote(missing)}` : 'No inquiries with this ad ID yet');
  return h('li', { class: 'ad-card' },
    h('h3', {}, ad.name),
    ad.metricsUnavailable && h('p', { class: 'note' }, 'Meta has not returned metrics for this ad in these dates.'),
    h('dl', { class: 'ad-facts' },
      metric('Spent', moneyOr(ad.spend, 'No report')),
      metric('Link clicks', known(clicks)),
      metric('Click-through rate', ad.metricsUnavailable ? 'No report' : percent(ad.linkClicks, ad.impressions), ad.impressions ? 'Link clicks ÷ times shown' : 'No impressions recorded yet'),
      metric('Page views', ad.metricsUnavailable || ad.landingPageViews == null ? 'No report' : shareOrCount(ad.landingPageViews, clicks),
        ad.landingPageViews == null || !(Number(clicks) > 0) ? null : `${count(ad.landingPageViews)} of ${plural(clicks, 'link click')}`),
      metric('Website call taps', shareOrCount(actions.callTaps, actions.pageLoads),
        Number(actions.pageLoads) > 0 ? `${recordedCount(actions.callTaps)} per ${plural(actions.pageLoads, 'page load')} with this ad ID` : 'Recorded with this ad ID'),
      metric('Inquiries', shareOrCount(ad.forms, clicks),
        Number(clicks) > 0 ? `${recordedCount(ad.forms)} received with this ad ID per ${plural(clicks, 'link click')}` : 'Received with this ad ID'),
      outcome(ad.booked, ad.bookedNotRecorded, 'booked'),
      outcome(ad.paid, ad.paidNotRecorded, 'paid'),
      metric('Potential', recordedMoney(ad.potential), 'Recorded amounts'),
      metric('Collected', recordedMoney(ad.collected), 'Recorded amounts')));
}

// The whole story in one line: dollars in, customers, dollars back. Meta knows the first two links.
// The middle links read as percentages of the link before them, with the recorded count under each.
function moneyChain(board) {
  const { totals, forms, funnel } = board;
  const fromAds = forms.fromAds || 0;
  const ofInquiries = value => `${recordedCount(value)} of ${plural(fromAds, 'ad inquiry', 'ad inquiries')}`;
  const links = [
    ['Ad spend', fmtMoney(totals.spend), 'meta'],
    ['Link clicks', count(totals.linkClicks), 'meta', totals.impressions ? `${percent(totals.linkClicks, totals.impressions)} of times shown` : null],
    ['Tracked ad inquiries', shareOrCount(forms.fromAds, totals.linkClicks), 'records', Number(totals.linkClicks) > 0 ? `${recordedCount(forms.fromAds)} of ${plural(totals.linkClicks, 'link click')}` : null],
    ['Booked', share(funnel.booked, fromAds), 'records', ofInquiries(funnel.booked)],
    ['Paid', share(funnel.paid, fromAds), 'records', ofInquiries(funnel.paid)],
    ['Collected', recordedMoney(board.collected), 'records'],
  ];
  return h('div', { class: 'chain-wrap' },
    h('ol', { class: 'chain', 'aria-label': 'From ad dollars to money collected' },
      links.map(([label, value, from, sub]) => h('li', { class: `chain-link ${from}` },
        h('span', { class: 'chain-label' }, label), h('strong', { class: 'chain-value' }, value),
        sub && h('span', { class: 'chain-sub' }, sub)))),
    h('p', { class: 'chain-verdict' }, board.backPerDollar == null
      ? 'Inquiries are a share of link clicks; bookings and payments are a share of tracked ad inquiries. A zero means none recorded yet; update customer results to complete the picture.'
      : `${fmtMoney(board.backPerDollar)} in recorded gross collections per $1 spent. This is not profit.`));
}

const PIXEL_LABELS = { PageView: 'Pixel page events', CallIntent: 'Pixel call-intent events', Lead: 'Pixel lead events', Contact: 'Pixel contact events' };
const PIXEL_NOTES = { CallIntent: 'A tap, not a finished call' };

// The website pixel counts every visitor, not only ad clicks. Event names come from Meta, so they are text only.
function pixelBlock(pixel) {
  const title = h('h3', { class: 'board-title' }, 'From your website pixel');
  if (pixel.error) {
    return [title, h('p', { class: 'note' }, `The pixel counts could not load right now. This does not mean zero.${pixel.detail ? ` (${pixel.detail})` : ''}`)];
  }
  const names = Object.keys(pixel.events).sort((a, b) => pixel.events[b] - pixel.events[a]);
  // Page events are the base. Every other event reads as a share of them, with its count in the note.
  const pages = Number(pixel.events.PageView) || 0;
  const eventBox = (name) => {
    const value = pixel.events[name];
    if (name === 'PageView' || !pages) return statBox(PIXEL_LABELS[name] || name, count(value), PIXEL_NOTES[name] || null);
    return statBox(PIXEL_LABELS[name] || name, share(value, pages), `${count(value)} per ${plural(pages, 'page event')}${PIXEL_NOTES[name] ? `. ${PIXEL_NOTES[name]}` : ''}`);
  };
  return [
    title,
    names.length
      ? h('dl', { class: 'stats' }, names.map(eventBox))
      : h('p', { class: 'note' }, 'Meta reports no pixel events in these dates.'),
    h('p', { class: 'note' }, `Pixel ${pixel.datasetId}. It counts everyone on the website, not only people who came from an ad.${pixel.partial ? ' These are partial counts; Meta returned an incomplete range.' : ''}`),
  ];
}

function adsBoard(board) {
  const { totals, forms, funnel, costs } = board;
  const actions = board.websiteActions || {};
  const fromAds = forms.fromAds || 0;
  const loads = Number(actions.pageLoads) || 0;
  const outcome = (label, value, missing, word) => statBox(label, share(value, fromAds),
    fromAds ? `${recordedCount(value)} of ${plural(fromAds, 'tracked ad inquiry', 'tracked ad inquiries')} recorded as ${word}${pendingNote(missing)}` : 'No tracked ad inquiries yet');
  const slug = currentParts()[1];
  return [
    (board.alerts || []).length > 0 && h('ul', { class: 'alerts', 'aria-label': 'Alerts' }, board.alerts.map(alert => h('li', { class: 'message' }, alert.text))),
    moneyChain(board),
    h('h3', { class: 'board-title' }, 'Clicks & engagement'),
    h('dl', { class: 'stats' },
      statBox('Ad spend', fmtMoney(totals.spend)),
      statBox('Times shown', count(totals.impressions)),
      statBox('People reached', count(totals.reach)),
      statBox('Link clicks', count(totals.linkClicks), totals.linkClicks ? `${fmtMoney(costs.perLinkClick || 0)} per click` : 'No link clicks in these dates'),
      statBox('Click-through rate', percent(totals.linkClicks, totals.impressions), totals.impressions ? 'Link clicks ÷ times shown' : 'No impressions in these dates'),
      statBox('Landing page views', shareOrNull(totals.landingPageViews, totals.linkClicks), totals.linkClicks ? `${count(totals.landingPageViews)} of ${plural(totals.linkClicks, 'link click')}` : 'No link clicks in these dates'),
      statBox('Website call taps from ads', shareOrCount(actions.callTaps, loads), `${loads ? `${recordedCount(actions.callTaps)} per ${plural(loads, 'page load')} from an ad. ` : ''}Recorded from visits with an ad ID; not completed calls`),
      statBox('Form attempts from ads', shareOrCount(actions.formAttempts, loads), `${loads ? `${recordedCount(actions.formAttempts)} per ${plural(loads, 'page load')} from an ad. ` : ''}Recorded browser submits; received inquiries appear below`)),
    h('p', { class: 'note' }, `Website call taps and form attempts use the explicit ad ID for up to 30 minutes in the same tab. Their percentages are out of page loads that carried an ad ID, counted the same way. ${actions.since ? `Collection started ${fmtDay(actions.since)}${actions.partial ? '; older days in this range are not covered' : ''}.` : 'Collection starts with the next tracked website visit; older actions cannot be recovered.'} These use America/Denver dates and are separate from Meta attribution.`),
    ...(board.pixel ? pixelBlock(board.pixel) : []),
    h('h3', { class: 'board-title' }, 'Recorded customer results'),
    h('dl', { class: 'stats' },
      statBox('Inquiries in these dates', count(forms.total), `${count(forms.fromAds)} tracked ad · ${count(forms.reportedAds || 0)} reported ad · ${count(forms.social || 0)} social · ${count(forms.otherSource || 0)} other · ${count(forms.unknown || 0)} without source`),
      statBox('Cost per ad inquiry', recordedMoney(costs.perForm), forms.fromAds ? 'Spend ÷ received ad inquiries' : 'No tracked ad inquiries yet'),
      outcome('Booked from ads', funnel.booked, funnel.bookedNotRecorded, 'booked'),
      outcome('Paid from ads', funnel.paid, funnel.paidNotRecorded ?? funnel.notRecorded, 'paid'),
      statBox('Cost per paying customer', recordedMoney(costs.perPaidCustomer), costs.perPaidCustomer == null ? 'Not calculated until payment results are complete' : 'Spend ÷ recorded paying customers'),
      statBox('Potential money from ads', recordedMoney(board.potential), 'Recorded open-customer amounts'),
      statBox('Collected from ads', recordedMoney(board.collected), `${board.collectionCoverage?.recorded || 0} customer amounts entered`)),
    h('a', { class: 'btn', href: sectionHref(slug, 'customers'), onClick: () => { state.filter.view = 'all'; } }, 'Update bookings & payments'),
    h('p', { class: 'note' }, 'Open a customer, choose their booking and payment status, enter actual amounts, then Save. Clicks are automatic; customer outcomes need this update. Empty fields stay empty until saved.'),
    board.formsWithoutAdId > 0 && h('p', { class: 'note' }, `${board.formsWithoutAdId} came from an ad but do not say which one, so they are not in the ad by ad list.`),
    board.ads.length > 0 && h('h3', { class: 'board-title' }, 'Ad by ad'),
    board.ads.length > 0 && h('ul', { class: 'ad-list' }, board.ads.map(adCard)),
    !board.ads.length && h('p', { class: 'note' }, 'No ads returned for these dates. Choose All available to see earlier activity.'),
    (board.websiteActionAds || []).length > 0 && h('details', {}, h('summary', {}, 'Website actions without a matching Meta ad'),
      h('ul', {}, board.websiteActionAds.map(ad => h('li', {}, `Ad ${ad.adId}: ${recordedCount(ad.callTaps)} call taps, ${recordedCount(ad.formAttempts)} form attempts. No matching Meta report in these dates.`)))),
    h('p', { class: 'note' }, 'Spend and clicks come from Meta. Customer outcomes use inquiries received in these dates, even if payment came later. Collections are recorded amounts, not profit or cash received during the selected dates. Recorded percentages may increase as results are updated.'),
  ];
}

function adsPanel(slug, token, onNames) {
  const body = h('div', { 'aria-live': 'polite' });
  const panel = h('section', { class: 'ads-panel', 'aria-labelledby': 'ads-title' }, h('h2', { id: 'ads-title' }, 'Your ads'));
  const chips = h('div', { class: 'filters', role: 'group', 'aria-label': 'Which dates to show' });
  // fresh: a person asked (tapped a range), so Meta is asked again. Otherwise a board under half a live tick old is reused.
  const load = async (fresh) => {
    chips.replaceChildren(...AD_RANGES.map(([id, label]) => h('button', {
      class: 'chip',
      type: 'button',
      'aria-pressed': String(state.adsRange === id),
      onClick: () => {
        state.adsRange = id;
        state.siteRange = id === 'launch' ? 'all' : id;
        load(true);
      },
    }, label)));
    const asked = state.adsRange;
    const key = `${slug}:${asked}`;
    const paint = (board) => {
      if (!board.connected) {
        panel.replaceChildren(panel.firstChild, h('p', { class: 'note' }, 'Ad numbers are not connected yet. This does not mean your ads have no results.'));
        return;
      }
      for (const ad of board.ads) state.adNames[ad.adId] = ad.name;
      onNames();
      body.replaceChildren(h('p', { class: 'date-context' }, dateContext(board.range)), ...adsBoard(board).filter(Boolean));
    };
    // A live redraw paints the board it just fetched instead of flashing a loading line.
    const cached = state.adsCache[key];
    if (cached) paint(cached.board);
    else body.replaceChildren(h('p', { class: 'note' }, 'Loading your ad numbers...'));
    if (!fresh && cached && Date.now() - cached.at < LIVE_EVERY_MS / 2) return;
    try {
      const board = await api().ads(slug, asked, token);
      if (asked !== state.adsRange) return;
      state.adsCache[key] = { board, at: Date.now() };
      paint(board);
    } catch (error) {
      if (asked !== state.adsRange) return;
      body.replaceChildren(h('p', { class: 'message', role: 'alert' }, error.message));
    }
  };
  panel.append(chips, body);
  load(false);
  return panel;
}

// ---------- Website numbers ----------
const SITE_RANGES = [['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['all', 'All available']];

function syncMark() {
  return h('span', { class: 'sync-mark', role: 'status', 'aria-label': 'Syncing' });
}

function waitingSite() {
  return [
    h('p', { class: 'note sync-line' }, syncMark(), ' Syncing with your website.'),
    h('dl', { class: 'stats' },
      statBox('Unique browsers', syncMark(), 'One browser ID; not necessarily one person'),
      statBox('Left an unfinished form', syncMark(), 'Entered a field, then left without submitting'),
      statBox('Form submit attempts', syncMark(), 'Check Customers for received inquiries'),
      statBox('Call taps', syncMark(), 'A tap. This does not show whether the owner answered.')),
    h('h3', { class: 'board-title' }, 'Where people clicked'),
    h('p', { class: 'note sync-line' }, syncMark(), ' Syncing'),
    h('h3', { class: 'board-title' }, 'Form attempt details'),
    h('p', { class: 'note sync-line' }, syncMark(), ' Syncing'),
  ];
}

function siteKey(slug, range) {
  return `${slug}:${range}`;
}

function clearAds(slug) {
  for (const key of Object.keys(state.adsCache)) {
    if (key.startsWith(`${slug}:`)) delete state.adsCache[key];
  }
}

function clearSite(slug) {
  for (const key of Object.keys(state.siteCache)) {
    if (key.startsWith(`${slug}:`)) delete state.siteCache[key];
  }
}

function requestSite(slug, token, range, fresh) {
  const key = siteKey(slug, range || state.siteRange);
  if (fresh) delete state.siteCache[key];
  const hit = state.siteCache[key];
  if (hit?.board) return Promise.resolve(hit.board);
  if (hit?.promise) return hit.promise;
  const promise = api().site(slug, range || state.siteRange, token).then((board) => {
    state.siteCache[key] = { board };
    return board;
  }).catch((error) => {
    if (state.siteCache[key]?.promise === promise) delete state.siteCache[key];
    throw error;
  });
  state.siteCache[key] = { promise };
  return promise;
}

function dialHref(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  return digits ? `tel:${digits}` : '';
}

// ---------- Where people clicked ----------
const TAP_KIND = { click: 'Tap', call: 'Call', email: 'Email', text: 'Text', outbound: 'Outside link' };
const pageName = (path) => (path === '/' ? 'Home' : path);

function trackerNote(tracker) {
  if (tracker?.version === 2) {
    return h('p', { class: 'note' }, `Every button and link counted since ${tracker.since ? fmtDay(tracker.since) : 'the new counter started'}. Before that, only menu links, section links, tabs and Call taps were counted.`);
  }
  return h('p', { class: 'note' }, 'This site still runs the first counter: menu links, section links, tabs and Call taps. Every other button is counted once it gets the new counter.');
}

function readablePlace(value) {
  if (!value || value === '/') return value === '/' ? 'Home' : 'Not recorded';
  const text = String(value).replace(/^\//, '').replace(/\.html$/, '').replace(/[-_]/g, ' ').replace(/\//g, ' / ');
  return text.replace(/\bfaq\b/gi, 'Frequently asked questions').replace(/^./, c => c.toUpperCase());
}
// All taps in the range, the base for each row's share. Older Workers sent no total, so the rows are summed.
const tapTotal = (board) => Number(board.tapHits) || (Array.isArray(board.taps) ? board.taps.reduce((sum, tap) => sum + (Number(tap.hits) || 0), 0) : 0);

function tapRow(tap, total) {
  const legacy = tap.legacy !== false;
  const location = legacy ? (tap.opens ? 'Origin not recorded' : `${pageName(tap.page)} · Section not recorded`) : `${pageName(tap.page)} · ${readablePlace(tap.spot)}`;
  const destination = tap.destination || (tap.opens ? tap.page : 'Not recorded');
  const part = share(tap.hits, total);
  return h('li', { class: `tap-row kind-${tap.kind}` },
    h('span', { class: 'tap-name' }, tap.label || 'Unnamed control'),
    h('span', { class: 'tap-where' }, `${TAP_KIND[tap.kind] || 'Tap'} · Page / section: ${location}`),
    h('span', { class: 'tap-destination' }, `Opens: ${destination}`),
    h('span', { class: 'tap-count', 'aria-label': `${part} of all taps, ${plural(tap.hits, 'tap')}` },
      h('strong', { class: 'tap-share' }, part),
      h('small', { class: 'tap-hits' }, plural(tap.hits, 'tap'))));
}

function tapName(tap) {
  if (!tap) return '';
  return tap.kind === 'outbound' ? `${tap.spot || 'Link'} (${tap.label})` : (tap.label || 'Link');
}

function biggestLines(board) {
  const taps = Array.isArray(board.taps) ? [...board.taps].sort((a,b) => b.hits - a.hits) : [];
  if (!taps.length) return null;
  const top = taps[0];
  const aside = taps.find((tap) => tap.kind !== 'call' && !/submit/i.test(tap.label || '') && !/call now/i.test(tap.label || ''));
  const total = tapTotal(board);
  const part = (tap) => `${share(tap.hits, total)} of all taps (${plural(tap.hits, 'tap')})`;
  return h('div', { class: 'biggest' },
    h('p', {}, `Biggest tap: ${tapName(top)} · ${part(top)}`),
    aside && aside !== top && h('p', {}, `Most tapped besides Call Now and Submit: ${tapName(aside)} · ${part(aside)}`));
}

function tapList(board) {
  const taps = Array.isArray(board.taps) ? [...board.taps].sort((a,b) => b.hits - a.hits) : [];
  if (!taps.length) return h('p', { class: 'note' }, 'No taps in this range.');
  const total = tapTotal(board);
  const top = taps.slice(0, 10);
  return h('div', { class: 'taps' },
    h('ol', { class: 'tap-list', 'aria-label': 'Most tapped' }, top.map((tap) => tapRow(tap, total))),
    taps.length > top.length && h('details', { class: 'taps-all' },
      h('summary', {}, `Show more click locations (${count(board.tapsTotal || taps.length)})`),
      h('ol', { class: 'tap-list' }, taps.map((tap) => tapRow(tap, total))),
      (board.tapsTotal || 0) > taps.length && h('p', { class: 'note' }, `Showing the ${count(taps.length)} most tapped.`)));
}

function dateContext(range) {
  if (!range) return 'Dates unavailable. Select a range to retry.';
  const start = range.since || range.start;
  const end = range.until || range.end;
  return `${start ? fmtDay(start) : 'First available record'} – ${end ? fmtDay(end) : 'today'} · ${range.timezone || range.timeZone || 'America/Denver'}`;
}

function siteBoard(board) {
  const rangeNote = board.range?.key === 'all'
    ? 'Entire time starts the day counting began on this site. Earlier visits are not here.'
    : '';
  const contacts = Array.isArray(board.contacts) ? board.contacts : [];
  const full = board.tracker?.version >= 2 && !board.partialCoverage;
  return [
    rangeNote && h('p', { class: 'note' }, rangeNote),
    h('dl', { class: 'stats' },
      statBox('Unique browsers', count(board.people), 'One browser ID. A person may use several devices.'),
      statBox('Left an unfinished form', share(board.formStarts, board.people), `${count(board.formStarts || 0)} of ${count(board.people || 0)} browsers. Entered a field, then left without submitting.`),
      statBox('Form submit attempts', share(board.forms, board.people), `${count(board.forms || 0)} of ${count(board.people || 0)} browsers. Check Customers for received inquiries.`),
      statBox('Call taps', share(board.calls, board.people), `${plural(board.calls || 0, 'tap')} per ${plural(board.people || 0, 'browser')}. A tap does not show whether the owner answered.`)),
    biggestLines(board),
    // Earlier tracking gaps are unavailable; they are not recorded zero events.
    h('dl', { class: 'stats taps-more' },
      statBox('Email taps', full ? share(board.emails, board.people) : null, `${full ? `${plural(board.emails || 0, 'tap')} per ${plural(board.people || 0, 'browser')}. ` : ''}Opens their email app`),
      statBox('Text taps', full ? share(board.texts, board.people) : null, `${full ? `${plural(board.texts || 0, 'tap')} per ${plural(board.people || 0, 'browser')}. ` : ''}Opens their messages`),
      statBox('Outside links', full ? share(board.outbound, board.people) : null, `${full ? `${plural(board.outbound || 0, 'tap')} per ${plural(board.people || 0, 'browser')}. ` : ''}Left for another site`)),
    h('h3', { class: 'board-title' }, 'Where people clicked'),
    trackerNote(board.tracker),
    h('p', { class: 'note' }, `Each row names the control, its page and section, and what it opens, with its share of all taps in these dates. Repeated taps count again.${board.locationSince ? ` Detailed locations available since ${fmtDay(board.locationSince)}.` : ' Detailed locations begin with the next tracker update.'} Older origin details cannot be recovered.${board.partialCoverage ? ' This range includes dates before full tracking; extended totals are unavailable for those dates.' : ''}`),
    tapList(board),
    board.depth && h('h3', { class: 'board-title' }, 'Scroll depth'),
    board.depth && h('dl', { class: 'stats depth' },
      statBox('Saw a quarter', share(board.depth['25%'], board.visits), `${count(board.depth['25%'] || 0)} of ${count(board.visits || 0)} page loads`),
      statBox('Saw half', share(board.depth['50%'], board.visits), `${count(board.depth['50%'] || 0)} of ${count(board.visits || 0)} page loads`),
      statBox('Saw three quarters', share(board.depth['75%'], board.visits), `${count(board.depth['75%'] || 0)} of ${count(board.visits || 0)} page loads`),
      statBox('Reached the bottom', share(board.depth['100%'], board.visits), `${count(board.depth['100%'] || 0)} of ${count(board.visits || 0)} page loads`)),
    board.depth && h('p', { class: 'note' }, 'Page loads where the viewport reached this point. Short pages may reach the bottom immediately; this does not measure reading.'),
    h('h3', { class: 'board-title' }, 'Form attempt details'),
    contacts.length === 0
      ? h('p', { class: 'note' }, 'No contact details were captured from form attempts in this range.')
      : h('ul', { class: 'ad-list' }, contacts.map((person) => h('li', { class: 'ad-card site-contact' },
        h('h3', {}, person.name || 'Name not given'),
        person.phone
          ? h('p', {}, h('a', { href: dialHref(person.phone) }, person.phone))
          : h('p', { class: 'note' }, 'No phone'),
        person.email
          ? h('p', {}, h('a', { href: `mailto:${person.email}` }, person.email))
          : h('p', { class: 'note' }, 'No email')))),
  ];
}

function sitePanel(slug, token) {
  const body = h('div', { 'aria-live': 'polite' });
  const panel = h('section', { class: 'site-panel', 'aria-labelledby': 'site-title' }, h('h2', { id: 'site-title' }, 'Your website'));
  const chips = h('div', { class: 'filters', role: 'group', 'aria-label': 'Which website dates to show' });
  const paint = (board) => {
    const when = Date.parse(board?.fetchedAt || '') || Date.now();
    const waiting = !board || !board.collecting || !board.seen;
    const stamp = h('p', { class: 'fetched' }, `${waiting ? 'Checked' : 'Counted'} ${fmtWhen(when)}`);
    body.replaceChildren(h('p', { class: 'date-context' }, dateContext(board?.range)), stamp, ...(waiting ? waitingSite() : siteBoard(board)).filter(Boolean));
  };
  const load = async (fresh) => {
    if (typeof api().site !== 'function') {
      paint(null);
      return;
    }
    chips.replaceChildren(...SITE_RANGES.map(([id, label]) => h('button', {
      class: 'chip',
      type: 'button',
      'aria-pressed': String(state.siteRange === id),
      onClick: () => {
        state.siteRange = id;
        state.adsRange = id === 'all' ? 'launch' : id;
        load(true);
      },
    }, label)));
    const asked = state.siteRange;
    const ready = !fresh && state.siteCache[siteKey(slug, asked)]?.board;
    if (ready) paint(ready);
    else body.replaceChildren(...waitingSite());
    try {
      const board = await requestSite(slug, token, asked, fresh);
      if (asked !== state.siteRange) return;
      paint(board);
    } catch (error) {
      if (asked !== state.siteRange) return;
      body.replaceChildren(...waitingSite(), h('p', { class: 'message', role: 'alert' }, error.message));
    }
  };
  panel.append(chips, body);
  load(false);
  return panel;
}

// One line per date range on each owner card. Browsers are the base; the rest are shares of them.
function websiteLine(site, label = 'Last 7 days') {
  if (!site) return '';
  if (!site.collecting || !site.seen) return label === 'Last 7 days' ? 'Syncing with the website.' : '';
  if (!site.people) return `${label}: no visits counted.`;
  const of = value => share(value, site.people);
  return `${label}: ${plural(site.people, 'browser')}, ${of(site.formStarts)} unfinished forms, ${of(site.forms)} submit attempts, ${of(site.calls)} call taps.`;
}

const siteLabel = (url) => String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

function websiteCard(brand) {
  if (!brand) return null;
  const slug = currentParts()[1];
  return h('section', { class: 'panel website-card', 'aria-labelledby': 'site-card-title' },
    brand.hero ? h('img', { class: 'hero-shot', src: brand.hero, alt: '', loading: 'lazy' }) : null,
    h('h2', { id: 'site-card-title' }, siteLabel(brand.website) || 'Your website link'),
    brand.slogan ? h('p', {}, brand.slogan) : null,
    h('div', { class: 'save-row' },
      brand.website ? h('a', { class: 'btn btn-gold', href: brand.website, target: '_blank', rel: 'noopener' }, `Open ${siteLabel(brand.website)}`) : null,
      h('a', { class: 'btn', href: sectionHref(slug, 'messages') }, 'Messages & requests'),
      h('a', { class: 'btn', href: sectionHref(slug, 'ads') }, 'View ad results')));
}

// Mirrors the Worker's limits so a big video is refused before a long upload, not after it.
const IMAGE_MAX = 25 * 1024 * 1024;
const VIDEO_MAX = 95 * 1024 * 1024;
const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime', 'video/webm'];
function fileProblem(list) {
  const files = [...(list || [])];
  if (files.length > 5) return 'Send up to 5 files at a time.';
  let total = 0;
  for (const file of files) {
    const type = String(file.type || '').toLowerCase();
    total += file.size || 0;
    if (!FILE_TYPES.includes(type)) return `${file.name} is not a photo or video this can take (JPEG, PNG, WEBP, GIF, HEIC, MP4, MOV, WEBM).`;
    if (type.startsWith('video/') && file.size > VIDEO_MAX) return `${file.name} is over 95 MB. Put a link to it in the message instead.`;
    if (type.startsWith('image/') && file.size > IMAGE_MAX) return `${file.name} is over 25 MB.`;
  }
  if (total > VIDEO_MAX) return 'Those files are over 95 MB together. Send fewer at once, or put a link in the message.';
  return '';
}

// The client reads their request's status from their side; the team reads it as a work queue.
const STATUS_WORDS = { new: 'New', seen: 'Seen', in_progress: 'In progress', waiting: 'Waiting for your reply', done: 'Done' };
const TEAM_STATUS = { ...STATUS_WORDS, waiting: 'Waiting for client' };
const dateOnly = (iso) => {
  const ms = Date.parse(iso || '');
  return Number.isFinite(ms) ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
};

function myRequests(list) {
  if (!list?.requests?.length) return h('p', { class: 'note' }, 'Your conversations will appear here.');
  return h('div', { class: 'my-requests' }, h('h3', {}, 'Your conversations'),
    h('ul', { class: 'request-list' }, list.requests.map(threadCard)));
}

// The Messages tab says "· unread" while anything is unread. Set where it stands, so nothing redraws for it.
function markMessagesTab(list, ownerHome) {
  const navLink = document.querySelector('.section-nav a[href$="?section=messages"]');
  if (navLink && list?.requests) navLink.textContent = (ownerHome ? 'Messages' : 'Messages & requests') + (list.requests.some(row => row.unread) ? ' · unread' : '');
}

function threadCard(item) {
  const team = getSession()?.isTeam;
  const note = h('p', { class: item.replySaved ? 'message good' : 'message', role: 'status' }, item.replySaved ? 'Reply saved in this conversation.' : '');
  const draft = state.replyDrafts[item.id] || { body: '', clientId: '' };
  const input = h('textarea', { rows: 3, maxlength: 4000, 'aria-label': 'Your reply', value: draft.body,
    onInput: event => { state.replyDrafts[item.id] = { body: event.target.value, clientId: '' }; } });
  const timeline = h('ol', { class: 'thread-timeline', 'aria-label': 'Conversation' },
    h('li', {}, h('p', { class: 'note' }, `Original request · ${fmtWhen(Date.parse(item.createdAt))}`), h('p', { class: 'request-body' }, item.body)),
    (item.messages || []).map(message => h('li', { class: message.role === 'team' ? 'from-team' : 'from-client' },
      h('p', { class: 'note' }, `${message.role === 'team' ? 'Forever Gold' : 'Client'} · ${fmtWhen(Date.parse(message.createdAt))}`),
      h('p', { class: 'request-body' }, message.body))));
  const send = h('button', { type: 'submit', class: 'btn btn-gold' }, 'Send reply');
  const form = h('form', { onSubmit: async event => {
    event.preventDefault();
    if (!input.value.trim()) { note.textContent = 'Write a reply first.'; input.focus(); return; }
    const pending = state.replyDrafts[item.id] || { body: input.value, clientId: '' };
    if (!pending.clientId) pending.clientId = globalThis.crypto?.randomUUID?.() || `reply_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    state.replyDrafts[item.id] = pending;
    send.disabled = true; state.saving += 1;
    try {
      const result = await api().requestReply({ id: item.id, body: pending.body, clientId: pending.clientId }, getSession().token);
      delete state.replyDrafts[item.id];
      const updated = result.requests.find(row => row.id === item.id);
      if (updated) shell.replaceWith(threadCard({ ...updated, replySaved: true }));
    } catch (error) { note.textContent = error.message; send.disabled = false; }
    finally { state.saving -= 1; }
  } }, h('label', {}, 'Reply in this conversation', input), send,
    h('p', { class: 'note' }, 'Replies are saved here in the CRM. They do not send an email or use another monthly change.'), note);
  const status = h('select', { 'aria-label': 'Request status', onChange: async event => {
    const control = event.currentTarget; control.disabled = true; state.saving += 1;
    try { await api().requestStatus({ id: item.id, status: control.value }, getSession().token); item.status = control.value; statusText.textContent = TEAM_STATUS[item.status]; }
    catch (error) { note.textContent = error.message; control.value = item.status; }
    finally { control.disabled = false; state.saving -= 1; }
  } }, Object.entries(TEAM_STATUS).map(([value,label]) => h('option', { value, selected: item.status === value }, label)));
  const statusText = h('span', { class: 'pill' }, (team ? TEAM_STATUS : STATUS_WORDS)[item.status] || item.status);
  const unread = h('span', { class: 'pill unread', hidden: !item.unread }, `${item.unread || 0} unread`);
  const details = h('details', { open: Boolean(state.openThreads[item.id]), onToggle: async event => {
    const opened = event.currentTarget.open;
    state.openThreads[item.id] = opened;
    const concealed = event.currentTarget.parentElement?.closest('details:not([open])');
    if (opened && !concealed && item.unread && api().requestRead) {
      try { await api().requestRead({ id: item.id, through: item.latestMessageId || 0 }, getSession().token); item.unread = 0; unread.hidden = true;
        const ownerHome = currentParts()[0] === 'team';
        const list = ownerHome ? state.inbox : state.requestCache[item.business];
        const saved = list?.requests?.find(row => row.id === item.id);
        if (saved) saved.unread = 0;
        markMessagesTab(list, ownerHome); }
      catch (error) { note.textContent = 'Read status did not save. Your conversation is still here.'; }
    }
  } }, h('summary', {}, 'Open conversation', unread), timeline,
    ...(item.files || []).map(file => h('button', { class: 'text-btn', type: 'button', onClick: () => downloadFile(file, note) }, `Download ${file.name}`)),
    team && h('label', {}, 'Progress', status), api().requestReply && form);
  const shell = h('li', { class: 'request-card' },
    h('h3', {}, team ? (item.businessName || item.business) : (item.kind === 'ads' ? 'Ad request' : 'Website change')),
    h('p', { class: 'note' }, `${item.kind === 'ads' ? 'Ad request' : 'Website change'} · Updated ${fmtWhen(Date.parse(item.updatedAt || item.createdAt))}`),
    statusText,
    team && h('p', { class: 'note' }, item.emailStatus === 'sent' ? 'Initial email notification sent.' : item.emailStatus === 'not_needed' ? 'No email notification requested.' : 'Saved in CRM. Initial email notification was not sent.'),
    details);
  return shell;
}

function fileInput() {
  return h('input', { class: 'file-input', type: 'file', name: 'file', accept: 'image/*,video/mp4,video/quicktime,video/webm', multiple: true });
}

// When file storage is off, the picker goes away and the page says how to share files instead.
function uploadsOff(fileLabel) {
  if (!fileLabel || fileLabel.dataset.off) return;
  fileLabel.dataset.off = '1';
  fileLabel.hidden = true;
  fileLabel.after(h('p', { class: 'note' }, 'Photo and video uploads are coming soon. For now, paste a link to them in your message.'));
}

function changePanel(slug, token, brand) {
  if (typeof api().requests !== 'function' || typeof api().sendRequest !== 'function') return null;
  const message = h('p', { class: 'message', role: 'status' });
  const counter = h('p', { class: 'note', id: 'change-left' }, 'Checking how many changes are left...');
  const text = h('textarea', { id: 'change-body', name: 'body', rows: 4, maxlength: 4000, value: state.requestDrafts[slug] || '', onInput: event => { state.requestDrafts[slug] = event.target.value; } });
  const files = fileInput();
  const submit = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Send this change');
  const history = h('div', {});
  const fileLabel = h('label', { for: 'change-files' }, 'Photos or videos (optional)', files);
  const showCount = (result) => {
    if (result && result.uploads === false) uploadsOff(fileLabel);
    counter.textContent = result?.message || '';
    const full = result && result.left === 0;
    submit.disabled = Boolean(full);
    text.disabled = Boolean(full);
    files.disabled = Boolean(full);
    state.requestCache[slug] = result;
    history.replaceChildren(...[myRequests(result)].filter(Boolean));
  };
  const form = h('form', {
    class: 'request-form',
    onSubmit: async (event) => {
      event.preventDefault();
      message.className = 'message';
      message.textContent = '';
      if (!text.value.trim()) {
        message.textContent = 'Write what you want changed.';
        text.focus();
        return;
      }
      const problem = fileProblem(files.files);
      if (problem) {
        message.textContent = problem;
        return;
      }
      const body = new FormData();
      body.set('kind', 'change');
      body.set('body', text.value.trim());
      body.set('business', slug);
      for (const file of files.files || []) body.append('file', file);
      if (submit.disabled) return;
      submit.disabled = true; state.saving += 1;
      submit.textContent = files.files?.length ? 'Uploading...' : 'Sending...';
      try {
        const result = await api().sendRequest(token, body);
        text.value = '';
        delete state.requestDrafts[slug];
        files.value = '';
        message.className = 'message good';
        message.textContent = result.requests?.find(item => item.id === result.id)?.emailStatus === 'sent' ? 'Saved in the CRM. Email notification sent.' : 'Saved in the CRM. Email notification was not confirmed; replies and progress will appear here.';
        submit.disabled = false;
        showCount(result);
      } catch (error) {
        message.className = 'message';
        message.textContent = error.message;
        submit.disabled = false;
      }
      state.saving -= 1;
      submit.textContent = 'Send this change';
    },
  },
  brand?.website ? h('p', {}, 'Your site: ', h('a', { href: brand.website, target: '_blank', rel: 'noopener' }, siteLabel(brand.website))) : null,
  h('label', { for: 'change-body' }, 'Anything you want changed', text),
  fileLabel,
  counter,
  submit,
  message);
  files.id = 'change-files';
  api().requests(token, slug).then(showCount).catch(() => {
    counter.textContent = 'Could not load your request history. Refresh to try again.';
  });
  return h('section', { class: 'panel change-panel', 'aria-labelledby': 'change-title' },
    h('h2', { id: 'change-title', tabindex: '-1' }, 'Messages & requests'),
    h('p', { class: 'note' }, 'Start a website change below, or reply to an existing conversation. Three new changes per month.'),
    history,
    h('details', { class: 'new-request', open: Boolean(state.requestDrafts[slug]) }, h('summary', {}, state.requestDrafts[slug] ? 'Continue your draft request' : 'Start a new website change'), form));
}

function adsAsk(slug, token, brand) {
  if (typeof api().sendRequest !== 'function') return null;
  const message = h('p', { class: 'message', role: 'status' });
  const about = h('textarea', { id: 'ads-about', name: 'about', rows: 4, maxlength: 4000 }, brand?.slogan || '');
  const budget = h('input', { id: 'ads-budget', type: 'text', maxlength: 80, autocomplete: 'off' });
  const phone = h('input', { id: 'ads-phone', type: 'tel', maxlength: 20, autocomplete: 'tel' });
  const files = fileInput();
  const box = h('div', { hidden: true });
  const current = h('p', { class: 'note' });
  const adsFileLabel = h('label', { for: 'ads-files' }, 'Photos or videos of your work (optional)', files);
  const sendBtn = h('button', { class: 'btn btn-gold', type: 'button', onClick: () => send('yes') }, 'Send this');
  const showAnswer = (list) => {
    if (list && list.uploads === false) uploadsOff(adsFileLabel);
    const open = (list?.requests || []).find((item) => item.kind === 'ads' && item.status !== 'done');
    if (!open) return;
    current.textContent = open.answer === 'no'
      ? `You said not now on ${dateOnly(open.createdAt)}. You can change that any time.`
      : `You asked for ads on ${dateOnly(open.createdAt)}. ${STATUS_WORDS[open.status] || ''}.`;
  };
  if (typeof api().requests === 'function') api().requests(token, slug).then(showAnswer).catch(() => null);
  const send = async (answer) => {
    message.className = 'message';
    message.textContent = '';
    const text = answer === 'no'
      ? 'Not now'
      : [about.value.trim(), budget.value.trim() && `Budget in their words: ${budget.value.trim()}`, phone.value.trim() && `Phone: ${phone.value.trim()}`].filter(Boolean).join('\n');
    if (answer === 'yes' && !about.value.trim()) {
      message.textContent = 'Write what the ads should be about.';
      about.focus();
      return;
    }
    const problem = answer === 'yes' ? fileProblem(files.files) : '';
    if (problem) {
      message.textContent = problem;
      return;
    }
    if (sendBtn.disabled) return;
    sendBtn.disabled = true; state.saving += 1;
    const body = new FormData();
    body.set('kind', 'ads');
    body.set('answer', answer);
    body.set('body', text);
    body.set('business', slug);
    if (answer === 'yes') for (const file of files.files || []) body.append('file', file);
    try {
      const result = await api().sendRequest(token, body);
      message.className = 'message good';
      message.textContent = answer === 'yes' ? 'Sent. No ad runs and nothing is spent until you and Forever Gold agree on it.' : 'Saved. You can change this later.';
      if (answer === 'yes') {
        box.hidden = true;
        files.value = '';
      }
      showAnswer(result);
    } catch (error) {
      message.className = 'message';
      message.textContent = error.message;
    }
    sendBtn.disabled = false; state.saving -= 1;
  };
  box.append(
    h('label', { for: 'ads-about' }, 'What should the ads be about?', about),
    h('label', { for: 'ads-budget' }, 'What monthly budget do you have in mind?', budget),
    h('label', { for: 'ads-phone' }, 'Best phone to reach you', phone),
    adsFileLabel,
    sendBtn,
  );
  files.id = 'ads-files';
  return h('section', { class: 'panel ads-ask', 'aria-labelledby': 'ads-ask-title' },
    h('h2', { id: 'ads-ask-title', tabindex: '-1' }, 'Would you like to run ads?'),
    current,
    h('div', { class: 'save-row' },
      h('button', { class: 'btn btn-gold', type: 'button', onClick: () => { box.hidden = false; } }, 'Yes, I want ads'),
      h('button', { class: 'btn', type: 'button', onClick: () => send('no') }, 'Not now')),
    box,
    message);
}

const BUSINESS_SECTIONS = [['overview', 'Overview'], ['customers', 'Customers'], ['website', 'Website'], ['ads', 'Ads'], ['messages', 'Messages & requests'], ['settings', 'Settings']];
function sectionHref(slug, section) { return `#/b/${encodeURIComponent(slug)}?section=${section}`; }
function selectedSection() { return new URLSearchParams((location.hash || '').split('?')[1] || '').get('section') || 'overview'; }
function sectionNav(slug, sections = BUSINESS_SECTIONS) {
  return h('nav', { class: 'section-nav', 'aria-label': slug ? 'Business sections' : 'Owner sections' }, sections.map(([key, label]) =>
    h('a', { href: slug ? sectionHref(slug, key) : `#/team?section=${key}`, 'aria-current': selectedSection() === key ? 'page' : null }, label + (slug && key === 'messages' && state.requestCache[slug]?.requests?.some(item => item.unread) ? ' · unread' : ''))));
}
function settingsPanel() {
  return h('section', { class: 'panel' }, h('h2', {}, 'Account & support'),
    h('p', {}, 'Need help with the CRM? Contact Forever Gold.'),
    h('div', { class: 'save-row' }, h('a', { class: 'btn btn-gold', href: 'tel:+14066986693' }, `Call support ${HELP_PHONE}`), h('a', { class: 'btn', href: '#/password' }, 'Change password'), h('button', { class: 'btn', type: 'button', onClick: signOut }, 'Sign out')));
}
function businessContent(slug, data, customers, refreshList) {
  const session = getSession();
  const section = selectedSection();
  if (section === 'settings') return settingsPanel();
  if (section === 'website') return sitePanel(slug, session.token);
  if (section === 'ads') return h('div', { class: 'section-stack' }, adsPanel(slug, session.token, refreshList || (() => {})), adsAsk(slug, session.token, state.brand));
  if (section === 'messages') return changePanel(slug, session.token, state.brand);
  if (section === 'customers') return customers || h('p', { class: 'empty' }, 'Customer records are not connected yet. Existing website activity and conversations are available in their sections.');
  return h('div', { class: 'section-stack' },
    adsPanel(slug, session.token, refreshList || (() => {})),
    data.connected && callNext(slug, data),
    h('section', { class: 'panel overview-summary' }, h('h2', {}, 'Customer results'),
      h('p', { class: 'note' }, 'Customer totals cover all recorded inquiries. Website and Ads share your selected analytics dates.'),
      data.connected ? statsBlock(data.summary || summarize(data.leads)) : h('p', {}, 'Customer records are not connected yet. This does not mean zero customers.'),
      h('div', { class: 'quick-links' }, [['customers','Manage customers','Follow up, book work, and record payments.'],['website','Understand website clicks','See which pages and buttons visitors use.'],['ads','Review ad results','Follow spend through to recorded outcomes.'],['messages','Talk with Forever Gold','Send a request, reply, and check progress.']].map(([key,title,copy]) => h('a', { class: 'quick-link', href: sectionHref(slug,key) }, h('strong', {}, title), h('span', {}, copy))))),
    state.brand && websiteCard(state.brand));
}

function businessHeader(slug, data) {
  const session = getSession();
  return h('div', { class: 'business-head' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, data.business.name),
      data.fetchedAt && h('p', { class: 'fetched' }, `Updated ${fmtWhen(Date.parse(data.fetchedAt))}`), livePill(data.fetchedAt)),
      h('div', { class: 'page-tools' },
        data.connected && h('a', { class: 'btn btn-gold', href: `#/b/${encodeURIComponent(slug)}/add` }, 'Add a customer'),
        session?.isTeam && h('a', { class: 'btn', href: '#/team' }, 'All businesses'),
        h('button', { class: 'btn', type: 'button', onClick: () => { delete state.cache[slug]; clearSite(slug); clearAds(slug); route(); } }, 'Refresh'))),
    h('div', { class: 'account-tools', 'aria-label': 'Your account' },
      h('a', { class: 'text-btn', href: '#/password' }, 'Password'),
      h('button', { class: 'text-btn', type: 'button', onClick: signOut }, 'Sign out')));
}

function dashboardView(slug, data) {
  const session = getSession();
  const listArea = h('div', { 'aria-live': 'polite' });
  const refreshList = () => renderList(listArea, slug, data);
  const summary = data.summary || summarize(data.leads);
  const testCount = data.leads.filter((lead) => lead.isTest).length;

  const chips = VIEWS.map(([id, label, test]) => {
    const count = data.leads.filter((lead) => !lead.isTest && test(lead)).length;
    return h('button', {
      class: 'chip',
      type: 'button',
      'aria-pressed': String(state.filter.view === id),
      onClick: (event) => {
        state.filter.view = id;
        event.currentTarget.parentElement.querySelectorAll('.chip').forEach((chip) => chip.setAttribute('aria-pressed', String(chip === event.currentTarget)));
        refreshList();
      },
    }, `${label} (${count})`);
  });

  const sourceSelect = h('select', {
    id: 'source',
    onChange: (event) => {
      state.filter.source = event.target.value;
      refreshList();
    },
  }, [['all', 'All sources'], ...Object.entries(SOURCE_LABEL)]
    .map(([value, label]) => h('option', { value, selected: state.filter.source === value }, label)));

  const head = businessHeader(slug, data);

  const customers = h('section', { class: 'panel customers-panel', 'aria-labelledby': 'customers-title' },
    h('h2', { id: 'customers-title' }, 'Your customers'),
    statsBlock(summary),
    h('p', { class: 'date-context' }, 'All recorded inquiries · The filters below change the customer list only.'),
    h('p', { class: 'note' }, 'Totals show recorded results. A zero means none recorded yet; choose a customer below to update bookings, payments and amounts.'),
    h('div', { class: 'filters', role: 'group', 'aria-label': 'Which leads to show' }, chips),
    h('div', { class: 'search-row' },
      h('label', { for: 'search' }, 'Search',
        h('input', {
          id: 'search',
          type: 'search',
          value: state.filter.q,
          autocomplete: 'off',
          onInput: (event) => {
            state.filter.q = event.target.value;
            refreshList();
          },
        })),
      h('label', { for: 'source' }, 'Where they came from', sourceSelect)),
    data.isTeam && testCount > 0 && h('label', { class: 'check', for: 'show-tests' },
      h('input', {
        id: 'show-tests',
        type: 'checkbox',
        checked: state.filter.showTests,
        onChange: (event) => {
          state.filter.showTests = event.target.checked;
          refreshList();
        },
      }),
      `Show ${testCount} test rows (team only, never counted)`),
    listArea);
  const page = h('div', { class: 'page wrap' }, head,
    session?.isTeam && h('p', { class: 'view-as' }, `Owner preview: ${data.business.name}. Clients see only their own business.`),
    sectionNav(slug), businessContent(slug, data, customers, refreshList));
  refreshList();
  return page;
}

// Says the page keeps itself current. The dot is still on purpose: this is the working tool.
function livePill(fetchedAt) {
  const when = Date.parse(fetchedAt || '');
  // Not a live region: its stamp changes every minute and a screen reader would announce each one.
  return h('p', { class: 'live' },
    h('span', { class: 'live-dot', 'aria-hidden': 'true' }),
    h('span', {}, 'Live'),
    h('span', { class: 'live-when' }, Number.isNaN(when) ? ' checks every minute' : ` checked ${fmtClock(when)}, checks every minute`));
}

function notConnectedView(data) {
  const slug = data.business.slug;
  return h('div', { class: 'page wrap' }, businessHeader(slug, data),
    getSession()?.isTeam && h('p', { class: 'view-as' }, `Owner preview: ${data.business.name}. Clients see only their own business.`),
    sectionNav(slug), businessContent(slug, data));
}

async function loadBusinessData(slug, ticket) {
  const session = getSession();
  if (!session || !(session.isTeam || session.slug === slug)) {
    go(`#/sign-in/${encodeURIComponent(slug)}`);
    return null;
  }
  // The messages check runs on every visit, but only the first visit waits for it (each wait was 0.4 to 1 second
  // per tap). After that the page opens at once and the fresh answer updates the Messages tab where it stands.
  // It is kept only while the same person is signed in.
  const hadRequests = Boolean(state.requestCache[slug]);
  const requestJob = typeof api().requests === 'function' ? api().requests(session.token, slug).then(list => {
    if (getSession()?.token !== session.token) return;
    state.requestCache[slug] = list;
    const parts = currentParts();
    if (hadRequests && parts[0] === 'b' && parts[1] === slug) markMessagesTab(list, false);
  }).catch(() => null) : Promise.resolve();
  const siteJob = requestSite(slug, session.token, state.siteRange).catch(() => null);
  if (!hadRequests) await requestJob;
  await ensureBrand(slug);
  const siteReady = Promise.race([
    siteJob,
    new Promise((resolve) => {
      const timer = setTimeout(resolve, 4000);
      if (timer && typeof timer.unref === 'function') timer.unref();
    }),
  ]);
  if (state.cache[slug]) {
    await siteReady;
    return state.cache[slug];
  }
  show(h('p', { class: 'wrap note' }, 'Loading your records...'));
  try {
    const data = await api().leads(slug, session.token);
    await siteReady;
    if (ticket !== state.ticket) return null;
    state.cache[slug] = data;
    return data;
  } catch (error) {
    if (ticket !== state.ticket) return null;
    if (!handleSignedOut(error, slug)) show(errorBox(error, route));
    return null;
  }
}

async function renderBusiness(slug, ticket) {
  const data = await loadBusinessData(slug, ticket);
  if (!data || ticket !== state.ticket) return;
  if (!state.brand) setBrand(data.business.name);
  show(data.connected ? dashboardView(slug, data) : notConnectedView(data));
}

// ---------- One lead ----------
function fact(label, value, node) {
  return h('div', {},
    h('dt', {}, label),
    value ? h('dd', {}, node || value) : h('dd', { class: 'blank' }, 'Not recorded'));
}

const OUTCOME_LABELS = {
  contactStatus: 'Contact',
  bookingStatus: 'Booking',
  jobStatus: 'Job',
  paymentStatus: 'Payment',
  potentialMoney: 'Potential money',
  collectedRevenue: 'Money collected',
  directJobCosts: 'Job costs',
  otherCosts: 'Other costs',
  outcomeNotes: 'Notes',
};

function outcomeForm(slug, data, lead) {
  const session = getSession();
  const draft = state.drafts[lead.key] || (state.drafts[lead.key] = {});
  const status = h('p', { class: 'message', role: 'status' });
  const save = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Save changes');
  const discard = h('button', { class: 'btn', type: 'button' }, 'Undo changes');

  const refreshButtons = () => {
    const dirty = Object.keys(draft).length > 0;
    save.disabled = !dirty;
    discard.hidden = !dirty;
  };
  const note = (field, value) => {
    if (value === (lead[field] || '')) delete draft[field];
    else draft[field] = value;
    status.textContent = '';
    status.className = 'message';
    refreshButtons();
  };
  const currentValue = (field) => (field in draft ? draft[field] : lead[field] || '');

  const selectFor = (field) => {
    const value = currentValue(field);
    const options = [...STATUS_OPTIONS[field]];
    if (value && !options.includes(value)) options.unshift(value); // Keep anything typed into the sheet by hand.
    return h('label', { for: field }, OUTCOME_LABELS[field],
      h('select', { id: field, name: field, onChange: (event) => note(field, event.target.value) },
        h('option', { value: '', selected: !value }, 'Not recorded'),
        options.map((option) => h('option', { value: option, selected: option === value }, option))));
  };
  const moneyFor = (field) => h('label', { for: field }, OUTCOME_LABELS[field],
    h('input', { id: field, name: field, type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', value: currentValue(field), onInput: (event) => note(field, event.target.value) }));

  discard.addEventListener('click', () => {
    delete state.drafts[lead.key];
    route();
  });

  const form = h('form', {
    class: 'outcome-form',
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      if (!Object.keys(draft).length) return;
      save.disabled = true;
      save.textContent = 'Saving...';
      status.className = 'message good';
      status.textContent = '';
      try {
        const result = await api().update({ business: slug, key: lead.key, changes: { ...draft }, expectedUpdatedAt: lead.crmUpdatedAt }, session.token);
        const index = data.leads.findIndex((item) => item.key === lead.key);
        if (index >= 0) data.leads[index] = result.lead;
        data.summary = result.summary;
        data.fetchedAt = result.fetchedAt;
        delete state.drafts[lead.key];
        state.notice = { key: lead.key, text: 'Saved to your records.', good: true };
        route();
      } catch (error) {
        if (handleSignedOut(error, slug)) return;
        if (error.code === 'changed' && error.data.lead) {
          // Show the latest values and keep what this person typed, so nothing is silently overwritten.
          const index = data.leads.findIndex((item) => item.key === lead.key);
          if (index >= 0) data.leads[index] = error.data.lead;
          state.notice = { key: lead.key, text: error.message, good: false };
          route();
          return;
        }
        status.className = 'message';
        status.textContent = error.message;
        save.textContent = 'Save changes';
        refreshButtons();
      }
    },
  },
  h('div', { class: 'pair' }, selectFor('contactStatus'), selectFor('bookingStatus')),
  h('div', { class: 'pair' }, selectFor('jobStatus'), selectFor('paymentStatus')),
  h('div', { class: 'pair' }, MONEY_FIELDS.map(moneyFor)),
  h('label', { for: 'outcomeNotes' }, OUTCOME_LABELS.outcomeNotes,
    h('textarea', { id: 'outcomeNotes', name: 'outcomeNotes', rows: 4, maxlength: NOTES_MAX, onInput: (event) => note('outcomeNotes', event.target.value) }, currentValue('outcomeNotes'))),
  h('div', { class: 'save-row' }, save, discard),
  status);
  refreshButtons();
  if (state.notice?.key === lead.key) {
    status.className = state.notice.good ? 'message good' : 'message';
    status.textContent = state.notice.text;
    state.notice = null;
  } else if (Object.keys(draft).length) {
    status.className = 'message';
    status.textContent = 'You have changes that are not saved yet.';
  }
  return form;
}

function leadView(slug, data, lead) {
  const labels = data.business.labels || {};
  const name = lead.name || 'No name recorded';
  const tel = telHref(lead.phone);
  const mail = safeMail(lead.displayEmail);
  return h('div', { class: 'page wrap' },
    h('a', { class: 'crumb', href: `#/b/${encodeURIComponent(slug)}` }, `Back to ${data.business.name}`),
    h('h1', {}, name),
    h('p', { class: 'fetched' }, `Came in ${fmtWhen(lead.receivedAt)}`),
    lead.isTest && h('p', { class: 'message' }, 'This is a test row. It is never counted.'),
    h('div', { class: 'actions' },
      tel && h('a', { class: 'btn btn-gold', href: tel, 'aria-label': `Call ${name} at ${fmtPhone(lead.phone)}` }, `Call ${fmtPhone(lead.phone)}`),
      mail && h('a', { class: 'btn', href: mail }, 'Email')),
    h('div', { class: 'detail' },
      h('section', { class: 'panel', 'aria-labelledby': 'stand' },
        h('h2', { id: 'stand' }, 'Where this lead stands'),
        outcomeForm(slug, data, lead),
        h('dl', { class: 'facts' }, fact('Last updated', lead.crmUpdatedAt && fmtWhen(Date.parse(lead.crmUpdatedAt))))),
      h('div', { class: 'detail-side' },
        h('section', { class: 'panel', 'aria-labelledby': 'contact' },
          h('h2', { id: 'contact' }, 'Contact'),
          h('dl', { class: 'facts' },
            fact('Name', lead.name),
            fact('Phone', lead.phone, tel ? h('a', { href: tel }, fmtPhone(lead.phone)) : lead.phone),
            fact('Email', lead.displayEmail, mail ? h('a', { href: mail }, lead.displayEmail) : lead.displayEmail))),
        h('section', { class: 'panel', 'aria-labelledby': 'job' },
          h('h2', { id: 'job' }, 'The job'),
          h('dl', { class: 'facts' },
            fact(labels.project || 'Project', lead.project),
            fact('Preferred day', fmtDay(lead.preferredDay)),
            fact('Appointment date', fmtDay(lead.appointmentDate)),
            fact('Appointment time', lead.appointmentTime))),
        h('section', { class: 'panel', 'aria-labelledby': 'origin' },
          h('h2', { id: 'origin' }, 'Where it came from'),
          h('dl', { class: 'facts' },
            fact('Source', lead.source && !/^unknown$/i.test(lead.source) ? lead.source : ''),
            fact('Website', lead.website),
            fact('Lead ID', lead.leadId),
            fact('Conversation ID', lead.conversationId),
            data.isTeam && fact('QA', lead.qa),
            data.isTeam && lead.mergedRows > 1 && fact('Sheet rows merged', String(lead.mergedRows)))),
        h('section', { class: 'panel', 'aria-labelledby': 'said' },
          h('h2', { id: 'said' }, 'What was said'),
          lead.transcript ? h('p', { class: 'transcript' }, lead.transcript) : h('p', { class: 'note' }, 'Not recorded')))));
}

async function renderLead(slug, key, ticket) {
  const data = await loadBusinessData(slug, ticket);
  if (!data || ticket !== state.ticket) return;
  if (!state.brand) setBrand(data.business.name);
  const lead = data.leads.find((item) => item.key === key);
  if (!lead) {
    show(h('div', { class: 'page wrap' },
      h('h1', {}, 'That lead is not here'),
      h('p', { class: 'note' }, 'It may have moved. Go back and refresh.'),
      h('a', { class: 'btn', href: `#/b/${encodeURIComponent(slug)}` }, 'Back to the list')));
    return;
  }
  show(leadView(slug, data, lead));
}

// ---------- Add a customer by hand ----------
async function renderAdd(slug, ticket) {
  const data = await loadBusinessData(slug, ticket);
  if (!data || ticket !== state.ticket) return;
  if (!state.brand) setBrand(data.business.name);
  if (!data.connected) {
    show(notConnectedView(data));
    return;
  }
  const session = getSession();
  const labels = data.business.labels || {};
  const message = h('p', { class: 'message', role: 'alert' });
  const submit = h('button', { class: 'btn btn-gold', type: 'submit' }, 'Add to my customers');
  const field = (id, label, attrs = {}) => h('label', { for: id }, label, h('input', { id, name: id, type: 'text', autocomplete: 'off', ...attrs }));
  const form = h('form', {
    class: 'outcome-form',
    novalidate: true,
    onSubmit: async (event) => {
      event.preventDefault();
      message.textContent = '';
      submit.disabled = true;
      submit.textContent = 'Saving...';
      try {
        const result = await api().add({
          business: slug,
          name: document.getElementById('name').value,
          phone: document.getElementById('phone').value,
          project: document.getElementById('project').value,
          howFound: document.getElementById('howFound').value,
          notes: document.getElementById('notes').value,
        }, session.token);
        data.leads.unshift(result.lead);
        data.summary = result.summary;
        data.fetchedAt = result.fetchedAt;
        state.notice = { key: result.lead.key, text: 'Saved to your records.', good: true };
        go(`#/b/${encodeURIComponent(slug)}/lead/${encodeURIComponent(result.lead.key)}`);
      } catch (error) {
        if (handleSignedOut(error, slug)) return;
        message.textContent = error.message;
        submit.disabled = false;
        submit.textContent = 'Add to my customers';
      }
    },
  },
  field('name', 'Their name', { required: true, autocomplete: 'name' }),
  field('phone', 'Their phone', { required: true, inputmode: 'tel', autocomplete: 'tel' }),
  field('project', labels.project || 'What they need'),
  h('label', { for: 'howFound' }, 'How they found you',
    h('select', { id: 'howFound', name: 'howFound' },
      h('option', { value: '' }, 'Choose one'),
      HAND_SOURCES.map((option) => h('option', { value: option }, option)))),
  h('label', { for: 'notes' }, 'Notes', h('textarea', { id: 'notes', name: 'notes', rows: 3, maxlength: NOTES_MAX })),
  message,
  h('div', { class: 'save-row' }, submit));
  show(h('div', { class: 'page wrap add-page' },
    h('a', { class: 'crumb', href: `#/b/${encodeURIComponent(slug)}` }, `Back to ${data.business.name}`),
    h('h1', {}, 'Add a customer'),
    h('p', { class: 'fetched' }, 'For someone who called, messaged or walked in. Website forms show up on their own.'),
    form));
}

// ---------- Team overview: the owner's view of every business ----------
const sumKnown = (values) => {
  const known = values.filter((value) => value !== null && value !== undefined);
  return known.length ? known.reduce((total, value) => total + value, 0) : null;
};
const countOrNull = value => recordedCount(value);
const moneyOrNull = value => recordedMoney(value);
const stageOf = (summary, key) => summary?.stages?.find((stage) => stage.key === key)?.count ?? null;

const missingOf = (summary, key) => summary?.stages?.find((stage) => stage.key === key)?.notRecorded ?? 0;

// Waiting, booked and paid read as shares of inquiries. Booked and paid say how many still need an update.
function shareStats(total, waiting, booked, bookedMissing, paid, paidMissing, short = false) {
  const note = (value, word, missing) => (total ? `${count(value ?? 0)} of ${count(total)}${word && !short ? ` recorded as ${word}` : ''}${word ? pendingNote(missing) : ''}` : 'No inquiries yet');
  return [
    statBox('Waiting on a call', share(waiting, total), note(waiting, '', 0)),
    statBox('Booked', share(booked, total), note(booked, 'booked', bookedMissing)),
    statBox('Paid', share(paid, total), note(paid, 'paid', paidMissing)),
  ];
}

function ownerTotals(businesses) {
  const summaries = businesses.map((business) => business.summary).filter(Boolean);
  const sites = businesses.map((business) => business.website).filter((site) => site?.collecting && site?.seen);
  const add = pick => sumKnown(summaries.map(pick)) ?? 0;
  const total = add((summary) => summary.total);
  return [
    h('dl', { class: 'stats owner-totals', 'aria-label': 'Every business together' },
      statBox('Inquiries', summaries.length ? countOrNull(total) : null, summaries.length ? 'Each percentage here is out of this number' : null),
      ...(summaries.length
        ? shareStats(total, add((summary) => summary.needsFollowUp), add((summary) => stageOf(summary, 'booked')), add((summary) => missingOf(summary, 'booked')), add((summary) => stageOf(summary, 'paid')), add((summary) => missingOf(summary, 'paid')))
        : ['Waiting on a call', 'Booked', 'Paid'].map((label) => statBox(label, null))),
      statBox('Money collected', moneyOrNull(sumKnown(summaries.map((summary) => summary.collected?.total)))),
      statBox('Website browsers', sites.length ? countOrNull(sumKnown(sites.map((site) => site.people))) : null, sites.length ? `last 7 days, ${sites.length} site${sites.length === 1 ? '' : 's'}` : 'No site counted yet')),
    h('p', { class: 'note' }, `Customer numbers come from ${summaries.length} of ${businesses.length} businesses with records connected. Totals show recorded results; zeros mean none recorded yet.`),
  ];
}

function miniStats(summary) {
  const total = summary.total || 0;
  return h('dl', { class: 'stats mini', 'aria-label': 'Customer results' },
    statBox('Inquiries', countOrNull(summary.total)),
    ...shareStats(total, summary.needsFollowUp, stageOf(summary, 'booked'), missingOf(summary, 'booked'), stageOf(summary, 'paid'), missingOf(summary, 'paid'), true),
    statBox('Collected', moneyOrNull(summary.collected?.total)));
}

// Plug and play, made visible: what each business still needs before every number on its board is live.
const SETUP_STEPS = [
  ['records', 'Customer records', 'Connected', 'Not connected'],
  ['pinSet', 'Client PIN', 'Set', 'Not set'],
  ['emailLogin', 'Email login', 'Set', 'Not set'],
  ['passwordChanged', 'Password changed', 'Changed', 'Still temporary'],
  ['brandPack', 'Brand pack', 'Ready', 'Missing'],
  ['pixel', 'Website pixel', 'Connected', 'Not connected'],
  ['website', 'Website on the CRM', 'Listed', 'Not listed'],
  ['websiteSeen', 'Website tracker', 'Counting', 'No visit yet'],
  ['adAccount', 'Meta ad account', 'Added', 'Not added'],
  ['adTokenSet', 'Meta read token', 'Set', 'Not set'],
];

function setupCard(setup) {
  const done = SETUP_STEPS.filter(([key]) => setup[key]).length;
  return h('details', { class: 'setup' },
    h('summary', {},
      h('span', { class: 'setup-meter', 'aria-hidden': 'true' }, SETUP_STEPS.map(([key]) => h('span', { class: setup[key] ? 'seg on' : 'seg' }))),
      h('span', {}, `Setup ${done} of ${SETUP_STEPS.length}`)),
    h('ul', { class: 'setup-list' }, SETUP_STEPS.map(([key, label, yes, no]) => h('li', { class: setup[key] ? 'on' : 'off' },
      h('span', {}, label),
      h('strong', {}, setup[key] ? yes : no)))),
    h('p', { class: 'note' }, 'Set means it is configured, not that it has been proven to work. The board itself proves that.'),
    setup.joinedFrom === 'command-center' && h('p', { class: 'note' }, 'Joined on its own from the Command Center registry.'));
}

function statusChip(business) {
  if (business.error) return h('span', { class: 'status bad' }, 'Records error');
  if (business.summary) return h('span', { class: 'status good' }, 'Records live');
  return h('span', { class: 'status' }, business.website?.collecting ? 'Website only' : 'Not set up');
}

function teamCard(business) {
  const href = `#/b/${encodeURIComponent(business.slug)}`;
  const lines = [websiteLine(business.websiteToday, 'Today'), websiteLine(business.website, 'Last 7 days')].filter(Boolean);
  return h('li', { class: 'team-card' },
    h('div', { class: 'team-card-head' }, h('h2', {}, h('a', { href }, business.name)), statusChip(business)),
    business.summary
      ? miniStats(business.summary)
      : h('p', { class: business.error ? 'message' : 'note' }, business.error ? business.message : 'Records not connected yet.'),
    ...lines.map((line) => h('p', { class: 'note site-line' }, line)),
    business.setup ? setupCard(business.setup) : null,
    h('a', { class: 'btn open-business', href, 'aria-label': `Open ${business.name}` }, 'Open'));
}

// Attention first: a broken sheet, then whoever has the most people waiting on a call, then the rest as listed.
function attentionOrder(businesses) {
  const weight = (business) => (business.error ? 1e6 : 0) + (business.summary?.needsFollowUp || 0) * 10 + (business.summary ? 1 : 0);
  return businesses.map((business, index) => ({ business, index }))
    .sort((a, b) => weight(b.business) - weight(a.business) || a.index - b.index)
    .map(({ business }) => business);
}

const known = value => value == null ? 'No report' : count(value);

function rankCard(row) {
  const ranked = row.status === 'ranked' && row.per100 !== null && row.per100 !== undefined;
  // Submits and calls are shares of browsers. A tap is its share of all taps when the Worker sent the total.
  const ofBrowsers = value => (value == null ? 'No report' : Number(row.viewers) > 0 ? `${share(value, row.viewers)} (${count(value)})` : count(value));
  const tapPart = tap => (Number(row.tapHits) > 0 ? `${share(tap.hits, row.tapHits)} of all taps (${plural(tap.hits, 'tap')})` : plural(tap.hits, 'tap'));
  return h('li', { class: `rank-card panel${ranked ? '' : ' unranked'}` },
    h('div', { class: 'rank-head' },
      h('p', { class: 'rank-place', 'aria-label': ranked ? `Rank ${row.rank}` : 'Unranked' }, ranked ? String(row.rank) : '-'),
      h('h3', {}, row.name)),
    h('p', { class: 'rank-rate' }, ranked ? `${row.per100}% contact rate` : 'Unranked'),
    h('p', { class: 'note' }, ranked
      ? `All time: ${row.allTimePer100 === null || row.allTimePer100 === undefined ? 'No report' : `${row.allTimePer100}%`}`
      : (row.viewers === 0 ? 'Tracker is on, no visitors in 30 days.' : 'No tracker data yet.')),
    h('p', {}, `Browsers ${known(row.viewers)} · Submit attempts ${ofBrowsers(row.submits)} · Call Now ${ofBrowsers(row.calls)}`),
    row.thin && h('p', { class: 'note' }, 'Thin: under 30 visitors, so this can swing a lot.'),
    row.biggest && h('p', {}, `Most tapped: ${row.biggest.label} · ${tapPart(row.biggest)}`),
    row.aside && (row.aside.label !== row.biggest?.label || row.aside.kind !== row.biggest?.kind) && h('p', {}, `Most tapped besides Call Now and Submit: ${row.aside.label} · ${tapPart(row.aside)}`),
    h('a', { href: `#/b/${encodeURIComponent(row.slug)}` }, 'Open their CRM'));
}

function rankBoard(board) {
  if (!board) return null;
  const rows = [...(board.ranked || []), ...(board.unranked || [])].sort((a, b) => {
    if (a.status === 'ranked' && b.status !== 'ranked') return -1;
    if (b.status === 'ranked' && a.status !== 'ranked') return 1;
    if (a.status === 'ranked' && b.status === 'ranked') return (a.rank || 0) - (b.rank || 0);
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
  return h('section', { class: 'panel rank-board', 'aria-labelledby': 'rank-title' },
    h('h2', { id: 'rank-title' }, 'Website contact activity'),
    h('p', { class: 'note' }, 'Last 30 days: form submit attempts plus call taps, as a percentage of browser IDs. Repeat actions count, so a contact rate can pass 100%. This measures activity, not conversion, completed calls, or delivered inquiries. Only the team sees this.'),
    rows.length
      ? h('ol', { class: 'rank-list' }, rows.map(rankCard))
      : h('p', { class: 'note' }, 'No sites to rank yet.'),
    (board.needsEmail || []).length ? h('h3', {}, 'Needs an email') : null,
    (board.needsEmail || []).length ? h('ul', { class: 'needs-email' }, board.needsEmail.map((person) => h('li', {},
      h('strong', {}, person.name),
      person.business ? ` (${person.business})` : '',
      h('span', {}, ` ${person.detail}`)))) : null);
}

async function downloadFile(file, note) {
  if (window.CRM_DEMO) { note.textContent = 'Sample attachments are not downloaded in the demo.'; return; }
  try {
    const session = getSession();
    const response = await fetch(`${API_BASE}/api/requests/file?id=${encodeURIComponent(file.id)}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!response.ok) throw new Error('not ok');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    note.textContent = `${file.name} did not download. Try again.`;
  }
}

function requestInbox(list) {
  if (!list || list.error) return h('p', { class: 'message', role: 'alert' }, 'Conversations could not load. Refresh to try again; this does not mean the inbox is empty.');
  const rows = [...(list.requests || [])].sort((a,b) => (b.unread || 0) - (a.unread || 0) || String(b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
  const open = rows.filter(item => item.status !== 'done');
  const done = rows.filter(item => item.status === 'done');
  return h('section', { class: 'panel request-inbox' }, h('h2', {}, `Messages & requests (${open.length} open)`),
    open.length ? h('ul', { class: 'request-list' }, open.map(threadCard)) : h('p', { class: 'note' }, 'No open conversations.'),
    done.length > 0 && h('details', {}, h('summary', {}, `Completed (${done.length})`), h('ul', { class: 'request-list' }, done.map(threadCard))));
}

function peoplePanel(board, businesses) {
  if (typeof api().person !== 'function') return null;
  const message = h('p', { class: 'message', role: 'status' });
  const email = h('input', { id: 'person-email', type: 'email', maxlength: 80, autocomplete: 'off' });
  const business = h('select', { id: 'person-business' },
    h('option', { value: '' }, 'Pick a business'),
    ...(businesses || []).map((item) => h('option', { value: item.slug }, item.name)));
  const password = h('input', { id: 'person-password', type: 'text', maxlength: 64, autocomplete: 'off', spellcheck: 'false' });
  const names = new Map((businesses || []).map((item) => [item.slug, item.name]));
  const send = async (payload, done) => {
    message.className = 'message';
    message.textContent = '';
    try {
      await api().person(payload, getSession().token);
      message.className = 'message good';
      message.textContent = done;
      setTimeout(() => route(), 800);
    } catch (error) {
      message.textContent = error.message;
    }
  };
  const people = (board?.people || []).map((person) => h('li', { class: 'person-row' },
    h('span', {}, h('strong', {}, person.email), ` · ${person.role === 'team' ? 'Forever Gold' : (names.get(person.business) || person.business)}`),
    h('span', { class: 'note' }, `${person.mustSetPassword ? 'Starting password' : 'Own password'}${person.disabled ? ' · Turned off' : ''}`),
    person.role !== 'team' && h('button', {
      class: 'text-btn',
      type: 'button',
      onClick: () => send({ action: person.disabled ? 'enable' : 'disable', email: person.email }, person.disabled ? 'Turned back on.' : 'Turned off. They are signed out now.'),
    }, person.disabled ? 'Turn on' : 'Turn off')));
  return h('section', { class: 'panel people-panel', 'aria-labelledby': 'people-title' },
    h('h2', { id: 'people-title' }, 'People'),
    people.length ? h('ul', { class: 'people-list' }, people) : h('p', { class: 'note' }, 'No email logins yet.'),
    h('h3', {}, 'Add a person or reset a password'),
    h('label', { for: 'person-email' }, 'Their email', email),
    h('label', { for: 'person-business' }, 'Business', business),
    h('label', { for: 'person-password' }, 'Starting password', password),
    h('div', { class: 'save-row' },
      h('button', { class: 'btn btn-gold', type: 'button', onClick: () => send({ action: 'add', email: email.value.trim(), business: business.value, role: 'owner', password: password.value }, 'Added. They sign in with that password, then keep it or pick a new one.') }, 'Add person'),
      h('button', { class: 'btn', type: 'button', onClick: () => send({ action: 'reset', email: email.value.trim(), password: password.value }, 'Reset. They sign in with that password next time.') }, 'Reset password')),
    message);
}

function teamView(data) {
  return h('div', { class: 'page wrap' },
    h('div', { class: 'page-head' },
      h('div', {},
        h('h1', {}, 'All businesses'),
        h('p', { class: 'fetched' }, `Updated ${fmtWhen(Date.parse(data.fetchedAt))}`),
        livePill(data.fetchedAt)),
      h('div', { class: 'page-tools' },
        h('button', { class: 'btn', type: 'button', onClick: () => route() }, 'Refresh'),
        h('button', { class: 'text-btn', type: 'button', onClick: signOut }, 'Sign out'))),
    sectionNav(null, [['overview', 'Overview'], ['activity', 'Website activity'], ['messages', `Messages${state.inbox?.requests?.some(item => item.unread) ? ' · unread' : ''}`], ['people', 'People'], ['settings', 'Settings']]),
    selectedSection() === 'messages' ? requestInbox(state.inbox) :
      selectedSection() === 'activity' ? (rankBoard(state.rank) || h('p', { class: 'message' }, 'Website activity could not load. Refresh to retry.')) :
      selectedSection() === 'people' ? (state.rank ? peoplePanel(state.rank, data.businesses) : h('p', { class: 'message' }, 'People could not load. Refresh to retry.')) :
      selectedSection() === 'settings' ? settingsPanel() :
      h('div', { class: 'section-stack' },
        h('p', { class: 'date-context' }, 'Customer totals: all recorded inquiries · Website summaries: today and last 7 days'),
        h('section', { class: 'owner-board', 'aria-label': 'Every business together' }, ownerTotals(data.businesses)),
        h('ul', { class: 'team-grid' }, attentionOrder(data.businesses).map(teamCard))));
}

async function renderTeam(ticket) {
  const session = getSession();
  if (!session?.isTeam) {
    go(`#/sign-in/${encodeURIComponent(state.teamSlug)}`);
    return;
  }
  setBrand('');
  show(h('p', { class: 'wrap note' }, 'Loading all businesses...'));
  try {
    const [data, rank, inbox] = await Promise.all([
      api().overview(session.token),
      typeof api().rank === 'function' ? api().rank(session.token).catch(() => null) : null,
      typeof api().requests === 'function' ? api().requests(session.token).catch(() => null) : null,
    ]);
    if (ticket !== state.ticket) return;
    state.rank = rank;
    state.inbox = inbox;
    clearTheme();
    for (const business of data.businesses) requestSite(business.slug, session.token, '7d').catch(() => null);
    state.teamData = data;
    state.prints.team = printOf([data.businesses, rank, inbox]);
    show(teamView(data));
  } catch (error) {
    if (ticket !== state.ticket) return;
    if (!handleSignedOut(error, state.teamSlug)) show(errorBox(error, route));
  }
}

// ---------- Live updates ----------
// fetchedAt changes on every read, so it is left out when deciding whether anything really changed.
const printOf = (value) => JSON.stringify(value === undefined ? null : value, (key, inner) => (key === 'fetchedAt' ? undefined : inner));

function currentParts() {
  return (location.hash || '').split('?')[0].replace(/^#\/?/, '').split('/').map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return '';
    }
  });
}

function stampLive(fetchedAt) {
  const when = Date.parse(fetchedAt || '') || Date.now();
  for (const slot of document.querySelectorAll('.live-when')) slot.textContent = ` checked ${fmtClock(when)}, checks every minute`;
}

// Someone is mid-task: saving, typing, or touched the page moments ago. A live redraw waits for the next tick.
function busy(ignoreQuiet) {
  if (state.saving > 0 || Object.values(state.replyDrafts).some(draft => draft.body) || Object.values(state.requestDrafts).some(Boolean)) return true;
  if ([...document.querySelectorAll('input[type=file]')].some(input => input.files?.length)) return true;
  if (document.querySelector('#ads-about')?.closest('div')?.hidden === false) return true;
  if (!ignoreQuiet && Date.now() - state.lastTouch < QUIET_MS) return true;
  const active = document.activeElement;
  return Boolean(active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName || ''));
}

// Exported for the smoke test, which passes ignoreQuiet because its own clicks count as touches.
export async function liveTick(ignoreQuiet = false) {
  if (document.visibilityState === 'hidden' || busy(ignoreQuiet)) return;
  const session = getSession();
  if (!session) return;
  const parts = currentParts();
  const ticket = state.ticket;
  try {
    if (parts[0] === 'team' && parts.length === 1 && session.isTeam) {
      const [data, rank, inbox] = await Promise.all([api().overview(session.token), api().rank?.(session.token).catch(() => null), api().requests?.(session.token).catch(() => ({ error: true }))]);
      if (ticket !== state.ticket || busy(ignoreQuiet)) return;
      const print = printOf([data.businesses, rank, inbox]);
      state.rank = rank; state.inbox = inbox;
      if (print === state.prints.team) {
        stampLive(data.fetchedAt);
        return;
      }
      state.teamData = data;
      state.prints.team = print;
      showQuietly(teamView(data));
      return;
    }
    // Only the business page. The lead page and Add a customer never redraw on their own.
    if (parts[0] !== 'b' || !parts[1] || parts.length !== 2 || !(session.isTeam || session.slug === parts[1])) return;
    const slug = parts[1];
    const before = state.cache[slug];
    if (!before) return;
    const [data, site, ads, requests] = await Promise.all([
      api().leads(slug, session.token),
      typeof api().site === 'function' ? requestSite(slug, session.token, state.siteRange, true).catch(() => null) : null,
      before.connected && typeof api().ads === 'function' ? api().ads(slug, state.adsRange, session.token).catch(() => null) : null,
      api().requests?.(session.token, slug).catch(() => ({ error: true })),
    ]);
    if (ticket !== state.ticket || busy(ignoreQuiet)) return;
    if (ads) state.adsCache[`${slug}:${state.adsRange}`] = { board: ads, at: Date.now() };
    const key = `b:${slug}`;
    if (requests && !requests.error) state.requestCache[slug] = requests;
    const boards = printOf([site, ads, requests]);
    const leadsChanged = printOf([data.leads, data.summary, data.connected]) !== printOf([before.leads, before.summary, before.connected]);
    const boardsChanged = state.prints[key] !== undefined && state.prints[key] !== boards;
    state.prints[key] = boards;
    if (!leadsChanged && !boardsChanged) {
      stampLive(data.fetchedAt);
      refreshWaitTimes();
      return;
    }
    state.cache[slug] = data;
    showQuietly(data.connected ? dashboardView(slug, data) : notConnectedView(data));
  } catch (error) {
    // A missed tick shows nothing; the next one tries again. A signed-out session goes back to its sign-in.
    if (ticket === state.ticket && error?.status === 401) handleSignedOut(error, parts[0] === 'team' ? state.teamSlug : parts[1]);
  }
}

function startLive() {
  if (state.liveTimer || typeof setInterval !== 'function') return;
  const touch = () => {
    state.lastTouch = Date.now();
  };
  for (const type of ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart']) document.addEventListener(type, touch, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') liveTick();
  });
  state.liveTimer = setInterval(() => liveTick(), LIVE_EVERY_MS);
  if (typeof state.liveTimer?.unref === 'function') state.liveTimer.unref();
}

// ---------- Routes ----------
// Back keeps your place. Each entry in this tab's history gets an id, and the page remembers how far down each
// one was scrolled. A new page still opens at the top; Back and Forward return to where that page was left.
const scrollSpots = new Map();
let spotId = '';
function spotForThisEntry() {
  try {
    let id = history.state?.crmSpot;
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      history.replaceState({ ...(history.state || {}), crmSpot: id }, '', location.hash);
    }
    spotId = id;
    return scrollSpots.get(id) || 0;
  } catch {
    spotId = '';
    return 0;
  }
}

export async function route(options) {
  if (location.hash === '#app') {
    // The skip link is not a page. Move focus and leave the screen as it is.
    if (typeof appEl().focus === 'function') appEl().focus();
    return undefined;
  }
  state.ticket += 1;
  const ticket = state.ticket;
  const spot = spotForThisEntry();
  await pageFor(ticket);
  // Only an address change restores a spot. Refresh and Try again still start at the top, as before.
  if (options?.keepPlace && spot && ticket === state.ticket && typeof window.scrollTo === 'function') window.scrollTo(0, spot);
  return undefined;
}

function pageFor(ticket) {
  const parts = currentParts();
  if (parts[0] === 'password') return renderSetPassword();
  if (parts[0] === 'sign-in') return renderLogin();
  if (parts[0] === 'forgot') return renderForgot();
  if (parts[0] === 'reset') return renderReset(parts[1] || '');
  if (parts[0] === 'team') return renderTeam(ticket);
  if (parts[0] === 'b' && parts[1] && parts[2] === 'lead' && parts[3]) return renderLead(parts[1], parts[3], ticket);
  if (parts[0] === 'b' && parts[1] && parts[2] === 'add') return renderAdd(parts[1], ticket);
  if (parts[0] === 'b' && parts[1]) return renderBusiness(parts[1], ticket);
  return renderLogin();
}

if (window.CRM_DEMO) {
  const banner = document.getElementById('demo-banner');
  if (banner) banner.hidden = false;
}
window.addEventListener('hashchange', () => route({ keepPlace: true }));
// Remembers the spot for the entry on screen (see spotForThisEntry). Passive, so it never holds up a scroll.
window.addEventListener('scroll', () => {
  if (spotId) scrollSpots.set(spotId, window.scrollY || 0);
}, { passive: true });
try {
  if (typeof history !== 'undefined' && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
} catch {
  // A browser that refuses keeps its own behavior.
}
route();
startLive();
