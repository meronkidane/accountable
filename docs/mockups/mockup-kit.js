/* Accountable mockups: shared sample data, number formats, icons and chart drawing.
   All three mockups use the same figures, so only the design differs between them.
   Every name, website and figure here is made up. */
(function () {
  'use strict';

  /* ---------- Formats ---------- */
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const moneyShort = (n) =>
    n >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
      : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'K'
        : '$' + n;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const num = (s) => `<span class="num">${esc(s)}</span>`;
  const tnum = (s) => `<tspan class="c-num">${esc(s)}</tspan>`;
  const f1 = (n) => Math.round(n * 10) / 10;

  /* ---------- Icons, drawn after Lucide, the set the spec names ---------- */
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    pipeline: '<path d="M6 5v11M12 5v6M18 5v14"/>',
    deals: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    orgs: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/>',
    stage: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M12 3v18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    circleCheck: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    edit: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    arrowUp: '<path d="m5 12 7-7 7 7M12 19V5"/>',
    arrowDown: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  };
  const icon = (name, cls) =>
    `<svg class="icon${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
  // Static markup writes <i data-icon="name"></i>; this swaps each one for its SVG.
  function hydrateIcons(root) {
    (root || document).querySelectorAll('i[data-icon]').forEach((el) => {
      el.outerHTML = icon(el.dataset.icon, el.className);
    });
  }

  /* ---------- Stages, with the colors from spec 3.7 ---------- */
  const stages = [
    { key: 'new', name: 'New', fill: '#6A8994', mark: '#6A8994', tint: '#CDD8DB', open: true },
    { key: 'qualified', name: 'Qualified', fill: '#FFC145', mark: '#B48100', tint: '#FFF5E1', open: true },
    { key: 'proposal', name: 'Proposal', fill: '#118AB2', mark: '#118AB2', tint: '#D9ECF3', open: true },
    { key: 'negotiation', name: 'Negotiation', fill: '#F78C6B', mark: '#D46D4D', tint: '#FEEDE7', open: true },
    { key: 'won', name: 'Won', fill: '#06D6A0', mark: '#009D75', tint: '#D7F8F0', open: false },
    { key: 'lost', name: 'Lost', fill: '#EF476F', mark: '#EF476F', tint: '#FCE2E8', open: false },
  ];
  const stage = Object.fromEntries(stages.map((s) => [s.key, s]));
  const dot = (key) => `<span class="dot" style="background:${stage[key].mark}" aria-hidden="true"></span>`;

  /* ---------- Sample data: today is Thursday, December 3, 2026 ---------- */
  const today = 'Thursday, December 3';

  const months = [
    { m: 'Jan', full: 'January 2026', revenue: 52000, deals: 3 },
    { m: 'Feb', full: 'February 2026', revenue: 61500, deals: 3 },
    { m: 'Mar', full: 'March 2026', revenue: 74000, deals: 4 },
    { m: 'Apr', full: 'April 2026', revenue: 69500, deals: 4 },
    { m: 'May', full: 'May 2026', revenue: 96000, deals: 5 },
    { m: 'Jun', full: 'June 2026', revenue: 81500, deals: 4 },
    { m: 'Jul', full: 'July 2026', revenue: 88000, deals: 4 },
    { m: 'Aug', full: 'August 2026', revenue: 104500, deals: 5 },
    { m: 'Sep', full: 'September 2026', revenue: 92000, deals: 4 },
    { m: 'Oct', full: 'October 2026', revenue: 131500, deals: 6 },
    { m: 'Nov', full: 'November 2026', revenue: 126000, deals: 6 },
    { m: 'Dec', full: 'December 2026', revenue: 41500, deals: 2, partial: true },
  ];

  const figures = {
    revenueThisMonth: 41500, revenueLastMonth: 126000,
    dealsThisMonth: 2, dealsLastMonth: 6,
    openValue: 1124000, openCount: 48, expected: 463550,
  };

  const pipelineByStage = [
    { stage: 'new', count: 14, value: 268000, expected: 26800 },
    { stage: 'qualified', count: 12, value: 251500, expected: 62875 },
    { stage: 'proposal', count: 12, value: 318000, expected: 159000 },
    { stage: 'negotiation', count: 10, value: 286500, expected: 214875 },
  ];

  // Deals created in the last 12 months, by the furthest stage they reached.
  const funnel = [
    { stage: 'new', count: 116, value: 2505000 },
    { stage: 'qualified', count: 98, value: 2176000, share: 87 },
    { stage: 'proposal', count: 81, value: 1826500, share: 84 },
    { stage: 'negotiation', count: 62, value: 1357000, share: 74 },
    { stage: 'won', count: 46, value: 942500, share: 69 },
  ];

  const followUpCounts = { overdue: 6, today: 3, upcoming: 16 };
  // The first 20 open follow-ups in dashboard order, which is what the dashboard shows at first (DASH-6).
  const followUps = [
    { type: 'email', text: 'Send the revised quote for 40 seats', on: 'Harbor & Pine renewal', due: 'Nov 19', when: 'overdue', days: 14 },
    { type: 'email', text: 'Chase the signed order form', on: 'Tidemark Logistics fleet plan', due: 'Nov 27', when: 'overdue', days: 6 },
    { type: 'call', text: 'Check in after their security review', on: 'Priya Raman', org: 'Larkspur Health Partners', due: 'Nov 29', when: 'overdue', days: 4 },
    { type: 'email', text: 'Send the ROI summary before their board meets', on: 'Copperline expansion', due: 'Nov 30', when: 'overdue', days: 3 },
    { type: 'call', text: 'Confirm the Q1 budget is approved', on: 'Marta Kowalczyk', org: 'Mesa Valley Schools', due: 'Dec 1', when: 'overdue', days: 2 },
    { type: 'note', text: 'Draft success criteria for the pilot', on: 'Mesa Valley pilot', due: 'Dec 2', when: 'overdue', days: 1 },
    { type: 'call', text: 'Walk Owen through the proposal', on: 'Bramblewood Hotels annual plan', due: 'Dec 3', when: 'today' },
    { type: 'email', text: 'Send the onboarding timeline', on: 'Dana Whitfield', org: 'Northfield Freight', due: 'Dec 3', when: 'today' },
    { type: 'call', text: 'Agree the renewal start date', on: 'Northfield Freight renewal', due: 'Dec 3', when: 'today' },
    { type: 'note', text: 'Book the kickoff call', on: 'Larkspur Health annual plan', due: 'Dec 4', when: 'upcoming' },
    { type: 'email', text: 'Share the analytics add-on case study', on: 'Luis Ortega', org: 'Copperline Retail', due: 'Dec 7', when: 'upcoming' },
    { type: 'call', text: 'Go through the rollout plan', on: 'Silverbirch rollout', due: 'Dec 8', when: 'upcoming' },
    { type: 'call', text: 'Quarterly check-in', on: 'Kenji Watanabe', org: 'Silverbirch Credit Union', due: 'Dec 9', when: 'upcoming' },
    { type: 'note', text: 'Prepare the renewal pack', on: 'Keel & Compass advisory seats', due: 'Dec 10', when: 'upcoming' },
    { type: 'email', text: 'Send the pilot report', on: 'Wrenfield Academy pilot', due: 'Dec 11', when: 'upcoming' },
    { type: 'call', text: 'Introduce the support team', on: 'Hannah Brooks', org: 'Saltmarsh Inns', due: 'Dec 14', when: 'upcoming' },
    { type: 'email', text: 'Send the data module demo recording', on: 'Granite Peak data module', due: 'Dec 15', when: 'upcoming' },
    { type: 'call', text: 'Walk through the five-site plan', on: 'Grace Okafor', org: 'Fernhill Clinics', due: 'Dec 16', when: 'upcoming' },
    { type: 'note', text: 'Confirm who signs off the budget', on: 'Orchard Lane annual plan', due: 'Dec 17', when: 'upcoming' },
    { type: 'email', text: 'Follow up on the add-on quote', on: 'Tom Fischer', org: 'Ridgeway Outfitters', due: 'Dec 18', when: 'upcoming' },
  ];

  // The 10 newest timeline entries (DASH-7).
  const recent = [
    { kind: 'stage', from: 'proposal', to: 'negotiation', on: 'Northfield Freight renewal', time: '25 minutes ago' },
    { kind: 'call', text: 'Agreed 60 seats. Waiting on their legal team.', on: 'Dana Whitfield', time: '1 hour ago' },
    { kind: 'email', text: 'Sent pricing for the analytics add-on', on: 'Copperline expansion', time: '3 hours ago' },
    { kind: 'note', text: 'Their champion leaves in January. Find a second contact.', on: 'Marta Kowalczyk', time: 'Yesterday at 4:40 PM' },
    { kind: 'stage', from: 'negotiation', to: 'won', on: 'Larkspur Health annual plan', time: 'Yesterday at 2:05 PM' },
    { kind: 'call', text: 'Intro call. Interested in 25 seats from March.', on: 'Saltmarsh Inns annual plan', time: 'Yesterday at 11:15 AM' },
    { kind: 'stage', from: 'new', to: 'qualified', on: 'Silverbirch rollout', time: 'Dec 1 at 9:30 AM' },
    { kind: 'email', text: 'Sent answers to their security questionnaire', on: 'Larkspur Health enterprise plan', time: 'Dec 1 at 8:50 AM' },
    { kind: 'stage', from: 'qualified', to: 'proposal', on: 'Mesa Valley pilot', time: 'Nov 30 at 5:20 PM' },
    { kind: 'call', text: 'Asked for a second demo for their finance team.', on: 'Grace Okafor', time: 'Nov 30 at 10:05 AM' },
  ];

  // The top cards of each column. Counts and totals cover the whole column.
  const board = {
    open: { value: 1124000, expected: 463550, count: 48 },
    columns: {
      new: { count: 14, value: 268000, expected: 26800, cards: [
        { name: 'Fernhill Clinics, 5 sites', org: 'Fernhill Clinics', value: 42000, date: 'Mar 19, 2027' },
        { name: 'Saltmarsh Inns annual plan', org: 'Saltmarsh Inns', value: 18500, date: 'Feb 12, 2027' },
        { name: 'Granite Peak annual plan', org: 'Granite Peak Manufacturing', value: 27500, date: 'Apr 2, 2027' },
        { name: 'Wrenfield Academy pilot', org: 'Wrenfield Academy', value: 9000, date: 'Jan 29, 2027' },
        { name: 'Ridgeway POS add-on', org: 'Ridgeway Outfitters', value: 14500, date: 'Mar 4, 2027' },
        { name: 'Bluestem reporting seats', org: 'Bluestem Analytics', value: 11000, date: 'Feb 26, 2027' },
      ] },
      qualified: { count: 12, value: 251500, expected: 62875, cards: [
        { name: 'Silverbirch rollout', org: 'Silverbirch Credit Union', value: 36000, date: 'Jan 15, 2027' },
        { name: 'Bluestem Analytics expansion', org: 'Bluestem Analytics', value: 22000, date: 'Nov 26, 2026', late: true },
        { name: 'Keel & Compass advisory seats', org: 'Keel & Compass Advisory', value: 12500, date: 'Dec 18, 2026' },
        { name: 'Orchard Lane annual plan', org: 'Orchard Lane Manufacturing', value: 31000, date: 'Feb 5, 2027' },
        { name: 'Saltmarsh Inns spa add-on', org: 'Saltmarsh Inns', value: 8500, date: 'Jan 22, 2027' },
      ] },
      proposal: { count: 12, value: 318000, expected: 159000, cards: [
        { name: 'Copperline expansion', org: 'Copperline Retail', value: 48000, date: 'Dec 20, 2026' },
        { name: 'Harbor & Pine renewal', org: 'Harbor & Pine Dental Group', value: 19500, date: 'Dec 12, 2026' },
        { name: 'Mesa Valley pilot', org: 'Mesa Valley Schools', value: 15500, date: 'Nov 30, 2026', late: true },
        { name: 'Bramblewood Hotels annual plan', org: 'Bramblewood Hotels', value: 26000, date: 'Jan 8, 2027' },
        { name: 'Granite Peak data module', org: 'Granite Peak Manufacturing', value: 17000, date: 'Jan 27, 2027' },
      ] },
      negotiation: { count: 10, value: 286500, expected: 214875, cards: [
        { name: 'Northfield Freight renewal', org: 'Northfield Freight', value: 64000, date: 'Dec 15, 2026' },
        { name: 'Larkspur Health enterprise plan', org: 'Larkspur Health Partners', value: 78500, date: 'Dec 22, 2026' },
        { name: 'Tidemark Logistics fleet plan', org: 'Tidemark Logistics', value: 33000, date: 'Nov 20, 2026', late: true },
        { name: 'Wrenfield Academy annual plan', org: 'Wrenfield Academy', value: 21000, date: 'Jan 6, 2027' },
        { name: 'Silverbirch mobile seats', org: 'Silverbirch Credit Union', value: 27000, date: 'Jan 20, 2027' },
      ] },
      won: { count: 6, value: 139000, cards: [
        { name: 'Larkspur Health annual plan', org: 'Larkspur Health Partners', value: 28000, date: 'Dec 2, 2026' },
        { name: 'Saltmarsh Inns pilot', org: 'Saltmarsh Inns', value: 13500, date: 'Dec 1, 2026' },
        { name: 'Ridgeway Outfitters renewal', org: 'Ridgeway Outfitters', value: 24500, date: 'Nov 24, 2026' },
        { name: 'Silverbirch branch pilot', org: 'Silverbirch Credit Union', value: 31000, date: 'Nov 18, 2026' },
        { name: 'Keel & Compass renewal', org: 'Keel & Compass Advisory', value: 19000, date: 'Nov 11, 2026' },
        { name: 'Harbor & Pine expansion', org: 'Harbor & Pine Dental Group', value: 23000, date: 'Nov 6, 2026' },
      ] },
      lost: { count: 4, value: 97500, cards: [
        { name: 'Granite Peak pilot', org: 'Granite Peak Manufacturing', value: 17500, date: 'Nov 30, 2026', reason: 'Price' },
        { name: 'Fernhill telehealth add-on', org: 'Fernhill Clinics', value: 36000, date: 'Nov 21, 2026', reason: 'Competitor' },
        { name: 'Keel & Compass expansion', org: 'Keel & Compass Advisory', value: 21000, date: 'Nov 14, 2026', reason: 'Timing' },
        { name: 'Bluestem data module', org: 'Bluestem Analytics', value: 23000, date: 'Nov 9, 2026', reason: 'No decision' },
      ] },
    },
  };

  /* ---------- Charts, drawn as SVG strings ----------
     Following the dataviz method: one measure per chart, thin marks, 4px rounded
     data ends, recessive grid, text in the ink colors, selective labels, and a
     native tooltip on every month. */
  const LINE = '#CDD8DB', GREEN = '#06D6A0', GREEN_STRONG = '#009D75', WHITE = '#FFFFFF';
  const svg = (w, h, label, body) =>
    `<svg class="chart" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;

  function roundTop(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return `M${f1(x)},${f1(y + h)}V${f1(y + r)}Q${f1(x)},${f1(y)} ${f1(x + r)},${f1(y)}H${f1(x + w - r)}Q${f1(x + w)},${f1(y)} ${f1(x + w)},${f1(y + r)}V${f1(y + h)}Z`;
  }
  function roundRight(x, y, w, h, r) {
    r = Math.min(r, h / 2, w);
    return `M${f1(x)},${f1(y)}H${f1(x + w - r)}Q${f1(x + w)},${f1(y)} ${f1(x + w)},${f1(y + r)}V${f1(y + h - r)}Q${f1(x + w)},${f1(y + h)} ${f1(x + w - r)},${f1(y + h)}H${f1(x)}Z`;
  }

  // Twelve month slots shared by the line and the bars, so the two line up when stacked.
  function monthAxis(w, h, o, yMax, ticks, fmt) {
    const padL = o.padL ?? 52, padR = o.padR ?? 84, padT = o.padT ?? 26, padB = o.xLabels === false ? 10 : 32;
    const ih = h - padT - padB, slot = (w - padL - padR) / 12;
    const X = (i) => padL + slot * (i + 0.5);
    const Y = (v) => padT + ih - (ih * v) / yMax;
    let g = '';
    ticks.forEach((v) => {
      g += `<line x1="${padL}" x2="${w - padR}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="${LINE}"${v ? ' stroke-width="1.5" stroke-dasharray="0.5 5" stroke-linecap="round"' : ' stroke-width="1"'}/>`;
      g += `<text class="c-axis" x="${padL - 12}" y="${f1(Y(v) + 4)}" text-anchor="end">${fmt(v)}</text>`;
    });
    if (o.xLabels !== false) {
      // In narrow charts, months shrink to their initials, so the labels don't run together.
      const short = slot < 26;
      months.forEach((m, i) => { g += `<text class="c-axis" x="${f1(X(i))}" y="${h - 10}" text-anchor="middle">${short ? m.m[0] : m.m}</text>`; });
    }
    const hits = (title) => months.map((m, i) =>
      `<rect x="${f1(X(i) - slot / 2)}" y="${padT}" width="${f1(slot)}" height="${f1(ih)}" fill="transparent"><title>${esc(title(m))}</title></rect>`).join('');
    return { X, Y, slot, g, hits };
  }

  function revenueLine(o) {
    const w = Math.round(o.width), h = o.height || 240;
    const a = monthAxis(w, h, o, 150000, [0, 50000, 100000, 150000], moneyShort);
    const pts = months.map((m, i) => [a.X(i), a.Y(m.revenue)]);
    const P = (arr) => arr.map((p) => f1(p[0]) + ',' + f1(p[1])).join(' ');
    let b = a.g;
    if (o.area !== false) b += `<polygon points="${f1(a.X(0))},${f1(a.Y(0))} ${P(pts)} ${f1(a.X(11))},${f1(a.Y(0))}" fill="${GREEN}" fill-opacity="0.16"/>`;
    b += `<polyline points="${P(pts.slice(0, 11))}" fill="none" stroke="${GREEN_STRONG}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    b += `<polyline points="${P(pts.slice(10))}" fill="none" stroke="${GREEN_STRONG}" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>`;
    const [ox, oy] = pts[9], [dx, dy] = pts[11];
    b += `<circle cx="${f1(ox)}" cy="${f1(oy)}" r="4" fill="${GREEN_STRONG}" stroke="${WHITE}" stroke-width="2"/>`;
    b += `<text class="c-value" x="${f1(ox)}" y="${f1(oy - 13)}" text-anchor="middle">${money(months[9].revenue)}</text>`;
    b += `<circle cx="${f1(dx)}" cy="${f1(dy)}" r="4.5" fill="${WHITE}" stroke="${GREEN_STRONG}" stroke-width="2"/>`;
    b += `<text class="c-value" x="${f1(dx + 12)}" y="${f1(dy - 3)}">${money(months[11].revenue)}</text>`;
    b += `<text class="c-note" x="${f1(dx + 12)}" y="${f1(dy + 13)}">so far</text>`;
    b += a.hits((m) => `${m.full}${m.partial ? ' so far' : ''}: ${money(m.revenue)} from ${m.deals} deals`);
    return svg(w, h, 'Revenue won by month, January to December 2026. Highest in October, $131,500. December so far, $41,500.', b);
  }

  function wonBars(o) {
    const w = Math.round(o.width), h = o.height || 190;
    const a = monthAxis(w, h, o, 7, [0, 2, 4, 6], String);
    const bw = Math.min(26, a.slot * 0.58);
    let b = a.g;
    months.forEach((m, i) => {
      const x = a.X(i) - bw / 2, y = a.Y(m.deals);
      b += `<path d="${roundTop(x, y, bw, a.Y(0) - y, 4)}" fill="${GREEN_STRONG}"${m.partial ? ' fill-opacity="0.45"' : ''}/>`;
    });
    b += `<text class="c-value" x="${f1(a.X(10))}" y="${f1(a.Y(6) - 8)}" text-anchor="middle">6</text>`;
    b += `<text class="c-value" x="${f1(a.X(11))}" y="${f1(a.Y(2) - 8)}" text-anchor="middle">2</text>`;
    b += `<text class="c-note" x="${f1(a.X(11) + bw / 2 + 8)}" y="${f1(a.Y(1) + 4)}">so far</text>`;
    b += a.hits((m) => `${m.full}${m.partial ? ' so far' : ''}: ${m.deals} deals won, ${money(m.revenue)}`);
    return svg(w, h, 'Deals won by month, January to December 2026. Most in October and November, 6 each. December so far, 2.', b);
  }

  function stageBars(o) {
    const w = Math.round(o.width), rows = pipelineByStage;
    const max = Math.max(...rows.map((r) => r.value));
    const note = (r) => `${tnum(r.count)} deals, ${tnum(money(r.expected))} expected`;
    const label = 'Open pipeline by stage. ' + rows.map((r) => `${stage[r.stage].name}: ${money(r.value)} in ${r.count} deals, ${money(r.expected)} expected.`).join(' ');
    let b = '', h;
    if (o.layout === 'stacked') {
      const rowH = 72; h = rows.length * rowH - 14;
      rows.forEach((r, i) => {
        const st = stage[r.stage], y = i * rowH;
        b += `<circle cx="5" cy="${y + 10}" r="5" fill="${st.mark}"/>`;
        b += `<text class="c-label" x="18" y="${y + 15}">${st.name}</text>`;
        b += `<text class="c-value" x="${w}" y="${y + 15}" text-anchor="end">${money(r.value)}</text>`;
        b += `<path d="${roundRight(0, y + 26, Math.max(8, (w * r.value) / max), 12, 4)}" fill="${st.fill}"/>`;
        b += `<text class="c-note" x="0" y="${y + 56}">${note(r)}</text>`;
      });
    } else {
      const labelW = o.labelW ?? 108, figW = o.figW ?? 186, rowH = o.rowH ?? 56; h = rows.length * rowH - 8;
      const barW = w - labelW - figW;
      rows.forEach((r, i) => {
        const st = stage[r.stage], y = i * rowH, bw = Math.max(8, (barW * r.value) / max);
        b += `<circle cx="5" cy="${y + 19}" r="5" fill="${st.mark}"/>`;
        b += `<text class="c-label" x="18" y="${y + 24}">${st.name}</text>`;
        b += `<path d="${roundRight(labelW, y + 9, bw, 20, 4)}" fill="${st.fill}"/>`;
        b += `<text class="c-value" x="${f1(labelW + bw + 10)}" y="${y + 20}">${money(r.value)}</text>`;
        b += `<text class="c-note" x="${f1(labelW + bw + 10)}" y="${y + 38}">${note(r)}</text>`;
      });
    }
    return svg(w, h, label, b);
  }

  function funnelChart(o) {
    const w = Math.round(o.width), center = o.align === 'center';
    const labelW = o.labelW ?? 112, figW = o.figW ?? 176, rowH = o.rowH ?? 54, barH = center ? 28 : 20;
    const area = w - labelW - figW, max = funnel[0].value;
    const h = (funnel.length - 1) * rowH + barH + 12;
    const rows = funnel.map((r, i) => {
      const bw = Math.max(10, (area * r.value) / max);
      return { r, bw, x: center ? labelW + (area - bw) / 2 : labelW, y: i * rowH + 4 };
    });
    let b = '';
    if (o.connectors) {
      rows.slice(1).forEach((c, k) => {
        const p = rows[k];
        b += `<polygon points="${f1(p.x)},${f1(p.y + barH)} ${f1(p.x + p.bw)},${f1(p.y + barH)} ${f1(c.x + c.bw)},${f1(c.y)} ${f1(c.x)},${f1(c.y)}" fill="${LINE}" fill-opacity="0.5"/>`;
      });
    }
    rows.forEach(({ r, bw, x, y }) => {
      const st = stage[r.stage], mid = y + barH / 2, fx = w - figW + 16;
      b += `<circle cx="5" cy="${f1(mid)}" r="5" fill="${st.mark}"/>`;
      b += `<text class="c-label" x="18" y="${f1(mid + 5)}">${st.name}</text>`;
      b += center
        ? `<rect x="${f1(x)}" y="${y}" width="${f1(bw)}" height="${barH}" rx="4" fill="${st.fill}"/>`
        : `<path d="${roundRight(x, y, bw, barH, 4)}" fill="${st.fill}"/>`;
      b += `<text class="c-value" x="${fx}" y="${f1(mid - 2)}">${money(r.value)}</text>`;
      b += `<text class="c-note" x="${fx}" y="${f1(mid + 14)}">${tnum(r.count)} deals${r.share ? `, ${tnum(r.share + '%')} carried on` : ''}</text>`;
    });
    const label = 'Sales funnel for the deals created in the last 12 months. ' +
      funnel.map((r) => `${stage[r.stage].name}: ${money(r.value)} from ${r.count} deals${r.share ? `, ${r.share}% carried on` : ''}.`).join(' ');
    return svg(w, h, label, b);
  }

  // Small charts for the figure strip in mockup B.
  const spark = {
    revenue(w, h) {
      const X = (i) => 3 + ((w - 8) * i) / 11, Y = (v) => h - 4 - ((h - 9) * v) / 140000;
      const pts = months.map((m, i) => `${f1(X(i))},${f1(Y(m.revenue))}`);
      return svg(w, h, 'Revenue won each month this year',
        `<polyline points="${pts.slice(0, 11).join(' ')}" fill="none" stroke="${GREEN_STRONG}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>` +
        `<polyline points="${pts.slice(10).join(' ')}" fill="none" stroke="${GREEN_STRONG}" stroke-width="1.75" stroke-dasharray="2 3" stroke-linecap="round"/>` +
        `<circle cx="${f1(X(11))}" cy="${f1(Y(months[11].revenue))}" r="2.75" fill="${WHITE}" stroke="${GREEN_STRONG}" stroke-width="1.5"/>`);
    },
    deals(w, h) {
      const slot = w / 12, bw = slot * 0.58;
      return svg(w, h, 'Deals won each month this year', months.map((m, i) => {
        const bh = ((h - 2) * m.deals) / 6;
        return `<path d="${roundTop(slot * i + (slot - bw) / 2, h - bh, bw, bh, 1.5)}" fill="${GREEN_STRONG}"${m.partial ? ' fill-opacity="0.45"' : ''}/>`;
      }).join(''));
    },
    stages(w, h) {
      const total = pipelineByStage.reduce((a, r) => a + r.value, 0), gap = 2;
      const usable = w - gap * (pipelineByStage.length - 1);
      let x = 0;
      return svg(w, h, 'Open pipeline split by stage', pipelineByStage.map((r) => {
        const sw = (usable * r.value) / total;
        const s = `<rect x="${f1(x)}" y="0" width="${f1(sw)}" height="${h}" rx="2" fill="${stage[r.stage].fill}"/>`;
        x += sw + gap;
        return s;
      }).join(''));
    },
    share(w, h, pct) {
      return svg(w, h, `${pct}% of the open pipeline's value`,
        `<rect x="0" y="0" width="${w}" height="${h}" rx="${h / 2}" fill="${LINE}"/>` +
        `<rect x="0" y="0" width="${f1((w * pct) / 100)}" height="${h}" rx="${h / 2}" fill="#118AB2"/>`);
    },
  };

  // Loads the brand fonts, then draws the page, then flags it ready for the screenshot.
  function ready(render) {
    const faces = ['400 16px "Instrument Sans"', '500 16px "Instrument Sans"', '600 16px "Instrument Sans"', '700 16px "Instrument Sans"',
      '400 16px "Instrument Serif"', 'italic 400 16px "Instrument Serif"',
      '400 16px "JetBrains Mono"', '500 16px "JetBrains Mono"', '600 16px "JetBrains Mono"'];
    Promise.all(faces.map((f) => document.fonts.load(f).catch(() => [])))
      .then(() => { hydrateIcons(); render(); hydrateIcons(); return document.fonts.ready; })
      .then(() => { window.__mockupReady = true; });
  }

  window.AC = {
    money, moneyShort, esc, num, icon, hydrateIcons, stages, stage, dot, today,
    months, figures, pipelineByStage, funnel, followUpCounts, followUps, recent, board,
    charts: { revenueLine, wonBars, stageBars, funnel: funnelChart, spark },
    ready,
  };
})();
