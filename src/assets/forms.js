// Lead form behavior. No endpoint: hand the visitor a prefilled text. Never claim a send without { ok: true }.

const STAGES = {
  'Just me': 'Start',
  '2 to 5': 'Grow',
  '6 to 20': 'Scale',
  '21 or more': 'Scale',
};

const NEED_TO_BOX = {
  'missed-calls': 'missed-calls',
  'ai-receptionist': 'missed-calls',
  'speed-to-lead': 'slow-follow-up',
  'slow-follow-up': 'slow-follow-up',
  scheduling: 'scheduling',
  booking: 'scheduling',
  'job-to-invoice': 'quotes-and-invoices',
  'quotes-and-invoices': 'quotes-and-invoices',
  documents: 'paperwork',
  paperwork: 'paperwork',
  'team-apps': 'team-time',
  'team-time': 'team-time',
  websites: 'website',
  website: 'website',
  'not-sure': 'not-sure',
  'ai-operations': 'not-sure',
  hours: '',
};

function isChecked(el) {
  if (typeof el.checked === 'boolean') return el.checked;
  return el.hasAttribute('checked');
}

function field(form, name) {
  const listed = [...form.querySelectorAll(`[name="${name}"]`)];
  if (!listed.length) return '';
  const first = listed[0];
  if (first.type === 'radio') {
    const picked = listed.find((el) => isChecked(el));
    return picked ? picked.value : '';
  }
  if (first.type === 'checkbox') return isChecked(first) ? first.value : '';
  return first.value || '';
}

// Checkboxes count when ticked; a hidden input counts when it carries a value (set from ?need=).
function checkedValues(form, name) {
  return [...form.querySelectorAll(`[name="${name}"]`)]
    .filter((el) => (el.type === 'checkbox' || el.type === 'radio' ? isChecked(el) : Boolean(el.value)))
    .map((el) => el.value);
}

// First + last when the form splits the name (2026-12-13); the older single `name` field still works.
function fullName(form) {
  const split = [field(form, 'firstName').trim(), field(form, 'lastName').trim()].filter(Boolean).join(' ');
  return split || field(form, 'name').trim();
}

export function stageForTeam(teamSize) {
  return STAGES[teamSize] || '';
}

export function readForm(form) {
  const teamSize = field(form, 'teamSize');
  const leakRaw = field(form, 'leakYearly').trim();
  const hoursRaw = field(form, 'hoursYearly').trim();
  const leakN = leakRaw === '' ? null : Number(leakRaw);
  const hoursN = hoursRaw === '' ? null : Number(hoursRaw);
  const calc = leakN == null && hoursN == null ? null : {
    leakYearly: Number.isFinite(leakN) ? leakN : null,
    hoursYearly: Number.isFinite(hoursN) ? hoursN : null,
  };
  const kind = field(form, 'type') || form.getAttribute('data-form') || 'contact';
  return {
    form: kind === 'audit' || kind === 'call' || kind === 'contact' ? kind : 'contact',
    name: fullName(form),
    firstName: field(form, 'firstName').trim(),
    lastName: field(form, 'lastName').trim(),
    phone: field(form, 'phone').trim(),
    email: field(form, 'email').trim(),
    business: field(form, 'business').trim(),
    industry: field(form, 'industry').trim(),
    teamSize,
    stage: stageForTeam(teamSize),
    needs: checkedValues(form, 'needs'),
    contactPref: field(form, 'contactPref'),
    notes: field(form, 'notes').trim(),
    smsConsent: field(form, 'smsConsent') === 'yes',
    calc,
    page: '',
    submittedAt: '',
    website: '',
  };
}

export function smsText(payload) {
  const calc = payload.calc;
  const needs = payload.needs || [];
  return [
    'Hi Thomas, this is a Forever Gold AI website request.',
    `Form: ${payload.form}`,
    `Name: ${payload.name}`,
    `Email: ${payload.email}`,
    `Phone: ${payload.phone}`,
    ...(needs.length ? [`Needs: ${needs.join(', ')}`] : []),
    `Text consent: ${payload.smsConsent ? 'yes' : 'no'}`,
    `Yearly leak: ${calc && calc.leakYearly != null ? calc.leakYearly : ''}`,
    `Hours back: ${calc && calc.hoursYearly != null ? calc.hoursYearly : ''}`,
  ].join('\n');
}

export function smsHref(phoneE164, text) {
  return `sms:${phoneE164}?&body=${encodeURIComponent(text)}`;
}

function phoneOk(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function emailOk(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

// Same order as the fields on the page: first name, last name, email, phone.
function problems(form) {
  const issues = [];
  if (form.querySelector('[name="firstName"]')) {
    if (!field(form, 'firstName').trim()) issues.push('Add your first name.');
    if (!field(form, 'lastName').trim()) issues.push('Add your last name.');
  } else if (!field(form, 'name').trim()) {
    issues.push('Add your name.');
  }
  if (!emailOk(field(form, 'email'))) issues.push('Add an email like name@example.com.');
  if (!phoneOk(field(form, 'phone'))) issues.push('Add a phone number with at least 10 digits.');
  return issues;
}

export function applyPrefill(form, search) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const type = params.get('type');
  if ((type === 'audit' || type === 'call') && form.getAttribute('data-form') !== 'contact') {
    form.querySelectorAll('[name="type"]').forEach((el) => {
      if (el.type === 'hidden') {
        el.value = type;
        return;
      }
      const on = el.value === type;
      el.checked = on;
      if (on) el.setAttribute('checked', '');
      else el.removeAttribute('checked');
    });
  }
  const box = NEED_TO_BOX[params.get('need') || ''];
  if (box) {
    const input = form.querySelector(`[name="needs"][value="${box}"]`);
    const hidden = form.querySelector('input[type="hidden"][name="needs"]');
    if (input) {
      input.checked = true;
      input.setAttribute('checked', '');
    } else if (hidden) {
      hidden.value = box;
    }
  }
  const leak = form.querySelector('[name="leakYearly"]');
  const hours = form.querySelector('[name="hoursYearly"]');
  if (leak && params.get('leak')) leak.value = params.get('leak');
  if (hours && params.get('hours')) hours.value = params.get('hours');
}

const SOURCE_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid'];

// Remember which ad brought this visit (first tagged landing wins for the session) so the lead email can say.
export function captureSource(search, store, landing) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const fresh = {};
  for (const key of SOURCE_KEYS) {
    const value = params.get(key);
    if (value) fresh[key] = value.slice(0, key === 'fbclid' ? 300 : 80);
  }
  if (Object.keys(fresh).length) {
    const next = { ...fresh, landing: String(landing || '').slice(0, 300) };
    try { if (store) store.setItem('fgai_source', JSON.stringify(next)); } catch { /* storage blocked */ }
    return next;
  }
  try {
    const saved = JSON.parse((store && store.getItem('fgai_source')) || 'null');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

// Meta Pixel event, only if the pixel loaded. Never sends form answers.
export function track(view, event, params) {
  try {
    if (view && typeof view.fbq === 'function') view.fbq('track', event, params || {});
  } catch { /* pixel blocked */ }
}

function sessionStore(view) {
  try { return view && view.sessionStorage ? view.sessionStorage : null; } catch { return null; }
}

function show(el, on) {
  if (el) el.hidden = !on;
}

export function bootForms(doc, config = {}, opts = {}) {
  const root = doc;
  const phone = (config && config.phoneE164) || '+14066986693';
  const endpoint = (config && config.leadEndpoint) || '';
  const doFetch = opts.fetch || ((typeof globalThis !== 'undefined' && globalThis.fetch) ? globalThis.fetch.bind(globalThis) : null);
  const view = root.defaultView || (typeof window !== 'undefined' ? window : null);
  const search = opts.search != null ? opts.search : (view && view.location ? view.location.search : '');
  const pagePath = opts.page != null ? opts.page : (view && view.location ? view.location.pathname : '');
  const source = captureSource(search, opts.store !== undefined ? opts.store : sessionStore(view), pagePath);

  root.querySelectorAll('a[href^="https://calendar.google.com/"]').forEach((link) => {
    link.addEventListener('click', () => track(view, 'Schedule'));
  });
  root.querySelectorAll('a[href^="tel:"], a[href^="sms:"]').forEach((link) => {
    link.addEventListener('click', () => track(view, 'Contact'));
  });

  root.querySelectorAll('form[data-lead]').forEach((form) => {
    if (endpoint) form.action = endpoint;
    applyPrefill(form, search);
    const alert = form.querySelector('[data-form-alert]');
    const handoff = form.querySelector('[data-handoff]');
    const thanks = form.querySelector('[data-thanks]');
    const error = form.querySelector('[data-error]');
    const sms = form.querySelector('[data-sms]');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (form.dataset.busy === '1' || form.dataset.sent === '1') return;
      show(thanks, false);
      show(error, false);
      show(handoff, false);
      const issues = problems(form);
      if (issues.length) {
        if (alert) {
          alert.hidden = false;
          alert.textContent = issues[0];
        }
        return;
      }
      if (alert) alert.hidden = true;
      const trap = field(form, 'website').trim();
      if (trap) return;

      form.dataset.busy = '1';
      const payload = readForm(form);
      payload.page = pagePath;
      payload.submittedAt = new Date().toISOString();
      payload.source = source;
      const text = smsText(payload);
      if (sms) sms.setAttribute('href', smsHref(phone, text));

      if (!endpoint) {
        show(handoff, true);
        form.dataset.busy = '0';
        return;
      }

      try {
        const res = await doFetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        let json = null;
        try { json = await res.json(); } catch { json = null; }
        if (res && res.ok && json && json.ok === true) {
          show(thanks, true);
          show(handoff, false);
          form.dataset.sent = '1';
          track(view, 'Lead', { content_name: payload.form });
        } else {
          show(error, true);
          show(handoff, true);
        }
      } catch {
        show(error, true);
        show(handoff, true);
      } finally {
        if (form.dataset.sent !== '1') form.dataset.busy = '0';
      }
    });
  });
}
