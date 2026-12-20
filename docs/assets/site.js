import { hoursBack, missedCallLeak } from './calc.js';
import { bootForms } from './forms.js';

export function facetState(progress) {
  const p = Math.min(1, Math.max(0, Number(progress) || 0));
  const lit = p >= 1 ? 6 : Math.floor(p * 6);
  return { lit, swoosh: p >= 1, motto: p >= 1 };
}

function money(n) {
  const v = Math.round(Number(n) || 0);
  const body = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${v < 0 ? '-' : ''}$${body}`;
}

function numText(n) {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10);
}

export function bootNav(doc) {
  const toggle = doc.querySelector('.nav-toggle');
  const menu = doc.querySelector('#nav-menu');
  const sysBtn = doc.querySelector('.nav-systems-btn');
  const sysList = doc.querySelector('#nav-systems-list');
  const closeSys = () => {
    if (!sysBtn || !sysList) return;
    sysBtn.setAttribute('aria-expanded', 'false');
    sysList.classList.remove('is-open');
  };
  const closeMenu = () => {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', 'false');
    menu.classList.remove('is-open');
  };
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      menu.classList.toggle('is-open', !open);
    });
  }
  if (sysBtn && sysList) {
    sysBtn.addEventListener('click', () => {
      const open = sysBtn.getAttribute('aria-expanded') === 'true';
      sysBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
      sysList.classList.toggle('is-open', !open);
    });
  }
  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSys();
      closeMenu();
    }
  });
}

const NAMES = { start: 'Start', grow: 'Grow', scale: 'Scale' };

export function bootStages(doc) {
  const picker = doc.querySelector('[data-stage-picker]');
  if (!picker) return;
  const buttons = [...picker.querySelectorAll('[data-stage]')];
  const cards = [...doc.querySelectorAll('[data-stages]')];
  const apply = (stage) => {
    buttons.forEach((button) => {
      button.setAttribute('aria-pressed', button.getAttribute('data-stage') === stage ? 'true' : 'false');
    });
    cards.forEach((card) => {
      const list = (card.getAttribute('data-stages') || '').split(/\s+/);
      const fits = list.includes(stage);
      card.classList.toggle('is-match', fits);
      const tag = card.querySelector('[data-card-stage]');
      if (tag) tag.textContent = fits ? `Fits ${NAMES[stage]}` : `Add at ${NAMES[list[0]]}`;
    });
  };
  buttons.forEach((button) => {
    button.addEventListener('click', () => apply(button.getAttribute('data-stage')));
  });
  const current = buttons.find((button) => button.getAttribute('aria-pressed') === 'true');
  if (current) apply(current.getAttribute('data-stage'));
}

function bootReveals(doc) {
  const nodes = [...doc.querySelectorAll('.reveal')];
  const motion = doc.documentElement.classList.contains('js-motion');
  if (!motion || typeof IntersectionObserver !== 'function') {
    nodes.forEach((node) => node.classList.add('is-in'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.15 });
  nodes.forEach((node) => observer.observe(node));
}

function bootCounts(doc) {
  const nodes = [...doc.querySelectorAll('[data-count]')];
  const motion = doc.documentElement.classList.contains('js-motion');
  if (!motion || typeof IntersectionObserver !== 'function') return;
  const tick = (node) => {
    const target = Number(node.getAttribute('data-count'));
    const decimals = Number(node.getAttribute('data-decimals') || 0);
    const suffix = node.getAttribute('data-suffix') || '';
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / 700);
      const value = target * (1 - (1 - t) ** 3);
      const shown = decimals ? value.toFixed(decimals) : String(Math.round(value));
      node.textContent = `${shown}${suffix}`;
      if (t < 1) requestAnimationFrame(frame);
    };
    node.textContent = `0${suffix}`;
    requestAnimationFrame(frame);
  };
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting || entry.target.dataset.counted) return;
      entry.target.dataset.counted = '1';
      tick(entry.target);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  nodes.forEach((node) => observer.observe(node));
}

function applyFacets(hero, state) {
  hero.querySelectorAll('[data-facet]').forEach((facet) => {
    facet.classList.toggle('is-on', Number(facet.getAttribute('data-facet')) < state.lit);
  });
  hero.querySelectorAll('[data-chip]').forEach((chip) => {
    chip.classList.toggle('is-on', Number(chip.getAttribute('data-chip')) < state.lit);
  });
  const swoosh = hero.querySelector('.gem-swoosh');
  const motto = hero.querySelector('.hero-motto');
  if (swoosh) swoosh.classList.toggle('is-on', state.swoosh);
  if (motto) motto.classList.toggle('is-on', state.motto);
}

export function bootGem(doc) {
  const hero = doc.querySelector('[data-hero-slot="v1-gem"]');
  if (!hero) return;
  const motion = doc.documentElement.classList.contains('js-motion');
  const services = [...hero.querySelectorAll('[data-svc]')];
  const depth = (p) => {
    hero.style.setProperty('--p', p.toFixed(4));
    // Picture alone, then one service at a time in the centre, then everything clears for the headline and gem.
    const start = 0.05, step = 0.16, end = start + step * services.length;
    services.forEach((li, i) => li.classList.toggle('is-on', p >= start + i * step && p < start + (i + 1) * step));
    hero.classList.toggle('is-final', p >= end);
  };
  if (!motion) {
    hero.classList.add('is-complete');
    services.forEach((li) => li.classList.add('is-on'));
    applyFacets(hero, { lit: 6, swoosh: true, motto: true });
    return;
  }
  const media = hero.querySelector('.hero-media');
  const track = doc.createElement('div');
  const pin = doc.createElement('div');
  track.className = 'valley-track';
  pin.className = 'valley-pin';
  media.before(track);
  track.append(pin);
  pin.append(media, hero.querySelector('.hero-services'));
  const layers = [...media.querySelectorAll('img')];
  const edge = layers.at(-1).cloneNode();
  edge.classList.add('valley-right');
  media.append(edge);
  const gem = hero.querySelector('.hero-gem');
  const gemTrack = doc.createElement('div');
  gemTrack.className = 'gem-track';
  gem.before(gemTrack);
  gemTrack.append(gem);
  const native = CSS.supports('animation-timeline:scroll(root)') && CSS.supports('animation-range:0px 262svh');
  let frame = 0, lastService, lastLit, mobile = false;
  const update = () => {
    frame = 0;
    const phone = view.innerWidth < 900;
    if (phone !== mobile) {
      mobile = phone;
      lastService = lastLit = undefined;
      if (phone) {
        hero.classList.remove('is-final');
      }
    }
    if (phone) {
      if (view.visualViewport?.scale > 1.01) return;
      const span = Math.max(1, track.offsetHeight - pin.offsetHeight);
      const p = Math.min(1, Math.max(0, view.scrollY / span));
      // 24svh of scenery, then 44svh per message. Keep zooming through release.
      if (!native) hero.style.setProperty('--p', Math.min(1, Math.max(0, view.scrollY / span * 244 / 262)).toFixed(5));
      const active = Math.min(services.length - 1, Math.floor((p * 244 - 24) / 44));
      const run = gemTrack.offsetHeight - gem.offsetHeight;
      const top = doc.querySelector('.site-header').offsetHeight;
      const progress = run > 1 ? (top - gemTrack.getBoundingClientRect().top) / run : 1;
      const state = facetState(progress / .8);
      if (state.lit !== lastLit) {
        applyFacets(hero, state);
        lastLit = state.lit;
      }
      if (active !== lastService) {
        services.forEach((li, i) => li.classList.toggle('is-on', i === active));
        lastService = active;
      }
      return;
    }
    const rect = hero.getBoundingClientRect();
    const scrollable = Math.max(1, hero.offsetHeight - (doc.defaultView || window).innerHeight);
    const passed = Math.min(Math.max(-rect.top, 0), scrollable);
    const p = passed / scrollable;
    applyFacets(hero, facetState(Math.min(1, Math.max(0, (p - 0.85) / 0.07))));
    depth(p);
  };
  const request = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const view = doc.defaultView || window;
  // Never pin a scene whose content would be trapped under the phone action bar.
  if (view.ResizeObserver) {
    const observer = new view.ResizeObserver(entries => {
      for (const {target} of entries) {
        const available = parseFloat(getComputedStyle(target).minHeight);
        target.parentElement.classList.toggle('read-through', view.innerWidth < 900 && target.offsetHeight > available + 1);
        request();
      }
    });
    doc.querySelectorAll('.story-media,.clip-stage,.hero-gem').forEach(el => observer.observe(el));
  }
  view.addEventListener('scroll', request, { passive: true });
  view.addEventListener('resize', request);
  view.visualViewport?.addEventListener('resize', request);
  Promise.all([...layers, edge].map(img => img.decode())).then(() => {
    hero.classList.add('valley-ready');
  }).catch(() => hero.classList.add('valley-fallback'));
  update();
}

// Section clips: the video frame follows the scroll (no autoplay). Reduced motion keeps the still poster.
export function clipProgress(top, height, view) {
  const p = (view - top) / (view + height);
  return Math.min(1, Math.max(0, p));
}

function bootClips(doc) {
  const view = doc.defaultView || window;
  const clips = [...doc.querySelectorAll('video[data-scrub]')];
  if (!clips.length || !doc.documentElement.classList.contains('js-motion')) return;
  let frame = 0;
  const update = () => {
    frame = 0;
    clips.forEach((v) => {
      const host = v.closest('.has-clip') || v;
      const r = host.getBoundingClientRect();
      if (r.bottom < 0 || r.top > view.innerHeight || !(v.duration > 0)) return;
      // Pinned (desktop): the clip runs while the section is held, then rests on its last frame.
      const phone = view.innerWidth < 900 && doc.body.classList.contains('page-home');
      const stage = host.querySelector('.clip-stage');
      const pinned = phone ? stage && !host.classList.contains('read-through') : r.height > view.innerHeight * 1.2;
      const p = pinned && phone ? Math.min(1, Math.max(0, (73-r.top)/Math.max(1,r.height-stage.offsetHeight)))
        : pinned ? Math.min(1, Math.max(0, -r.top / ((r.height - view.innerHeight) * 0.7))) : clipProgress(r.top, r.height, view.innerHeight);
      const t = p * (v.duration - 0.05);
      if (Math.abs(v.currentTime - t) > 0.03) v.currentTime = t;
    });
  };
  const request = () => { if (!frame) frame = requestAnimationFrame(update); };
  clips.forEach((v) => v.addEventListener('loadedmetadata', request));
  view.addEventListener('scroll', request, { passive: true });
  view.addEventListener('resize', request);
}

// Your own brain: the graph grows and brightens as it scrolls into view, and the feeds light up in turn.
export function brainProgress(top, height) {
  if (!(height > 0)) return 1;
  const p = (height - top) / (height * 0.7);
  return Math.min(1, Math.max(0, p));
}

function bootBrain(doc) {
  const figures = [...doc.querySelectorAll('[data-brain]')];
  if (!figures.length) return;
  const view = doc.defaultView || window;
  const paint = (fig, grow) => {
    fig.style.setProperty('--grow', grow.toFixed(3));
    fig.querySelectorAll('[data-feed]').forEach((li) => {
      li.classList.toggle('is-on', grow >= Number(li.getAttribute('data-feed')) / 4);
    });
  };
  if (!doc.documentElement.classList.contains('js-motion')) {
    figures.forEach((fig) => paint(fig, 1));
    return;
  }
  let frame = 0;
  const update = () => {
    frame = 0;
    figures.forEach((fig) => paint(fig, brainProgress(fig.getBoundingClientRect().top, view.innerHeight)));
  };
  const request = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  view.addEventListener('scroll', request, { passive: true });
  view.addEventListener('resize', request);
  update();
}

function bootTuesday(doc) {
  const root = doc.querySelector('[data-tuesday]');
  if (!root || typeof IntersectionObserver !== 'function') return;
  const clock = root.querySelector('[data-tuesday-clock]');
  const rows = [...root.querySelectorAll('[data-hour]')];
  if (!doc.documentElement.classList.contains('js-motion')) {
    if (clock && rows[0]) clock.textContent = rows[0].getAttribute('data-hour');
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (visible && clock) clock.textContent = visible.target.getAttribute('data-hour');
  }, { threshold: [0.45, 0.7] });
  rows.forEach((row) => observer.observe(row));
}

function bootRail(doc) {
  const rail = doc.querySelector('[data-rail]');
  if (!rail) return;
  const items = [...doc.querySelectorAll('[data-source]')];
  const countEl = rail.querySelector('[data-rail-count]');
  const totalEl = rail.querySelector('[data-rail-total]');
  if (totalEl) totalEl.textContent = String(items.length);
  if (!doc.documentElement.classList.contains('js-motion') || typeof IntersectionObserver !== 'function') {
    if (countEl) countEl.textContent = String(items.length);
    return;
  }
  const seen = new Set();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) seen.add(entry.target);
    });
    if (countEl) countEl.textContent = String(seen.size);
  }, { threshold: 0.45 });
  items.forEach((item) => observer.observe(item));
}

function readField(root, name) {
  const el = root.querySelector(`[data-field="${name}"]`);
  return el ? el.value : '';
}

export function bootCalcs(doc) {
  const paintLive = (root, name) => {
    const el = root.querySelector(`[data-field="${name}"]`);
    const live = root.querySelector(`[data-live="${name}"]`);
    if (el && live) live.textContent = el.value;
  };

  doc.querySelectorAll('[data-calc="leak"]').forEach((root) => {
    const render = () => {
      ['calls', 'miss', 'book', 'value'].forEach((name) => paintLive(root, name));
      const result = missedCallLeak({
        callsPerWeek: readField(root, 'calls'),
        missPercent: readField(root, 'miss'),
        bookPercent: readField(root, 'book'),
        jobValue: readField(root, 'value'),
      });
      const yearly = root.querySelector('[data-out="yearly"]');
      const monthly = root.querySelector('[data-out="monthly"]');
      const hint = root.querySelector('[data-hint]');
      const link = root.querySelector('[data-plan]');
      if (yearly) yearly.textContent = money(result.yearly);
      if (monthly) monthly.textContent = money(result.monthly);
      if (hint) {
        hint.hidden = !result.hint;
        hint.textContent = result.hint || '';
      }
      if (link) {
        const base = root.getAttribute('data-base') || '';
        link.setAttribute('href', `${base}free-audit/?need=missed-calls&leak=${result.yearly}`);
      }
    };
    root.addEventListener('input', render);
    render();
  });

  doc.querySelectorAll('[data-calc="hours"]').forEach((root) => {
    const render = () => {
      const names = ['calls', 'follow', 'schedule', 'quotes', 'paper', 'take', 'rate'];
      names.forEach((name) => paintLive(root, name));
      const result = hoursBack({
        parts: ['calls', 'follow', 'schedule', 'quotes', 'paper'].map((name) => readField(root, name)),
        takeoverPercent: readField(root, 'take'),
        hourlyValue: readField(root, 'rate'),
      });
      const weekly = root.querySelector('[data-out="weekly"]');
      const yearly = root.querySelector('[data-out="yearly"]');
      const dollars = root.querySelector('[data-out="dollars"]');
      const hint = root.querySelector('[data-hint]');
      const link = root.querySelector('[data-plan]');
      if (weekly) weekly.textContent = numText(result.weekly);
      if (yearly) yearly.textContent = numText(result.yearly);
      if (dollars) dollars.textContent = money(result.dollars);
      if (hint) {
        hint.hidden = !result.hint;
        hint.textContent = result.hint || '';
      }
      if (link) {
        const base = root.getAttribute('data-base') || '';
        link.setAttribute('href', `${base}free-audit/?need=hours&hours=${result.yearly}`);
      }
    };
    root.addEventListener('input', render);
    render();
  });
}

// Scroll story: each pinned scene gets its own progress (--p), the words fade in and out (--copy),
// and scene 1's phone buzzes while it is on screen.
export function storyState(p) {
  const copy = p < 0.12 ? p / 0.12 : p > 0.88 ? (1 - p) / 0.12 : 1;
  return { p, copy: Math.min(1, Math.max(0, copy)), ringing: p > 0.04 && p < 0.8 };
}

function bootStory(doc) {
  const scenes = Array.from(doc.querySelectorAll('[data-story-scene]'));
  if (!scenes.length) return;
  const view = doc.defaultView || window;
  const motion = doc.documentElement.classList.contains('js-motion');
  if (!motion) return;
  let frame = 0;
  const update = () => {
    frame = 0;
    scenes.forEach((scene) => {
      const rect = scene.getBoundingClientRect();
      const phone = view.innerWidth < 900;
      const scrollable = Math.max(1, scene.offsetHeight - (phone ? scene.firstElementChild.offsetHeight : view.innerHeight));
      const progress = phone && scene.classList.contains('read-through')
        ? (view.innerHeight - rect.top) / (view.innerHeight + rect.height)
        : ((phone ? 73 : 0)-rect.top) / scrollable;
      const s = storyState(Math.min(1, Math.max(0, progress)));
      scene.style.setProperty('--p', s.p.toFixed(4));
      scene.style.setProperty('--copy', s.copy.toFixed(3));
      scene.classList.toggle('is-ringing', s.ringing && rect.bottom > 0 && rect.top < view.innerHeight);
    });
  };
  const request = () => { if (!frame) frame = requestAnimationFrame(update); };
  view.addEventListener('scroll', request, { passive: true });
  view.addEventListener('resize', request);
  update();
}

export function boot(doc, config) {
  const view = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  if (view) view.__fgaiReady = true;
  bootNav(doc);
  bootStages(doc);
  bootReveals(doc);
  bootCounts(doc);
  bootGem(doc);
  bootStory(doc);
  bootBrain(doc);
  bootClips(doc);
  bootTuesday(doc);
  bootRail(doc);
  bootCalcs(doc);
  bootForms(doc, config || (view && view.FGAI_CONFIG) || {});
}

const hasDocument = typeof document !== 'undefined' && document.documentElement;
if (hasDocument && !globalThis.__FGAI_TEST) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot(document));
  else boot(document);
}
