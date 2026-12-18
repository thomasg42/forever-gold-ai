import { SITE, liveStats, shownWork, statById } from '../site.config.mjs';
import {
  aboutSchema,
  breadcrumbSchema,
  businessSchema,
  callLabel,
  contactSchema,
  ctaBand,
  faqSchema,
  serviceSchema,
  webSiteSchema,
} from './layout.mjs';
import {
  auditForm,
  bookLink,
  contactForm,
  faqList,
  flowList,
  homeHero,
  hoursCalc,
  leakCalc,
  numbersRail,
  pillarGrid,
  stagePicker,
  statCard,
  statGroup,
  swoosh,
  systemCard,
  tuesday,
} from './components.mjs';
import { CONSULT_FAQS, FAQ_TEASER, FAQS } from './faqs.mjs';
import { SYSTEM_COPY } from './systems-copy.mjs';
import { art, coverArt } from './art.mjs';

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function crumbs(ctx, items) {
  const lis = items.map((item, i) => (
    i === items.length - 1
      ? `<li aria-current="page">${esc(item.name)}</li>`
      : `<li><a href="${ctx.link(item.path)}">${esc(item.name)}</a></li>`
  )).join('');
  return `<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>${lis}</ol></nav>`;
}

function pageHead(kicker, h1, lead) {
  return `<header class="page-intro wrap"><p class="kicker">${esc(kicker)}</p><h1>${esc(h1)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</header>`;
}

function goldie(ctx) {
  const widget = ctx.SITE.goldie && ctx.SITE.goldie.widget;
  const agentId = widget && widget.agentId;
  const talk = agentId
    ? '<p>Tap to talk to Goldie, an AI receptionist built by Forever Gold AI. She can book a free call with Thomas. Her button sits at the bottom of every page on this site.</p>'
    : '<p>Goldie, our own AI receptionist, is coming to this page.</p>';
  return `<section id="talk-to-goldie" data-goldie-slot>
  <h2>Talk to Goldie</h2>
  ${talk}
  <div class="btn-row">
    <a class="btn btn-gold" href="${ctx.tel}">Call ${esc(ctx.SITE.phone.display)}</a>
    <a class="btn btn-ghost" href="${ctx.sms}">Text Thomas</a>
  </div>
</section>`;
}

const COVERS = [
  { id: 'invoices', title: 'Invoices and receipts', text: 'Every invoice and receipt in one place, tied to the job and the customer, instead of the truck, the inbox and a shoebox.' },
  { id: 'quotes', title: 'Quotes', text: 'Quotes drafted from your job notes and held for your approval before they go out.' },
  { id: 'customers', title: 'Customer records', text: 'One record per customer: what they asked for, what you quoted, what they paid. Nobody retypes a name.' },
  { id: 'calls', title: 'Calls and leads', text: 'Calls answered in your business name, every new lead followed up, and the record kept on the customer.' },
  { id: 'schedule', title: 'Scheduling and jobs', text: 'Bookings that check the slot before they confirm, with the job and the close-out in the same place.' },
  { id: 'crew', title: 'Crew and paperwork', text: 'Clock-ins, checklists, time sheets and signed agreements on a phone instead of a pile on the seat.', full: true },
  { id: 'numbers', title: 'The numbers', text: 'The numbers you choose to watch, on one screen, from the same records the rest of the business uses.' },
];

const STAKES = [
  'Quotes and invoices get written at night.',
  'Receipts ride around in the truck.',
  'Calls go to voicemail while you are on a job.',
  'Leads go cold before anyone calls back.',
  'Every new hire means explaining the business again.',
  'The numbers live in ten different tabs.',
];

function coversGrid({ full = false } = {}) {
  const cards = COVERS.filter((item) => full || !item.full).map((item) => `<article class="pillar frame reveal" data-cover="${item.id}"><div class="frame-inner">${coverArt(item.id)}<h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></div></article>`).join('');
  return `<div class="pillar-grid consult-grid">${cards}</div>`;
}

function stakes() {
  const items = STAKES.map((line) => `<li class="reveal">${esc(line)}</li>`).join('');
  return `<section class="section section-ivory" data-stakes>
  <div class="wrap">
    <p class="kicker">Sound familiar?</p>
    <h2>The business runs on your memory.</h2>
    <ul class="stakes-list">${items}</ul>
    <p class="stakes-turn reveal">None of that is a work ethic problem. It is a systems problem, and systems are what Thomas builds.</p>
  </div>
</section>`;
}

function guide(ctx, { more = true } = {}) {
  return `<div class="guide reveal" data-guide>
    <p class="kicker">Your AI consultant</p>
    <blockquote class="guide-quote"><p>Seven years as a restaurant general manager taught me a business runs on systems, not on how hard the owner works.</p></blockquote>
    <p class="guide-by">Thomas Gutierrez, founder of Forever Gold AI</p>
    <p>Thomas is an AI consultant in Bozeman, Montana. He comes into the business, finds what is holding it back, takes the pressure off the owner, and builds the systems himself. Everything is customized.</p>
    <p>He runs his own business on the same systems. If he has built it for himself, he can build it for you.</p>
    ${more ? `<p><a class="text-link" href="${ctx.link('about')}">Meet Thomas</a></p>` : ''}
  </div>`;
}

function ownAi(ctx) {
  return `<div class="own-ai reveal" data-own-ai>
    <p class="kicker">Tell it once</p>
    <h2>Your business gets its own AI.</h2>
    <p>Everything Thomas builds feeds one system that knows your services, your customers, your invoices and your numbers. It answers from what you approved. Anything it is unsure about comes to you.</p>
    <p>It grows with you. Add a service, a crew or a location and you tell it once. The next person you hire does not need the whole business explained from memory.</p>
    <p>Forever Gold AI keeps it running and upgrading as AI changes. It is not sealed on launch day.</p>
    <p><a class="text-link" href="${ctx.link('your-own-brain')}">Your own brain: everything in one place</a></p>
  </div>`;
}

function steps() {
  return `<ol class="flow consult-steps">
      <li class="reveal"><span><strong>Sit down.</strong> A free AI consultant audit looks at how calls, leads, scheduling, quotes and invoices move through your business today, and names the first three systems worth building.</span></li>
      <li class="reveal"><span><strong>Build.</strong> Thomas builds those systems around the way you already work, in the order that pays first.</span></li>
      <li class="reveal"><span><strong>Run it.</strong> Forever Gold AI keeps it running and upgrading. If something breaks, Thomas gets the alert. Change a script, a time or a rule any time you grow.</span></li>
    </ol>`;
}

function actionRow(ctx, auditHref) {
  return `<div class="btn-row">
      <a class="btn btn-gold" href="${ctx.tel}" aria-label="${callLabel(ctx)}" data-call-now>Call Now · ${esc(ctx.SITE.phone.display)}</a>
      <a class="btn btn-ghost" href="${auditHref || ctx.link('free-audit')}">Get my free AI consultant audit</a>
    </div>`;
}

// Your own brain (Thomas 2026-11-12): every receipt, invoice, photo and note from every phone and computer lands in one place
// that grows with the business. The picture is Thomas's own vault graph, recolored gold. It carries no readable labels.
const BRAIN_SCATTER = [
  'Receipts ride in the truck, the glovebox and a jacket pocket.',
  'Invoices sit in one inbox. Quotes sit in another.',
  'Job photos live on your phone, and on your crew’s phones.',
  'Notes are on a pad, in your texts, and in your head.',
  'The one person who knows where everything is, is you.',
];

const BRAIN_MOMENTS = [
  { id: 'invoices', title: 'Tax season', text: 'Your accountant asks for every receipt from last year. You either hand over one folder, or you lose a weekend to the truck, the inbox and the shoebox.' },
  { id: 'quotes', title: 'A customer pushes back', text: 'A customer says the job was never quoted that way. You pull up the quote, the photos and the signed agreement, or you argue from memory.' },
  { id: 'crew', title: 'A new hire starts', text: 'The new hire asks how you do it. The answer is already written down, or you explain the business again for the fifth time.' },
];

const BRAIN_HOLDS = [
  { id: 'invoices', title: 'Receipts and invoices', text: 'Snapped at the counter or saved from email, filed by job, customer and month.' },
  { id: 'customers', title: 'Customers', text: 'Who they are, what they asked for, what you quoted and what they paid.' },
  { id: 'documents', title: 'Agreements and paperwork', text: 'Signed agreements, permits and forms, next to the job they belong to.' },
  { id: 'photos', title: 'Job photos and notes', text: 'Before and after pictures and the notes from the job, where the next person can find them.' },
  { id: 'crew', title: 'How you do things', text: 'Your prices, steps and checklists, written once so nobody has to ask you twice.' },
  { id: 'numbers', title: 'The numbers', text: 'What came in and what went out, from the same records, ready when someone asks.' },
];

const BRAIN_ART = { invoices: 'invoice', quotes: 'quote', crew: 'crew', customers: 'customers', documents: 'documents', photos: 'jobsite', numbers: 'dashboard' };
const brainArt = (id) => art(BRAIN_ART[id]);

function brainFigure(ctx, { caption = true } = {}) {
  const src = (w) => ctx.asset(`img/brain-graph-${w}.webp`);
  const feeds = ['Your phone', 'Your computers', 'Your email'].map((label, i) => `<li data-feed="${i + 1}">${label}</li>`).join('');
  return `<figure class="brain-figure" data-brain>
    <ul class="brain-feeds" aria-label="Where things come in from">${feeds}</ul>
    <div class="brain-frame"><img src="${src(720)}" srcset="${src(720)} 720w, ${src(1200)} 1200w" sizes="(min-width: 900px) 520px, 92vw" width="1200" height="1200" loading="lazy" decoding="async" alt="Thomas Gutierrez's own business brain: gold dots, each one a note, file or picture, linked into clusters that grew as the business grew."></div>
    ${caption ? '<figcaption>This is Thomas’s own business brain. Every dot is a note, a file or a picture. Every line links two of them. Each cluster is a part of the business that grew as the work grew. Screenshot from November 2026, recolored in gold for this page.</figcaption>' : ''}
  </figure>`;
}

function brainHome(ctx) {
  return `<section class="section" data-brain-home>
  <div class="wrap brain-split">
    <div class="prose reveal">
      <p class="kicker">Your own brain</p>
      <h2>Everything in one place, from every device.</h2>
      <p>A receipt snapped on your phone, an invoice saved on the office computer, a note typed on the laptop. All of it lands in one brain that belongs to your business and grows with it.</p>
      <p>When tax season comes, or you need that one photo from last spring, you know exactly where it is. The more business you do, the more it holds, and the more you can build on top of it.</p>
      <p><a class="text-link" href="${ctx.link('your-own-brain')}">See how your own brain works</a></p>
    </div>
    ${brainFigure(ctx, { caption: false })}
  </div>
</section>`;
}

function brainPage(ctx) {
  const scatter = BRAIN_SCATTER.map((line) => `<li class="reveal">${esc(line)}</li>`).join('');
  const moments = BRAIN_MOMENTS.map((item) => `<article class="pillar frame reveal" data-moment="${item.id}"><div class="frame-inner">${brainArt(item.id)}<h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></div></article>`).join('');
  const holds = BRAIN_HOLDS.map((item) => `<article class="pillar frame reveal" data-holds="${item.id}"><div class="frame-inner">${brainArt(item.id)}<h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></div></article>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'your-own-brain', name: 'Your own brain' }])}
<section class="section brain-hero"><div class="wrap brain-split">
  <div>
    <p class="kicker">Your own brain</p>
    <h1>Your business, in one brain.</h1>
    <p class="lead">Every invoice, receipt, photo, note and customer record lands in one place, from your phone and every computer you work on. It grows with you. The more business you do, the more it knows.</p>
    ${actionRow(ctx)}
  </div>
  ${brainFigure(ctx)}
</div></section>
<section class="section section-ivory" data-brain-scatter><div class="wrap">
  <p class="kicker">Where is it right now?</p>
  <h2>Today your business lives in five places.</h2>
  <ul class="stakes-list">${scatter}</ul>
  <p class="stakes-turn reveal">That works until somebody asks for it.</p>
</div></section>
<section class="section" data-brain-moments><div class="wrap">
  <p class="kicker">The day someone asks</p>
  <h2>Three days every owner has.</h2>
  <div class="pillar-grid consult-grid">${moments}</div>
</div></section>
<section class="section section-ivory" data-brain-urgency><div class="wrap brain-split brain-urgency">
  <div class="prose reveal">
    <p class="kicker">Why start now</p>
    <h2>The pile only gets bigger.</h2>
    <p>Tax records are not a one-year problem. Every month the business runs on memory adds more paper to dig through later. Every month it runs on one brain, each receipt is filed the day it comes in.</p>
    <p>The filing date does not move. The receipts are either ready when it comes, or they are not.</p>
  </div>
  <div class="stat-grid reveal">${statGroup(['s7'])}</div>
</div></section>
<section class="section" data-brain-how><div class="wrap prose">
  <p class="kicker">How it works</p>
  <h2>Capture it. It lands in one place. Ask for it.</h2>
  <ol class="flow consult-steps">
    <li class="reveal"><span><strong>Capture it where you are.</strong> Snap the receipt at the counter, save the invoice on the office computer, forward the email. Nobody changes how they work.</span></li>
    <li class="reveal"><span><strong>It lands in one place.</strong> Your phone, your laptop and the office computer all feed the same brain, filed the same way every time: by customer, by job and by month.</span></li>
    <li class="reveal"><span><strong>Ask for it.</strong> When tax season comes, or you need that one photo, you know where it is. Your own AI can find it for you and answer from it.</span></li>
  </ol>
</div></section>
<section class="section section-ivory" data-brain-holds><div class="wrap">
  <p class="kicker">What goes in it</p>
  <h2>Everything only you know about.</h2>
  <div class="pillar-grid consult-grid">${holds}</div>
</div></section>
<section class="section" data-brain-grows><div class="wrap prose reveal">
  <p class="kicker">It grows with you</p>
  <h2>The more business you get, the more you can build.</h2>
  <p>On day one it holds this year’s receipts. A year in, it holds every customer, every job, every quote and every lesson the business learned.</p>
  <p>Everything else Thomas builds stands on it. A receptionist answers from it. Follow-up knows who the customer is. The numbers come from the same records you hand your accountant. A new location or a new crew is added once, and the brain knows.</p>
</div></section>
<section class="section section-ivory" data-brain-proof><div class="wrap prose reveal">
  <p class="kicker">We run on it</p>
  <h2>The picture on this page is Thomas’s.</h2>
  <p>Client work, invoices, receipts, scripts, every build and every lesson live in one brain that Thomas uses from his phone and his computers. Forever Gold AI runs on it every day.</p>
  <p>If he has built it for himself, he can build it for you, around the tools you already use.</p>
  ${actionRow(ctx)}
</div></section>
${ctaBand(ctx, { title: 'Get the business out of your head.', href: ctx.link('free-audit'), lead: 'The free audit starts with where your receipts, invoices and records live today.' })}`;
}

function brainSchema(ctx) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Your own business brain',
    serviceType: 'Business records and knowledge system',
    description: DESCRIPTIONS.brain,
    provider: { '@id': ctx.abs('#business') },
  };
}

// Scroll story (2026-12-16): four AI-made scenes, layered and scrubbed by scroll. Ends on the video slot.
const STORY = [
  { n: '01', alt: 'A mechanic on a creeper under the back of his pickup at golden hour while a phone lights up on the open tailgate', kicker: 'The call you miss', h: 'The phone rings while your hands are full.', p: 'Under a truck, on a roof, behind the counter. That caller is a job, and you cannot stop to answer.', phone: true },
  { n: '02', alt: 'A phone glowing gold on a tailgate while a mechanic keeps working under an open hood', kicker: 'It gets answered', h: 'Your phone gets answered anyway.', p: 'An AI voice receptionist picks up the calls you cannot, books them into your calendar, and hands off to you when a person is needed.' },
  { n: '03', alt: 'A mechanic wiping his hands beside a finished pickup at dusk, porch light on behind him', kicker: 'The follow-up goes out', h: 'Leads get followed up. Jobs get invoiced.', p: 'New leads get a call back first, then a text and an email. The job gets clocked and invoiced from your phone.' },
  { n: '04', alt: 'The same owner laughing at dinner with his family, his phone left on the table', kicker: 'You get your evening back', h: 'One system that remembers your business.', p: 'So you stop carrying it home.' },
];

function story(ctx) {
  const src = (n, w) => ctx.asset(`img/story-${n}-${w}.webp`);
  const scenes = STORY.map((s, i) => `<div class="story-scene" data-story-scene="${i}">
    <div class="story-media">
      <div class="story-frame">
        <img src="${src(s.n, 1600)}" srcset="${src(s.n, 900)} 900w, ${src(s.n, 1600)} 1600w" sizes="100vw" alt="${s.alt}" width="1600" height="893" loading="${i ? 'lazy' : 'eager'}" decoding="async">
        ${s.phone ? `<div class="story-call" aria-hidden="true"><span class="story-ring"></span><span class="story-callcard"><span class="story-dot"></span>Incoming call</span></div>` : ''}
      </div>
      <div class="story-copy">
        <p class="kicker">${String(i + 1).padStart(2, '0')} · ${s.kicker}</p>
        <h2>${s.h}</h2>
        <p>${s.p}</p>
      </div>
    </div>
  </div>`).join('\n  ');
  return `<section class="story" data-story aria-label="What Forever Gold AI builds, in four scenes">
  ${scenes}
  <div class="story-finale" data-story-finale>
    <div class="wrap prose">
      <p class="kicker">05 · Built the same way</p>
      <h2>This page is the demo.</h2>
      <p>The 3D scroll you moved through, and every picture in it, are the website and ad work Thomas builds for your business. The scenes are AI-made illustrations, not photos of a client.</p>
      <div class="story-video" data-video-slot hidden></div>
      <div class="btn-row">
        <a class="btn btn-gold" href="${ctx.tel}" aria-label="Call Now, ${ctx.SITE.name} at ${ctx.SITE.phone.display}" data-call-now>Call Now · ${ctx.SITE.phone.display}</a>
        <a class="btn btn-ghost" href="${ctx.link('free-audit')}">Get my free AI consultant audit</a>
      </div>
    </div>
  </div>
</section>`;
}

function home(ctx) {
  const cards = ctx.SITE.systems.map((system) => systemCard(ctx, system)).join('');
  return `${homeHero(ctx)}
${story(ctx)}
${stakes()}
<section class="section">
  <div class="wrap">
    <p class="kicker">The cost of doing it by hand</p>
    <h2>Three numbers, from three sources.</h2>
    <p>These measure different things. Read them side by side on <a href="${ctx.link('the-numbers')}">The Numbers</a>.</p>
    <div class="stat-grid reveal">${statGroup(ctx.SITE.homeStatIds)}</div>
  </div>
</section>
<section class="section section-ivory">
  <div class="wrap prose">${guide(ctx)}</div>
</section>
<section class="section" data-covers>
  <div class="wrap">
    <p class="kicker">What AI consulting covers</p>
    <h2>The back office only you know about.</h2>
    <p class="lead">Most of the business lives in your head and a few tabs. Thomas puts it on one system that grows with you.</p>
    ${coversGrid()}
    <p><a class="text-link" href="${ctx.link('consulting')}">How AI consulting works</a></p>
  </div>
</section>
<section class="section section-ivory">
  <div class="wrap prose">${ownAi(ctx)}</div>
</section>
${brainHome(ctx)}
${swoosh()}
${tuesday(ctx)}
<section class="section" data-tuesday-action>
  <div class="wrap prose reveal">
    <h2>Want the second Tuesday?</h2>
    <p>It starts with one conversation about how your week runs today.</p>
    ${actionRow(ctx)}
  </div>
</section>
<section class="section section-ivory" data-plan>
  <div class="wrap prose">
    <p class="kicker">How it works</p>
    <h2>Sit down. Build. Run it.</h2>
    ${steps()}
  </div>
</section>
${swoosh()}
<section class="section">
  <div class="wrap">
    <p class="kicker">What gets built</p>
    <h2>Eight systems. One business.</h2>
    ${stagePicker(ctx)}
    <div class="card-grid">${cards}</div>
  </div>
</section>
<section class="section section-ivory">
  <div class="wrap">
    <h2>Adjustable. Fixable. Flexible. Customizable.</h2>
    ${pillarGrid(ctx)}
  </div>
</section>
<section class="section">
  <div class="wrap prose">
    <h2>We run our own business on it.</h2>
    <p>Gold Mobile Mechanic is owned by Forever Gold AI and runs on these systems. The site takes a booking. Ask Ken handles voice triage. The job and invoice app closes the work.</p>
    <p><a class="text-link" href="${ctx.link('work')}">See it working</a></p>
  </div>
</section>
<section class="section section-ivory"><div class="wrap">${leakCalc(ctx)}</div></section>
<section class="section">
  <div class="wrap">
    <h2>Questions owners ask</h2>
    ${faqList(FAQ_TEASER)}
    <p><a class="text-link" href="${ctx.link('faq')}">All questions</a></p>
  </div>
</section>
${ctaBand(ctx, { title: 'Sit down with an AI consultant.', href: ctx.link('free-audit'), lead: 'Free audit. Real answers. No pressure.' })}`;
}

function consultingPage(ctx) {
  const who = ctx.SITE.audiences.map((name) => `<li>${esc(name)}</li>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'consulting', name: 'AI consulting' }])}
<header class="page-intro wrap">
  <p class="kicker">AI consulting</p>
  <h1>The back office only you know about.</h1>
  <p class="lead">Invoices, receipts, customer notes, who still owes a call. Most of it lives in your head. Thomas Gutierrez is an AI consultant who puts it on one system, so the business stops running on your memory.</p>
  ${actionRow(ctx)}
  <p class="reassure">Free audit. Real answers. No pressure.</p>
</header>
<section class="section section-ivory"><div class="wrap prose reveal">
  <h2>What holds a business back</h2>
  <p>It is rarely the work. It is the bookkeeping that does not talk to the rest of the business. The receipt in the truck. The quote you meant to send. The customer who called twice and got two different answers.</p>
  <p>Things fall through the cracks because the only place they all meet is you. Every new hire, every new tool and every busy week means explaining the business again.</p>
  <p>An AI consultant fixes the system, not the people. Thomas comes in, finds what is holding the business back, and cleans it up.</p>
</div></section>
<section class="section" data-covers><div class="wrap">
  <p class="kicker">What AI consulting covers</p>
  <h2>Seven piles of work. One system.</h2>
  ${coversGrid({ full: true })}
</div></section>
<section class="section section-ivory" data-plan><div class="wrap prose">
  <p class="kicker">How it works</p>
  <h2>Sit down. Map and build. Run it.</h2>
  <ol class="flow consult-steps">
    <li class="reveal"><span><strong>Sit down.</strong> A free AI consultant audit looks at how calls, leads, scheduling, quotes and invoices move through your business today. Thomas shows what AI can do for a business like yours right now and names the first three systems worth building.</span></li>
    <li class="reveal"><span><strong>Map and build.</strong> Thomas maps how a call becomes a job, a job becomes an invoice, and an invoice becomes a paid week. He finds where things fall through, cleans it up, and builds in the order that pays first, around the tools you already use.</span></li>
    <li class="reveal"><span><strong>Run it.</strong> Everything connects into one system that remembers the business. Forever Gold AI keeps it running and upgrading. If something breaks, Thomas gets the alert and fixes it.</span></li>
  </ol>
  ${actionRow(ctx)}
</div></section>
<section class="section"><div class="wrap prose">${ownAi(ctx)}</div></section>
<section class="section section-ivory" data-subscriptions><div class="wrap prose reveal">
  <h2>Stop paying for tools that each do one piece.</h2>
  <p>If you pay a stack of monthly subscriptions for tools that each do one piece, Thomas can rebuild some of those platforms around your business. It is customized, on your terms, and not at the mercy of someone else's price changes.</p>
  <p>Ask about it in the free audit.</p>
</div></section>
<section class="section"><div class="wrap">
  <h2>Who it is for</h2>
  <p class="lead">Owners who are still the bottleneck in their own business. If a missed call is a lost job, start here.</p>
  <ul class="chip-list chip-dark">${who}</ul>
</div></section>
<section class="section section-ivory"><div class="wrap prose">${guide(ctx)}</div></section>
<section class="section"><div class="wrap">
  <h2>Questions owners ask about AI consulting</h2>
  ${faqList(CONSULT_FAQS)}
  <p><a class="text-link" href="${ctx.link('faq')}">All questions</a></p>
</div></section>
${ctaBand(ctx, { title: 'Sit down with an AI consultant. Free.', href: ctx.link('free-audit'), lead: 'Call now, or request the free audit.' })}`;
}

function systemsHub(ctx) {
  const cards = ctx.SITE.systems.map((system) => systemCard(ctx, system)).join('');
  const who = ctx.SITE.audiences.map((name) => `<li>${esc(name)}</li>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'systems', name: 'Systems' }])}
${pageHead('Systems', 'AI systems for the work you already do', 'Each system answers one pile of work. Start with one and add the next when the business grows. The free audit names which comes first.')}
<section class="section"><div class="wrap card-grid">${cards}</div></section>
<section class="section section-ivory"><div class="wrap"><h2>Who it is for</h2><ul class="chip-list">${who}</ul></div></section>
${ctaBand(ctx, { title: 'Not sure which system comes first?', href: ctx.link('free-audit'), lead: 'The audit looks at your calls, leads, schedule, quotes, and invoices.' })}`;
}

function systemPage(ctx, system) {
  const copy = SYSTEM_COPY[system.id];
  const stats = (system.statIds || []).map((id) => statCard(statById(id))).join('');
  const trail = [
    { path: '', name: 'Home' },
    { path: 'systems', name: 'Systems' },
    { path: `systems/${system.id}`, name: system.nav },
  ];
  return `${crumbs(ctx, trail)}
<article class="section section-ivory">
  <div class="wrap prose">
    <p class="kicker">${esc(system.nav)}</p>
    <h1>${esc(system.h1)}</h1>
    <div data-system-copy>
      ${copy.problem}
      ${stats}
      ${flowList(system.steps)}
      ${copy.rest}
    </div>
    ${system.id === 'ai-operations' ? `<p class="consult-link">Want the whole picture first? <a href="${ctx.link('consulting')}">AI consulting</a> starts with the map and ends with one system that remembers the business, at any stage.</p>` : ''}
    ${system.goldie ? goldie(ctx) : ''}
  </div>
</article>
${ctaBand(ctx, { title: 'Want this in your business?', href: `${ctx.link('free-audit')}?need=${system.id}`, lead: 'Tell us what hurts. We will show you the first systems worth building.' })}`;
}

function stagesPage(ctx) {
  const blocks = [
    ['start', 'Start', 'Only you', 'You answer the phone, write the quotes, and send the invoices yourself. The business moves when you move.', 'Calls go to voicemail while you are on a job. Leads sit until evening.', 'AI receptionist, Speed-to-Lead, and a website.', 'Those three keep the front door covered, so a crew can be added without you still catching every call.'],
    ['grow', 'Grow', 'A crew', 'People are on jobs, and you are still the one booking, invoicing, and checking the schedule.', 'Two people get offered the same slot. Invoices wait until night.', 'Booking, job to invoice, and team apps, on top of the Start systems.', 'The day has a calendar and a close-out, so another crew can follow the same pattern.'],
    ['scale', 'Scale', 'Crews or locations', 'More than one crew, or more than one place, and the numbers live in separate tabs.', 'Paperwork piles up. Nobody can see the week on one screen.', 'Documents, AI operations, and a custom assistant, on top of what you already run.', 'The same checks and alerts cover the next location. You are not rebuilding the company by hand.'],
  ].map(([id, title, who, signs, breaks, first, easier]) => `<article class="stage-block" id="${id}">
    <h2>${title}</h2>
    <p class="kicker">${who}</p>
    <h3>Signs you are here</h3><p>${signs}</p>
    <h3>What breaks first</h3><p>${breaks}</p>
    <h3>What to build first</h3><p>${first}</p>
    <h3>Why the next stage gets easier</h3><p>${easier}</p>
  </article>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'stages', name: 'Stages' }])}
${pageHead('Stages', 'Succeed at any stage.', 'Start, Grow, and Scale are a sequence. Build the front door before you build the dashboard.')}
<section class="section"><div class="wrap prose">${blocks}</div></section>
${ctaBand(ctx, { title: 'Which stage are you in?', href: ctx.link('free-audit'), lead: 'The audit names the stage and the first three systems.' })}`;
}

function numbersPage(ctx) {
  const cards = liveStats().map((stat) => statCard(stat, { rail: true })).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'the-numbers', name: 'The Numbers' }])}
${pageHead('The Numbers', 'Research you can check.', 'Every figure on this page has a source, a date, and a link.')}
<section class="section numbers-layout">
  ${numbersRail(ctx)}
  <div class="wrap stat-stack">${cards}</div>
</section>
<section class="section section-ivory"><div class="wrap">${leakCalc(ctx)}${hoursCalc(ctx)}</div></section>
<section class="section"><div class="wrap prose">
  <h2>How to read these numbers</h2>
  <p>The Census figure and the Thryv figure measure different things. One counts production use across U.S. firms. The other counts any use among surveyed small businesses. Read them side by side. Do not fold them into one number.</p>
  <p>The callback figures come from one vendor's customers. They describe missed calls in that set.</p>
  <p>The IRS figure is a rule, not a survey. It is the usual floor for how long business tax records should be kept.</p>
</div></section>
${ctaBand(ctx, { title: 'Want your own numbers looked at?', href: ctx.link('free-audit'), lead: 'The free audit starts from your calls, leads and invoices.' })}`;
}

function goldPage(ctx) {
  const blocks = [
    ['Type it once', 'A name and a phone number entered on a form should not be typed again into the calendar, the text, and the invoice. The fact moves.'],
    ['Checks before it acts', 'A booking checks that the time is still open before it confirms. A form checks the phone number before it treats the request as ready. Double bookings get blocked by that second look.'],
    ['Every failure raises a flag', 'When a workflow fails, Thomas gets an email. A quiet failure is the thing we treat as a defect.'],
    ['A human where it matters', 'Invoices, document drafts, and messages that state a fact stay drafts until a person approves them.'],
    ['Fallbacks', 'A new lead gets a call, then a text, then an email. If one channel misses, the next one still runs, and you still get the record.'],
    ['Changes any time', 'A script, a time, or a rule can change when you grow. The system is not sealed on launch day.'],
  ].map(([title, text]) => `<article class="gold-block"><h2>${esc(title)}</h2><p>${esc(text)}</p></article>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'gold-standard', name: 'Gold Standard' }])}
${pageHead('Gold Standard', 'How mistakes get taken out.', 'The standard is what happens before a mistake reaches a customer, and what happens after something fails.')}
<section class="section section-ivory"><div class="wrap prose">${blocks}</div></section>
${ctaBand(ctx, { title: 'Want this standard on your tools?', href: ctx.link('free-audit'), lead: 'We will show you where a check, a draft, or an alert belongs.' })}`;
}

function workPage(ctx) {
  const items = shownWork();
  const card = (item) => `<article class="work-card frame reveal" data-work="${esc(item.id)}"><div class="frame-inner">
    ${art(item.art)}
    <p class="work-status${item.status === 'Live' ? ' is-live' : ''}" data-status>${esc(item.status)}</p>
    <h3>${esc(item.title)}</h3>
    <p>${esc(item.text)}</p>
    ${item.detail ? `<p class="work-detail">${esc(item.detail)}</p>` : ''}
    <p class="work-url">${esc(item.url.replace(/^https:\/\//, '').replace(/\/$/, ''))}</p>
    <p class="card-action"><a class="btn btn-gold" href="${esc(item.url)}" target="_blank" rel="noopener">Open ${esc(item.title)}</a></p>
  </div></article>`;
  const group = (id) => items.filter((item) => item.group === id).map(card).join('');
  const own = group('own');
  const demos = group('demo');
  const clients = group('client');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'work', name: 'Work' }])}
${pageHead('Work', 'See it working.', 'Open any of these on your phone. Each card says plainly whether it is live or a demo. Demos run on sample data, and some are still being finished.')}
<section class="section"><div class="wrap">
  <p class="kicker">Our own business</p>
  <h2>Gold Mobile Mechanic</h2>
  <p class="lead">Forever Gold AI owns a mobile mechanic business and builds on it first. If it works there, it gets built for you.</p>
  <div class="card-grid">${own}</div>
</div></section>
<section class="section section-ivory"><div class="wrap">
  <p class="kicker">Demos and tools</p>
  <h2>Try the demos.</h2>
  <p class="lead">These show how a system works. They use made-up people and sample data, not real customers.</p>
  <div class="card-grid">${demos}</div>
</div></section>
${clients ? `<section class="section"><div class="wrap">
  <p class="kicker">Client websites</p>
  <h2>Live for real businesses.</h2>
  <div class="card-grid">${clients}</div>
</div></section>` : ''}
${ctaBand(ctx, { title: 'Want this working in your business?', href: ctx.link('free-audit'), lead: 'Tell us what hurts. We will show you the first systems worth building.' })}`;
}

// Thomas's own story, in his order (2026-11-12). No employer, client or prospect is named.
const ABOUT_STORY = [
  {
    kicker: 'Where it started',
    art: 'crew',
    title: 'Seven years running a restaurant.',
    text: [
      'Thomas Gutierrez spent seven years as a restaurant general manager, and he built the systems that kept it running: how a shift opens and closes, how a new hire learns the job, how nothing gets missed on a busy night.',
      'Then the boss wanted to keep running it the old way, and the old way made the work harder than it needed to be. Thomas was not okay with that, so he stepped down.',
    ],
  },
  {
    kicker: 'Forever Gold AI',
    art: 'followup',
    title: 'An AI consultant in Bozeman, Montana.',
    text: [
      'He started Forever Gold AI to help other owners. Talking with them, he kept hearing the same thing: they want the modern tools, but nobody has shown them how to bring AI into the business they already run.',
      'It was a slow start. He took it one owner at a time, and he kept building.',
    ],
  },
  {
    kicker: 'He built his own first',
    art: 'mechanic',
    title: 'A mechanic business with no paper.',
    text: [
      'Thomas has always been good with cars, so he started Gold Mobile Mechanic, a mechanic business Forever Gold AI owns, and built it to run without paper. Customers can look up their invoices and the work done on their vehicle online, so nothing gets lost. Online payment is the next piece.',
      'Paper gets lost, misplaced and never entered, and it makes more work than the job itself. In 2026, Thomas does not believe a business should run on paper.',
    ],
  },
  {
    kicker: 'A memory that grows',
    art: 'customers',
    title: 'Tell it once. It remembers.',
    text: [
      'Everything Thomas does goes into one memory base that works on every device he uses. It remembers each customer, each job and each decision, and it keeps growing as the business grows.',
      'It fits him because it was built around his own work. That is why he started building the same thing for other owners, customized to each of them.',
    ],
  },
  {
    kicker: 'What it looks like',
    art: 'jobsite',
    title: 'One job. Everyone on the same page.',
    text: [
      'For a construction business, Thomas built a jobsite demo. Every job gets one folder: photos, the quote, change orders, invoices and receipts. A second copy is kept safe, and the bookkeeper sees the same files. It is a demo with sample data, not a live client system.',
      'He also studies apps that already work well, has his AI agents walk through every screen, and rebuilds the useful parts around your business. You get tools that fit how you work, instead of a stack of subscriptions that each do one piece.',
    ],
    link: { slug: 'work', text: 'See the demos' },
  },
];

function aboutPage(ctx) {
  const photo = ctx.SITE.photos.thomas
    ? `<img src="${ctx.asset(ctx.SITE.photos.thomas)}" alt="Thomas Gutierrez" width="800" height="1000">`
    : '';
  const socials = ctx.SITE.socials.map((item) => `<li><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.name)}</a></li>`).join('');
  const chapters = ABOUT_STORY.map((part, i) => `<section class="section${i % 2 ? '' : ' section-ivory'}" data-chapter="${i + 1}"><div class="wrap chapter reveal">
  <div class="chapter-art frame"><div class="frame-inner">${art(part.art)}</div></div>
  <div class="prose">
  <p class="kicker">${esc(part.kicker)}</p>
  <h2>${esc(part.title)}</h2>
  ${part.text.map((line) => `<p>${esc(line)}</p>`).join('\n  ')}
  ${part.link ? `<p><a class="text-link" href="${ctx.link(part.link.slug)}">${esc(part.link.text)}</a></p>` : ''}
  </div>
</div></section>`).join('\n');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'about', name: 'About' }])}
<header class="page-intro wrap about-grid">
  <div>
    <p class="kicker">About</p>
    <h1>Thomas Gutierrez, AI consultant</h1>
    <blockquote class="guide-quote"><p>Seven years as a restaurant general manager taught me a business runs on systems, not on how hard the owner works.</p></blockquote>
    <p class="lead">The founder of Forever Gold AI, and the person who comes into your business.</p>
    ${actionRow(ctx)}
  </div>
  ${photo}
</header>
${chapters}
<section class="section"><div class="wrap prose">
  <p>Built in Montana. Working with businesses anywhere. Meetings are in person or on Google Meet.</p>
  <ul class="link-list">${socials}</ul>
</div></section>
${ctaBand(ctx, { title: 'Talk with Thomas.', href: ctx.link('free-audit'), lead: 'Free AI consultant audit, or a free 15-minute call.' })}`;
}

// Form first (Thomas 2026-11-12): the form sits right under a short heading and a Call Now button. The why comes after.
function auditPage(ctx) {
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'free-audit', name: 'Free AI consultant audit' }])}
<header class="page-intro wrap audit-intro">
  <p class="kicker">Free AI consultant audit</p>
  <h1>Free audit.</h1>
  <p class="lead">Leave your name, email and phone. Thomas calls you back. Rather talk now? Call.</p>
  <div class="btn-row">
    <a class="btn btn-gold" href="${ctx.tel}" aria-label="${callLabel(ctx)}" data-call-now>Call Now · ${esc(ctx.SITE.phone.display)}</a>
  </div>
</header>
<section class="section audit-form-section" id="audit-form"><div class="wrap form-layout">
  <div>
    <h2>Where should Thomas reach you?</h2>
    ${auditForm(ctx)}
  </div>
  <aside class="form-aside">
    <p>Rather talk to the AI consultant now?</p>
    <p><a class="btn btn-gold" href="${ctx.tel}" aria-label="${callLabel(ctx)}" data-call-now>Call Now · ${esc(ctx.SITE.phone.display)}</a></p>
    <p><a class="btn btn-ghost" href="${ctx.sms}">Text Thomas</a></p>
    <p>${bookLink(ctx)}</p>
  </aside>
</div></section>
<section class="section section-ivory"><div class="wrap">
  <div class="reveal">
    <p class="kicker">Why owners ask for it</p>
    <h2>You keep hearing AI can run half your office. Nobody has shown you which half.</h2>
    <p>AI changes every month. Thomas Gutierrez is an AI consultant based in Bozeman, Montana. He builds AI operations and AI systems, and he runs his own business on them.</p>
  </div>
  <div class="reveal">
    <h2>What the AI consultant looks at</h2>
    <ol class="flow">
      <li><span>How calls, leads, scheduling, quotes and invoices move through your business today.</span></li>
      <li><span>What AI tools can do for a business like yours right now.</span></li>
      <li><span>The first three systems worth building.</span></li>
    </ol>
  </div>
</div></section>`;
}

function contactPage(ctx) {
  const socials = ctx.SITE.socials.map((item) => `<li><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.name)}</a></li>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'contact', name: 'Contact' }])}
${pageHead('Contact', 'Call, text, or book a free call.', 'The fastest way to reach Thomas is to call. If he is with a client, text and he will get back to you.')}
<section class="section"><div class="wrap contact-grid">
  <div>
    <p><a class="btn btn-gold" href="${ctx.tel}" aria-label="${callLabel(ctx)}" data-call-now>Call Now · ${esc(ctx.SITE.phone.display)}</a></p>
    <p><a class="btn btn-ghost" href="${ctx.sms}">Text Thomas</a></p>
    <p>${bookLink(ctx)}</p>
    <ul class="link-list">${socials}</ul>
  </div>
  ${contactForm(ctx)}
</div></section>`;
}

function faqPage(ctx) {
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'faq', name: 'FAQ' }])}
${pageHead('FAQ', 'Questions owners ask', 'Straight answers on AI consulting, the systems, cost, timing, and working outside Montana.')}
<section class="section section-ivory"><div class="wrap">
  <h2>About AI consulting</h2>
  ${faqList(CONSULT_FAQS)}
  <h2>About the systems</h2>
  ${faqList(FAQS)}
</div></section>
${ctaBand(ctx, { title: 'Still deciding?', href: ctx.link('free-audit'), lead: 'The audit is free. The call is free.' })}`;
}

function privacyPage(ctx) {
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'privacy', name: 'Privacy' }])}
${pageHead('Privacy', 'Privacy', 'What the forms collect, why we ask, and how text messages work.')}
<section class="section"><div class="wrap prose">
  <h2>What the forms collect</h2>
  <p>The free audit form and the contact form ask for your name and phone number. Email, business name, industry, team size, and notes are there so we can answer the request you sent.</p>
  <h2>Text messages</h2>
  <p>If you check the box, Forever Gold AI may text you about that request. Message frequency varies. Msg &amp; data rates may apply. Reply STOP to opt out. Reply HELP for help.</p>
  <p>We do not sell or share your mobile number or text-message consent with third parties or affiliates for marketing.</p>
  <h2>Ads and measurement</h2>
  <p>This site uses the Meta Pixel so we can see which Facebook and Instagram ads bring visitors and requests. It records page visits, and whether a form was sent or a call, text, or booking link was tapped. We do not add your form answers to what it sends. Meta may set cookies under its own data policy. You can limit ad tracking in your Facebook and Instagram ad settings or block cookies in your browser.</p>
  <h2>Talking to Goldie</h2>
  <p>Goldie is Forever Gold AI's AI voice assistant. She runs on ElevenLabs. If you tap her button and talk, your voice is processed and the conversation is recorded and transcribed so Thomas gets a summary. If you book a meeting, your name, email and phone number go to Thomas's calendar and email. Please do not share payment details or other sensitive information with her.</p>
  <h2>Our Pinterest tool</h2>
  <p>Forever Gold Prints Autoposter is our own tool for promoting the Forever Gold Prints Etsy shop on Pinterest. It connects only to our own Pinterest business account, after the account owner approves it on Pinterest. It never connects to anyone else's account.</p>
  <p>It asks Pinterest for four permissions: to see and create boards, and to see and create Pins. It uses them to keep one public board, "Forever Gold Prints", and to post Pins of our own artwork with our titles, descriptions and links to our Etsy listings.</p>
  <p>It keeps the access and refresh tokens Pinterest issues, the board's name and ID, and a log of the Pins it posted so it never posts the same one twice. These stay in private files on our own computer and our private server. We never sell or share them. The tool does not collect anything about people who see, save or click our Pins.</p>
  <p>The account owner can remove the tool's access at any time in Pinterest's settings. When the connection ends, we delete the stored tokens.</p>
  <h2>How to reach Thomas</h2>
  <p>Call or text <a href="${ctx.tel}">${esc(ctx.SITE.phone.display)}</a>. You can also use the contact form on this site.</p>
  <p><a href="${ctx.link('sms-terms')}">SMS terms</a></p>
</div></section>`;
}

function smsPage(ctx) {
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: 'sms-terms', name: 'SMS Terms' }])}
${pageHead('SMS terms', 'Text message terms', 'Who texts, what the texts are about, and how to stop them.')}
<section class="section"><div class="wrap prose">
  <p>Forever Gold AI texts people who asked to be texted about their audit request, their call request, or their contact message.</p>
  <p>Messages are about that request: scheduling a call, a follow-up, or a question we need answered. Message frequency varies.</p>
  <p>Msg &amp; data rates may apply. Reply STOP to opt out. Reply HELP for help.</p>
  <p>We do not sell or share your mobile number or text-message consent with third parties or affiliates for marketing.</p>
  <p>Read the <a href="${ctx.link('privacy')}">privacy policy</a>. Call or text <a href="${ctx.tel}">${esc(ctx.SITE.phone.display)}</a>.</p>
</div></section>`;
}

function missing(ctx) {
  return `<section class="section miss"><div class="wrap">
  <h1>This page moved on. Your business doesn't have to.</h1>
  <div class="btn-row">
    <a class="btn btn-gold" href="${ctx.link('')}">Home</a>
    <a class="btn btn-ghost" href="${ctx.link('systems')}">Systems</a>
    <a class="btn btn-ghost" href="${ctx.link('free-audit')}">Free audit</a>
    <a class="btn btn-gold" href="${ctx.tel}" aria-label="${callLabel(ctx)}" data-call-now>Call Now · ${esc(ctx.SITE.phone.display)}</a>
    <a class="text-link" href="${ctx.sms}">Text Thomas</a>
  </div>
</div></section>`;
}

function localPage(ctx, { slug, crumb, kicker, h1, lead, places, why }) {
  const who = ctx.SITE.audiences.map((name) => `<li>${esc(name)}</li>`).join('');
  const towns = places.map((name) => `<li>${esc(name)}</li>`).join('');
  return `${crumbs(ctx, [{ path: '', name: 'Home' }, { path: slug, name: crumb }])}
<header class="page-intro wrap">
  <p class="kicker">${esc(kicker)}</p>
  <h1>${esc(h1)}</h1>
  <p class="lead">${esc(lead)}</p>
  ${actionRow(ctx)}
  <p class="reassure">Free audit. Real answers. No pressure.</p>
</header>
<section class="section section-ivory"><div class="wrap prose reveal">
  <h2>${esc(why.title)}</h2>
  ${why.paras.map((t) => `<p>${esc(t)}</p>`).join('')}
</div></section>
<section class="section" data-covers><div class="wrap">
  <p class="kicker">What AI consulting covers</p>
  <h2>Seven piles of work. One system.</h2>
  ${coversGrid({ full: true })}
  <p><a class="text-link" href="${ctx.link('consulting')}">How AI consulting works</a></p>
</div></section>
<section class="section section-ivory"><div class="wrap">
  <h2>Where Thomas works</h2>
  <p class="lead">In person across the area below. Anywhere else in the country by phone and video.</p>
  <ul class="chip-list">${towns}</ul>
</div></section>
<section class="section"><div class="wrap">
  <h2>Who it is for</h2>
  <ul class="chip-list chip-dark">${who}</ul>
</div></section>
<section class="section section-ivory"><div class="wrap prose">${guide(ctx)}</div></section>
${ctaBand(ctx, { title: 'Sit down with an AI consultant. Free.', href: ctx.link('free-audit'), lead: 'Call now, or request the free audit.' })}`;
}

const LOCAL = {
  'ai-consultant-bozeman': {
    slug: 'ai-consultant-bozeman', crumb: 'AI consultant in Bozeman', kicker: 'Bozeman, Montana',
    h1: 'AI consultant in Bozeman, MT.',
    lead: 'Thomas Gutierrez is a Bozeman AI consultant. He sits down with local owners, maps the calls, leads, quotes, invoices and receipts, and builds one AI system that remembers the business.',
    places: ['Bozeman', 'Belgrade', 'Livingston', 'Big Sky', 'Manhattan', 'Three Forks', 'Gallatin Valley'],
    why: { title: 'AI help from someone in town', paras: [
      'Most AI advice is a video or a sales call from somewhere else. Thomas lives in Bozeman and can sit at your counter, in your shop or in your truck and see how the work moves.',
      'He starts with a free audit, names the first three systems worth building, and builds them around the tools you already use.',
    ] },
  },
  'ai-montana': {
    slug: 'ai-montana', crumb: 'AI for Montana businesses', kicker: 'Montana',
    h1: 'AI consulting for Montana businesses.',
    lead: 'Forever Gold AI helps Montana owners use AI for the work behind the work: answering calls, following up on leads, booking, invoicing and keeping records in one place.',
    places: ['Bozeman', 'Belgrade', 'Livingston', 'Big Sky', 'Helena', 'Billings', 'Missoula', 'Butte', 'Great Falls', 'Kalispell', 'Anywhere in the US by video'],
    why: { title: 'Built for how Montana businesses run', paras: [
      'Small crews, long drives and owners who do the work themselves. A missed call while you are on a job is a lost customer. AI can answer it, follow up and put the job on the calendar.',
      'Thomas is based in Bozeman and works with businesses across Montana, and with owners anywhere in the country by phone and video.',
    ] },
  },
};

function consultingSchema(ctx) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'AI consulting',
    serviceType: 'AI consulting',
    description: DESCRIPTIONS.consulting,
    provider: { '@id': ctx.abs('#business') },
  };
}

const TITLES = {
  'ai-receptionist': 'AI Receptionist for Your Calls | Forever Gold AI',
  'speed-to-lead': 'Follow-Up for Every New Lead | Forever Gold AI',
  websites: 'Websites That Book the Job | Forever Gold AI',
  booking: 'Booking That Blocks Double Slots | Forever Gold AI',
  'job-to-invoice': 'Clock-In to Invoice on One Phone | Forever Gold AI',
  documents: 'Paperwork and Phone Signatures | Forever Gold AI',
  'team-apps': "Apps That Run Your Crew's Day | Forever Gold AI",
  'ai-operations': 'One System Instead of Ten Tabs | Forever Gold AI',
};

const DESCRIPTIONS = {
  home: 'AI consultant in Bozeman, MT. Thomas Gutierrez puts your invoices, receipts, leads and calls on one system that remembers your business.',
  brain: 'Every receipt, invoice, photo and note from your phone and computers, in one place that grows with your business. Ready for tax season or any day.',
  consulting: 'AI consulting for the back office only you know about. Thomas maps the work, cleans it up, and builds one system that grows with your business.',
  systems: 'Eight AI systems for calls, follow-up, websites, booking, invoices, documents, crew apps, and operations. See which stage each one fits.',
  'ai-receptionist': 'An AI receptionist answers in your business name, books or takes a message, and sends you the summary. Unsure calls come to you.',
  'speed-to-lead': 'Speed-to-lead calls a new lead, then texts, then emails, and shows you what was said. The path is adjustable when your offer changes.',
  websites: 'Websites with the offer above the fold, click to call, click to text, and a form tested before launch. Search basics on every page.',
  booking: 'Online booking shows open times, checks the slot again before confirm, reminds the customer, and puts the job on your calendar.',
  'job-to-invoice': 'Clock in, log parts, close the job, and approve the invoice draft before it sends. The close-out lives on the phone at the job.',
  documents: 'Drop in paperwork, approve the draft, send the agreement, and keep one signed PDF with an audit trail for both sides.',
  'team-apps': 'Crew apps for photo clock-in, a first-week checklist, shift check sheets, and reports that land in your inbox.',
  'ai-operations': 'Map how the business runs, connect the tools you already use, and put the numbers on one screen. Failures raise an alert.',
  stages: 'Start, Grow, and Scale. See the signs of each stage, what breaks first, what to build first, and why the next stage gets easier.',
  numbers: 'Verified research on missed-call callbacks and small-business AI use, plus two calculators that use only the numbers you type.',
  gold: 'How Forever Gold AI takes mistakes out: type a fact once, check before acting, flag every failure, and keep a person where it matters.',
  work: 'See Gold Mobile Mechanic, the Forever Gold CRM demo, a construction jobsite demo, GoldSign and more. Every card says whether it is live or a demo.',
  about: 'Thomas Gutierrez went from seven years as a restaurant GM to AI consultant in Bozeman, Montana. He builds paperless systems that remember your business.',
  audit: 'Free audit with an AI consultant. Thomas looks at your calls, leads, scheduling, quotes, and invoices, shows what AI can do now, and names the first systems.',
  contact: 'Call or text Thomas at (406) 698-6693, book a free 15-minute call, or send a short note. Forever Gold AI is based in Bozeman, Montana.',
  'ai-consultant-bozeman': 'AI consultant in Bozeman, MT. Thomas Gutierrez maps your calls, leads, invoices and records and builds one AI system for your business. Free audit.',
  'ai-montana': 'AI consulting for Montana businesses. AI that answers calls, follows up on leads, books jobs and keeps records. Based in Bozeman. Free audit.',
  faq: 'Straight answers on AI consulting, tech skill, breakdowns, later changes, voice, staff, cost, timing, working outside Montana, and the tools.',
  privacy: 'What Forever Gold AI forms collect and why, how text messages work, STOP and HELP, and the rule that your number is not sold for marketing.',
  sms: 'SMS terms for Forever Gold AI. Who texts, what the texts cover, frequency varies, STOP and HELP, message rates, and a link to the privacy policy.',
  missing: 'This page is not on the Forever Gold AI site. Go home, see the systems, request a free audit, or call and text Thomas.',
};

export const PAGES = [
  { slug: '', title: 'AI Consultant in Bozeman, MT | Forever Gold AI', description: DESCRIPTIONS.home, body: home, bodyClass: 'page-home', schema: (ctx) => [businessSchema(ctx), webSiteSchema(ctx)] },
  { slug: 'consulting', title: 'AI Consulting for Your Back Office | Forever Gold AI', description: DESCRIPTIONS.consulting, body: consultingPage, schema: (ctx) => [consultingSchema(ctx), faqSchema(CONSULT_FAQS), breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'consulting', name: 'AI consulting' }])] },
  ...Object.values(LOCAL).map((cfg) => ({
    slug: cfg.slug,
    title: cfg.slug === 'ai-montana' ? 'AI Consulting for Montana Businesses | Forever Gold AI' : 'Bozeman AI Consulting for Local Business | Forever Gold AI',
    description: DESCRIPTIONS[cfg.slug],
    body: (ctx) => localPage(ctx, cfg),
    schema: (ctx) => [{ '@context': 'https://schema.org', '@type': 'Service', name: cfg.h1, serviceType: 'AI consulting', areaServed: cfg.places.filter((p) => !p.startsWith('Anywhere')).map((name) => ({ '@type': 'City', name: `${name}, MT` })), provider: { '@id': ctx.abs('#business') } }, breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: cfg.slug, name: cfg.crumb }])],
  })),
  { slug: 'your-own-brain', title: 'Your Own Business Brain | Forever Gold AI', description: DESCRIPTIONS.brain, body: brainPage, bodyClass: 'page-brain', schema: (ctx) => [brainSchema(ctx), breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'your-own-brain', name: 'Your own brain' }])] },
  { slug: 'systems', title: 'Eight AI Systems for Business | Forever Gold AI', description: DESCRIPTIONS.systems, body: systemsHub, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'systems', name: 'Systems' }])] },
  ...SITE.systems.map((system) => ({
    slug: `systems/${system.id}`,
    title: TITLES[system.id],
    description: DESCRIPTIONS[system.id],
    body: (ctx) => systemPage(ctx, system),
    schema: (ctx) => [
      serviceSchema(ctx, system),
      breadcrumbSchema(ctx, [
        { path: '', name: 'Home' },
        { path: 'systems', name: 'Systems' },
        { path: `systems/${system.id}`, name: system.nav },
      ]),
    ],
  })),
  { slug: 'stages', title: 'Start, Grow, and Scale | Forever Gold AI', description: DESCRIPTIONS.stages, body: stagesPage, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'stages', name: 'Stages' }])] },
  { slug: 'the-numbers', title: 'The Numbers Behind the Work | Forever Gold AI', description: DESCRIPTIONS.numbers, body: numbersPage, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'the-numbers', name: 'The Numbers' }])] },
  { slug: 'gold-standard', title: 'How Failures Get Caught | Forever Gold AI', description: DESCRIPTIONS.gold, body: goldPage, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'gold-standard', name: 'Gold Standard' }])] },
  { slug: 'work', title: 'See the Systems Working | Forever Gold AI', description: DESCRIPTIONS.work, body: workPage, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'work', name: 'Work' }])] },
  { slug: 'about', title: 'Thomas Gutierrez, AI Consultant | Forever Gold AI', description: DESCRIPTIONS.about, body: aboutPage, schema: (ctx) => [aboutSchema(), businessSchema(ctx), breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'about', name: 'About' }])] },
  { slug: 'free-audit', title: 'Free AI Consultant Audit | Forever Gold AI', description: DESCRIPTIONS.audit, body: auditPage, schema: (ctx) => [contactSchema('Free AI consultant audit'), breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'free-audit', name: 'Free AI consultant audit' }])] },
  { slug: 'contact', title: 'Call or Text Thomas | Forever Gold AI', description: DESCRIPTIONS.contact, body: contactPage, schema: (ctx) => [contactSchema('Contact'), businessSchema(ctx), breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'contact', name: 'Contact' }])] },
  { slug: 'faq', title: 'Questions Owners Ask | Forever Gold AI', description: DESCRIPTIONS.faq, body: faqPage, schema: (ctx) => [faqSchema([...CONSULT_FAQS, ...FAQS]), breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'faq', name: 'FAQ' }])] },
  { slug: 'privacy', title: 'Privacy Policy | Forever Gold AI', description: DESCRIPTIONS.privacy, body: privacyPage, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'privacy', name: 'Privacy' }])] },
  { slug: 'sms-terms', title: 'Text Message Terms | Forever Gold AI', description: DESCRIPTIONS.sms, body: smsPage, schema: (ctx) => [breadcrumbSchema(ctx, [{ path: '', name: 'Home' }, { path: 'sms-terms', name: 'SMS Terms' }])] },
  { slug: '', file: '404.html', linkSlug: '', depth: 0, inSitemap: false, noindex: true, title: 'Page Not Found | Forever Gold AI', description: DESCRIPTIONS.missing, body: missing, schema: () => [] },
];
