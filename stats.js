/* Rhea dashboard (build S2). Served by the KDS tablet next to the kitchen screen; asks the KDS for its numbers only when open.
 * Managers and the owner only. Same login as the kitchen screen (the code and token it saved on this browser). No library. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  const PLAT = {
    grab: { label: 'GrabFood', color: '#00b14f' },
    gofood: { label: 'GoFood', color: '#ee2737' },
    shopee: { label: 'ShopeeFood', color: '#ee4d2d' },
  };
  const PORDER = ['grab', 'gofood', 'shopee'];
  const hex6 = (c) => '#' + ((Number(c) & 0xFFFFFF) >>> 0).toString(16).padStart(6, '0');
  const PATH = {
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    up: 'M7 14l5-5 5 5H7z',
    down: 'M7 10l5 5 5-5H7z',
    refresh: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  };
  const icon = (n) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + PATH[n] + '"/></svg>';

  // ------------------------------------------------------------------ build S4: the link from the KDS QR carries the pairing code
  const params = new URLSearchParams(location.search);
  if (params.get('k')) {
    LS.set('code', params.get('k'));
    params.delete('k');
    try { history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '')); } catch (e) { /* old browser */ }
  }
  /** Opened from https (the SOrder copy, installable as an app): it cannot read the KDS itself, it opens the KDS's own dashboard page. */
  const HOSTED = location.protocol === 'https:';

  // ------------------------------------------------------------------ look (saved on this browser)
  const S = {
    range: LS.get('dashRange') || 'today', from: LS.get('dashFrom') || '', to: LS.get('dashTo') || '',
    plat: LS.get('dashPlat') || '', store: LS.get('dashStore') || '',
    data: null, err: null, loading: false, at: 0, prodAll: false,
    cmp: LS.get('dashCmp') || 'auto', prev: null, prevRange: null,
  };
  function applyLook() {
    const r = document.documentElement;
    const t = LS.get('theme'); // shared with the kitchen screen
    const dark = t ? t !== 'LIGHT' : !(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
    r.setAttribute('data-theme', dark ? 'dark' : 'light');
    r.setAttribute('data-contrast', LS.get('dashContrast') === 'high' ? 'high' : 'normal');
    r.setAttribute('data-font', LS.get('dashFont') || 'system');
    r.setAttribute('data-size', LS.get('dashSize') || 'm');
    const meta = $('meta[name=theme-color]'); if (meta) meta.setAttribute('content', getComputedStyle(r).getPropertyValue('--bg').trim() || '#0e1013');
  }

  // ------------------------------------------------------------------ ranges (this browser's local time)
  const DAY = 86400000;
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parseYmd = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['week', 'This week'], ['month', 'This month'], ['custom', 'Dates']];
  function rangeOf() {
    const today = startOfDay(new Date());
    switch (S.range) {
      case 'yesterday': return [addDays(today, -1), today];
      case '7d': return [addDays(today, -6), addDays(today, 1)];
      case 'week': { const back = (today.getDay() + 6) % 7; return [addDays(today, -back), addDays(today, 1)]; } // weeks start on Monday
      case 'month': return [new Date(today.getFullYear(), today.getMonth(), 1), addDays(today, 1)];
      case 'custom': {
        const f = parseYmd(S.from) || today, t = parseYmd(S.to) || f;
        return f <= t ? [f, addDays(t, 1)] : [t, addDays(f, 1)];
      }
      default: return [today, addDays(today, 1)];
    }
  }
  const fmtDate = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  function rangeLabel() {
    const [f, t] = rangeOf(); const last = addDays(t, -1);
    return (+f === +last) ? f.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : fmtDate(f) + ' – ' + fmtDate(last) + ' ' + last.getFullYear();
  }

  // ------------------------------------------------------------------ comparisons (build S3)
  const isOneDay = () => { const [f, t] = rangeOf(); return +addDays(f, 1) === +t; };
  /** What this range can be compared with; the first one is the default. */
  function cmpOptions() {
    if (isOneDay()) return [['month', 'Same day last month'], ['week', 'Same day last week'], ['prev', 'Day before']];
    switch (S.range) {
      case '7d': return [['prev', 'Previous 7 days'], ['month', 'Same days last month']];
      case 'week': return [['prev', 'Last week'], ['month', 'Same days last month']];
      case 'month': return [['month', 'Last month']];
      default: return [['prev', 'Period before'], ['month', 'Same days last month']];
    }
  }
  function cmpKind() {
    if (S.cmp === 'off') return null;
    const o = cmpOptions();
    return (o.find((x) => x[0] === S.cmp) || o[0])[0];
  }
  const shiftDays = (d, n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() - n); return x; };
  function shiftMonth(d) {
    const x = new Date(d.getTime()), day = x.getDate();
    x.setDate(1); x.setMonth(x.getMonth() - 1);
    x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); // 31 Mar -> 28/29 Feb
    return x;
  }
  /** The range compared with: the same shape, moved back; a running range (it includes now) is compared up to the same moment. */
  function cmpRange() {
    const k = cmpKind(); if (!k) return null;
    const [f, t] = rangeOf(); const now = new Date();
    const running = +t > +now, end = running ? now : t;
    const days = Math.round((+t - +f) / DAY);
    // "Last week" is the same weekdays a week back (this week runs Monday to today, not 7 days long yet)
    const back = k === 'week' || (k === 'prev' && S.range === 'week') ? 7 : days;
    const sh = k === 'month' ? shiftMonth : (d) => shiftDays(d, back);
    const cf = sh(f), ct = sh(end);
    const last = running ? ct : addDays(ct, -1);
    const one = +startOfDay(cf) === +startOfDay(last);
    const lbl = (one ? cf.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : fmtDate(cf) + ' – ' + fmtDate(last)) + (running ? ', up to ' + hm(ct) : '');
    return { from: cf, to: ct, label: lbl, running };
  }

  // ------------------------------------------------------------------ formatting
  function dur(ms) {
    if (!(ms > 0)) return '0s';
    const s = Math.round(ms / 1000);
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return m + 'm ' + String(r).padStart(2, '0') + 's';
    const h = Math.floor(m / 60);
    return h + 'h ' + String(m % 60).padStart(2, '0') + 'm';
  }
  const n0 = (v) => Number(v || 0).toLocaleString();
  const pct = (v) => (Math.round(Number(v || 0) * 10) / 10).toLocaleString() + '%';
  const plural = (n, w) => n0(n) + ' ' + w + (n === 1 ? '' : 's');
  const hm = (t) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

  // ------------------------------------------------------------------ data
  async function ask(from, to) {
    const headers = { 'x-code': LS.get('code'), 'content-type': 'application/json' };
    const token = LS.get('token'); if (token) headers['x-token'] = token;
    const r = await fetch('/api/stats', { method: 'POST', headers, body: JSON.stringify({ from: +from, to: +to }), cache: 'no-store' });
    let j = {}; try { j = await r.json(); } catch (e) { /* empty */ }
    return { r, j };
  }
  async function login(name, pin, remember) {
    S.loginErr = ''; S.loading = true; render();
    try {
      const r = await fetch('/api/login', { method: 'POST', headers: { 'x-code': LS.get('code') || '', 'content-type': 'application/json' }, body: JSON.stringify({ name, pin, remember }), cache: 'no-store' });
      let j = {}; try { j = await r.json(); } catch (e) { /* empty */ }
      S.loading = false;
      if (r.ok) { LS.set('token', j.token || ''); LS.set('dashName', name); return load(); }
      if (r.status === 429) S.loginErr = 'Too many wrong tries: wait ' + (j.seconds || 30) + ' seconds and try again.';
      else if (j.error === 'wrong code') { S.err = 'code'; S.codeErr = 'That pairing code was not accepted. Look at KDS Settings on the tablet.'; }
      else S.loginErr = 'That name and PIN did not match. Check them in Users and roles on the KDS.';
    } catch (e) { S.loading = false; S.err = 'down'; }
    render();
  }
  async function load() {
    if (HOSTED) return render();
    if (!LS.get('code')) { S.err = 'code'; return render(); }
    const [f, t] = rangeOf();
    const c = cmpRange();
    S.loading = true; render();
    try {
      // the range and the one it is compared with, asked together
      const [a, b] = await Promise.all([ask(f, t), c && +c.to > +c.from ? ask(c.from, c.to) : Promise.resolve(null)]);
      const { r, j } = a;
      if (r.status === 401) { S.err = j.error === 'wrong code' ? 'code' : 'login'; if (S.err === 'code' && LS.get('code')) S.codeErr = 'That pairing code was not accepted (it may have been changed on the KDS). Type the new one.'; }
      else if (r.status === 403) S.err = 'role';
      else if (!r.ok) S.err = 'server:' + (j.error || r.status);
      else {
        S.data = j; S.err = null; S.at = Date.now();
        S.prev = b && b.r.ok ? b.j : null; S.prevRange = S.prev ? c : null;
      }
    } catch (e) { S.err = 'down'; }
    S.loading = false; render();
  }

  /** The numbers for what is picked: all, one platform, or one store. */
  function picked(d) {
    if (!d) return null;
    if (S.store) { const s = (d.stores || []).find((x) => x.key === S.store); return s ? s.m : null; }
    if (S.plat) return (d.platforms || {})[S.plat] || null;
    return d.all;
  }

  // ------------------------------------------------------------------ rendering
  function render() {
    applyLook();
    const d = S.data;
    const head = '<div class="bar-top"><a class="icon-btn" href="./" aria-label="Back to the kitchen screen">' + icon('back') + '</a>' +
      '<h1>Dashboard<small>' + esc(d ? (d.name || 'KDS') + ' · updated ' + hm(S.at) : 'Rhea') + '</small></h1>' +
      (HOSTED ? '' : '<button class="icon-btn' + (S.loading ? ' spin' : '') + '" data-act="reload" aria-label="Refresh the numbers">' + icon('refresh') + '</button>') + '</div>';
    let body;
    if (HOSTED) body = launcherHTML();
    else if (S.err && S.err !== 'down' || (S.err === 'down' && !d)) body = errorHTML();
    else if (!d) body = '<p class="empty">Loading…</p>';
    else body = (S.err === 'down' ? '<p class="how" role="status">The KDS tablet did not answer just now; showing the last numbers.</p>' : '') + controlsHTML(d) + dashHTML(d);
    $('#app').innerHTML = '<div class="wrap">' + head + body + '<footer>Built by Pendekar SarBut, Inc. All rights reserved © 2026</footer></div>';
  }

  const GUIDE = '<ol class="steps"><li>Install <b>Tailscale</b> on the KDS tablet and on your phone, and sign in on both with the <b>same account</b>.</li>' +
    '<li>On the KDS tablet: <b>Settings → Remote dashboard (Tailscale)</b> shows a QR code.</li>' +
    '<li>On your phone, with Tailscale on: scan that QR with the camera. Log in with a Manager or Admin (owner) name and PIN and keep <b>Keep me logged in</b> ticked.</li>' +
    '<li>Browser menu → <b>Add to Home screen</b>: a Dashboard icon, one tap from then on.</li></ol>';

  function errorHTML() {
    const panel = (h, p, rest) => '<div class="panel"><h2>' + h + '</h2><p>' + p + '</p>' + rest + '</div>';
    switch (S.err) {
      case 'code': return panel('Type the pairing code', 'The 6-digit code is on the KDS tablet: Settings → This phone → Pairing code. Scanning the QR in Settings → Remote dashboard fills it in for you.',
        '<form class="form" data-form="code"><label class="lbl" for="dcode">Pairing code</label><input id="dcode" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="e.g. 482193" value="">' +
        (S.codeErr ? '<p class="err" role="alert">' + esc(S.codeErr) + '</p>' : '') + '<button class="btnlink" type="submit">Connect</button></form>' +
        '<details class="guide"><summary>How to open the dashboard from anywhere</summary>' + GUIDE + '</details>');
      case 'login': return panel('Log in', 'Managers and the owner only. Use the name and PIN from Users and roles on the KDS.',
        '<form class="form" data-form="login"><label class="lbl" for="dname">Name</label><input id="dname" autocomplete="username" value="' + esc(LS.get('dashName') || '') + '" placeholder="e.g. Sarang">' +
        '<label class="lbl" for="dpin">PIN</label><input id="dpin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="4 to 6 digits">' +
        '<label class="check"><input type="checkbox" id="dkeep" checked> Keep me logged in (30 days; once more after the KDS app restarts)</label>' +
        (S.loginErr ? '<p class="err" role="alert">' + esc(S.loginErr) + '</p>' : '') + '<button class="btnlink" type="submit"' + (S.loading ? ' disabled' : '') + '>' + (S.loading ? 'Logging in…' : 'Log in') + '</button></form>');
      case 'role': return panel('For Managers and the owner', 'This login can work the kitchen board but not see the dashboard. Log in as a Manager or the owner.',
        '<button class="btnlink" data-act="relogin">Log in as someone else</button>');
      case 'down': return panel('The KDS tablet did not answer', 'Check that the KDS tablet is on and Rhea is open, and that this phone is on the shop WiFi or has Tailscale on (both devices, same account).',
        '<button class="btnlink" data-act="reload">Try again</button>');
      default: return panel('Could not load the numbers', esc(String(S.err).replace(/^server:/, 'The KDS said: ')), '<button class="btnlink" data-act="reload">Try again</button>');
    }
  }

  /** Build S4: the https copy (SOrder): remembers the KDS dashboard address and opens it; the numbers stay on the KDS. */
  function launcherHTML() {
    const addr = LS.get('dashAddr') || '';
    return '<div class="panel"><h2>Open your dashboard</h2><p>Your numbers stay on your KDS tablet. This page remembers its address and opens it.' +
      ' Your phone needs Tailscale on (same account as the tablet), or the shop WiFi.</p>' +
      '<form class="form" data-form="addr"><label class="lbl" for="daddr">KDS address</label><input id="daddr" autocomplete="off" inputmode="url" placeholder="e.g. 100.101.102.103:8765" value="' + esc(addr) + '">' +
      (S.addrErr ? '<p class="err" role="alert">' + esc(S.addrErr) + '</p>' : '') +
      '<button class="btnlink" type="submit">' + (addr ? 'Open my dashboard' : 'Save and open') + '</button></form>' +
      '<p class="hint">The address is under the QR in KDS Settings → Remote dashboard (Tailscale). Add this page to your home screen for a Dashboard icon.</p>' +
      '<details class="guide"><summary>Set it up step by step</summary>' + GUIDE + '</details></div>';
  }

  function controlsHTML(d) {
    const pick = (act, val, cur, label, dot) => '<button class="pick" data-act="' + act + '" data-arg="' + esc(val) + '" aria-pressed="' + (cur ? 'true' : 'false') + '">' + (dot ? '<span class="dot" style="background:' + dot + '"></span>' : '') + esc(label) + '</button>';
    const stores = (d.stores || []).filter((s) => !S.plat || s.platform === S.plat);
    const look = (key, val, label) => pick('look', key + ':' + val, (LS.get(key) || ({ dashFont: 'system', dashSize: 'm', dashContrast: 'normal' }[key])) === val, label);
    const theme = document.documentElement.getAttribute('data-theme');
    return '<div class="controls">' +
      '<div class="row"><div class="seg" role="group" aria-label="Dates">' + RANGES.map(([k, l]) => pick('range', k, S.range === k, l)).join('') + '</div></div>' +
      '<div class="row"><span class="field">Compare with</span><div class="seg" role="group" aria-label="Compare with">' +
        cmpOptions().map(([k, l]) => pick('cmp', k, cmpKind() === k, l)).join('') + pick('cmp', 'off', !cmpKind(), 'Off') + '</div></div>' +
      (S.range === 'custom' ? '<div class="row"><label class="field">From <input type="date" id="dfrom" value="' + esc(S.from) + '"></label><label class="field">To <input type="date" id="dto" value="' + esc(S.to) + '"></label></div>' : '') +
      '<div class="row"><div class="seg" role="group" aria-label="Platform">' + pick('plat', '', !S.plat, 'All platforms') +
        PORDER.filter((p) => (d.platforms || {})[p] || S.plat === p).map((p) => pick('plat', p, S.plat === p, PLAT[p].label, PLAT[p].color)).join('') + '</div>' +
        '<label class="field">Store <select id="dstore"><option value="">All stores</option>' +
          stores.map((s) => '<option value="' + esc(s.key) + '"' + (S.store === s.key ? ' selected' : '') + '>' + esc(s.name + ' · ' + (PLAT[s.platform] || {}).label) + '</option>').join('') +
        '</select></label></div>' +
      '</div>' +
      '<details class="look"' + (LS.get('dashLookOpen') === '1' ? ' open' : '') + '><summary>Look: dark / light, contrast, font, text size</summary><div class="look-grid">' +
        '<div><div class="lbl">Screen</div><div class="seg">' + pick('theme', 'DARK', theme === 'dark', 'Dark') + pick('theme', 'LIGHT', theme === 'light', 'Light') + '</div></div>' +
        '<div><div class="lbl">Contrast</div><div class="seg">' + look('dashContrast', 'normal', 'Normal') + look('dashContrast', 'high', 'High') + '</div></div>' +
        '<div><div class="lbl">Font</div><div class="seg">' + look('dashFont', 'system', 'System') + look('dashFont', 'readable', 'Easy to read') + look('dashFont', 'mono', 'Monospace') + '</div></div>' +
        '<div><div class="lbl">Text size</div><div class="seg">' + look('dashSize', 's', 'Small') + look('dashSize', 'm', 'Normal') + look('dashSize', 'l', 'Large') + look('dashSize', 'xl', 'Extra large') + '</div></div>' +
      '</div></details>';
  }

  function whatLabel(d) {
    if (S.store) { const s = (d.stores || []).find((x) => x.key === S.store); if (s) return s.name + ' on ' + (PLAT[s.platform] || {}).label; }
    if (S.plat) return PLAT[S.plat].label + ', all its stores';
    return 'all stores and platforms';
  }

  function dashHTML(d) {
    const m = picked(d);
    const intro = '<p class="hint" style="margin:0 0 1rem">' + esc(rangeLabel()) + ' · ' + esc(whatLabel(d)) +
      (S.prevRange ? '<br>Compared with ' + esc(S.prevRange.label) + (S.prevRange.running ? ' (the same moment of that day)' : '') : '') + '</p>';
    if (!m || (m.orders + m.cancelled) === 0) return intro + '<div class="panel"><h2>No orders here yet</h2><p>No orders came in for ' + esc(rangeLabel()) + ' (' + esc(whatLabel(d)) + '). Pick other dates or All stores.</p></div>';
    return intro + kpisHTML(m, picked(S.prev)) + platformsHTML(d) + seriesHTML(d) + storesHTML(d) + productsHTML(d) +
      '<p class="how">How it is counted: items and orders come from the KDS tickets (test orders and duplicates never count; a cancelled order counts only as cancelled). ' +
      'Late = Ready pressed after the preparation deadline. Accept late = accepted after the app\'s accept countdown ran out. ' +
      'Driver arrival = from Accept to the first "Driver arrived". Driver wait = from "Driver arrived" until Ready was pressed (0 when the food was ready first). ' +
      'Print time = from the order coming in to its first ticket that really printed. Compared with: the same dates moved back; while today (or this week / month) is still running it is compared up to the same moment. Late % differences are in points. Moments recorded from build rhea-132 on; older orders show as not recorded.</p>';
  }

  /**
   * One difference line: [kind] count (more is better), time (less is better) or pct (late %, less is better, in points).
   * Says it in words and with an arrow, never by colour alone.
   */
  function delta(kind, cur, prev, have) {
    if (!S.prevRange) return '';
    if (!have) return '<p class="delta same">No numbers for ' + esc(S.prevRange.label) + '</p>';
    const diff = cur - prev;
    const same = kind === 'pct' ? Math.abs(diff) < 0.05 : kind === 'time' ? Math.abs(diff) < 1000 : diff === 0;
    const was = kind === 'pct' ? pct(prev) : kind === 'time' ? dur(prev) : n0(prev);
    if (same) return '<p class="delta same">Same as before (' + was + ')</p>';
    const better = kind === 'count' ? diff > 0 : diff < 0;
    const amount = kind === 'pct' ? (Math.round(Math.abs(diff) * 10) / 10).toLocaleString() + ' pts'
      : kind === 'time' ? dur(Math.abs(diff))
      : (prev > 0 ? Math.round(Math.abs(diff) * 100 / prev) + '%' : n0(Math.abs(diff)));
    return '<p class="delta ' + (better ? 'good' : 'worse') + '">' + icon(diff > 0 ? 'up' : 'down') + '<span>' + (diff > 0 ? 'Up ' : 'Down ') + amount +
      ' (' + was + ' before, ' + (better ? 'better' : 'worse') + ')</span></p>';
  }

  function kpisHTML(m, pm) {
    const k = (title, big, line, bad, dl) => '<div class="kpi"><h3>' + title + '</h3><div class="big num' + (bad ? ' bad' : '') + '">' + big + '</div><p>' + line + '</p>' + (dl || '') + '</div>';
    const p0 = pm || null;
    const pr = m.prep, ac = m.accept, dr = m.driver, p = m.print;
    return '<div class="kpis">' +
      k('Items sold', n0(m.items), '<b class="num">' + n0(m.orders) + '</b> orders' + (m.cancelled ? ' · <b class="num">' + n0(m.cancelled) + '</b> cancelled' : ''), false,
        delta('count', m.items, p0 ? p0.items : 0, !!p0 && (p0.orders + p0.cancelled) > 0)) +
      k('Ready late', pr.judged ? pct(pr.latePct) : '–', pr.judged
        ? '<b class="num">' + n0(pr.late) + '</b> of ' + n0(pr.judged) + ' · total <b class="num">' + dur(pr.totalOverMs) + '</b> · avg <b class="num">' + dur(pr.avgOverMs) + '</b> over'
        : 'No order with a deadline was marked Ready yet', pr.late > 0,
        pr.judged ? delta('pct', pr.latePct, p0 ? p0.prep.latePct : 0, !!p0 && p0.prep.judged > 0) : '') +
      k('Accept late', ac.clockN ? pct(ac.latePct) : '–', ac.clockN
        ? '<b class="num">' + n0(ac.late) + '</b> of ' + n0(ac.clockN) + ' · total <b class="num">' + dur(ac.totalLateMs) + '</b> · avg <b class="num">' + dur(ac.avgLateMs) + '</b> late'
        : 'No accept countdown recorded yet', ac.late > 0,
        ac.clockN ? delta('pct', ac.latePct, p0 ? p0.accept.latePct : 0, !!p0 && p0.accept.clockN > 0) : '') +
      k('Preparation', pr.n ? dur(pr.avgMs) : '–', pr.n
        ? 'average to Ready · on time with <b class="num">' + dur(pr.avgLeftMs) + '</b> left on average' + (pr.noReady ? ' · ' + n0(pr.noReady) + ' without a Ready time' : '')
        : 'No order marked Ready yet', false,
        pr.n ? delta('time', pr.avgMs, p0 ? p0.prep.avgMs : 0, !!p0 && p0.prep.n > 0) : '') +
      k('Driver wait', dr.waitN ? dur(dr.avgWaitMs) : '–', dr.waitN
        ? 'average until Ready · <b class="num">' + n0(dr.waited) + '</b> of ' + n0(dr.waitN) + ' drivers waited · arrived <b class="num">' + dur(dr.avgArriveMs) + '</b> after Accept'
        : (dr.arrivedN ? n0(dr.arrivedN) + ' arrivals, none with a Ready time yet' : 'No driver arrival recorded yet'), false,
        dr.waitN ? delta('time', dr.avgWaitMs, p0 ? p0.driver.avgWaitMs : 0, !!p0 && p0.driver.waitN > 0) : '') +
      k('Print time', p.n ? dur(p.avgMs) : '–', p.n
        ? 'average to the first printed ticket · ' + n0(p.n) + ' printed' + (p.notPrinted ? ' · <b class="num">' + n0(p.notPrinted) + '</b> not printed' : '')
        : 'No printed ticket recorded yet', false,
        p.n ? delta('time', p.avgMs, p0 ? p0.print.avgMs : 0, !!p0 && p0.print.n > 0) : '') +
      '</div>';
  }

  function platformsHTML(d) {
    if (S.store) return '';
    const plats = PORDER.filter((p) => (d.platforms || {})[p] && (!S.plat || S.plat === p));
    const total = plats.reduce((a, p) => a + d.platforms[p].items, 0) || 1;
    return '<section><h2>Items sold by platform</h2><div class="share">' + plats.map((p) => {
      const m = d.platforms[p], w = Math.round(m.items * 1000 / total) / 10;
      return '<div class="line"><span class="name"><span class="sw" style="background:' + PLAT[p].color + '"></span>' + PLAT[p].label + '</span>' +
        '<div class="track" aria-hidden="true"><div class="fill" style="width:' + w + '%;background:' + PLAT[p].color + '"></div></div>' +
        '<span class="val num"><b>' + n0(m.items) + '</b> items <small>· ' + w + '% · ' + plural(m.orders, 'order') +
          (S.prev ? ' · ' + n0(((S.prev.platforms || {})[p] || { items: 0 }).items) + ' before' : '') + '</small></span></div>';
    }).join('') + '</div></section>';
  }

  function seriesHTML(d) {
    const s = d.series; if (!s || !s.buckets || !s.buckets.length || S.store) return '';
    const plats = PORDER.filter((p) => !S.plat || S.plat === p);
    const vals = s.buckets.map((b) => plats.map((p) => (b.items || {})[p] || 0));
    const max = Math.max(1, ...vals.map((v) => v.reduce((a, x) => a + x, 0)));
    const W = Math.max(300, Math.min(1180, (document.querySelector('.wrap') || document.body).clientWidth - 32 || 720)), H = 220, L = 34, B = 26, T = 10, n = s.buckets.length, gap = n > 40 ? 1 : 3, bw = Math.max(2, (W - L) / n - gap);
    const hour = s.unit === 'hour';
    const lbl = (t) => { const x = new Date(t); return hour ? String(x.getHours()).padStart(2, '0') : x.getDate() + '/' + (x.getMonth() + 1); };
    const every = Math.ceil(n / (hour ? 8 : 10));
    let bars = '', labels = '';
    s.buckets.forEach((b, i) => {
      let y = H - B; const x = L + i * ((W - L) / n) + gap / 2;
      plats.forEach((p, j) => { const v = vals[i][j]; if (!v) return; const h = (H - B - T) * v / max; y -= h; bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + PLAT[p].color + '"><title>' + esc(lbl(b.t) + (hour ? ':00' : '') + ' · ' + PLAT[p].label + ': ' + v + ' items') + '</title></rect>'; });
      if (i % every === 0) labels += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" font-size="12" text-anchor="middle">' + lbl(b.t) + '</text>';
    });
    const grid = '<line x1="' + L + '" x2="' + W + '" y1="' + (H - B) + '" y2="' + (H - B) + '" stroke="var(--line)"/><line x1="' + L + '" x2="' + W + '" y1="' + T + '" y2="' + T + '" stroke="var(--line)" stroke-dasharray="3 4"/>' +
      '<text x="' + (L - 6) + '" y="' + (T + 4) + '" font-size="12" text-anchor="end">' + max + '</text><text x="' + (L - 6) + '" y="' + (H - B) + '" font-size="12" text-anchor="end">0</text>';
    const total = vals.reduce((a, v) => a + v.reduce((x, y) => x + y, 0), 0);
    return '<section><h2>Items sold per ' + (hour ? 'hour' : 'day') + '</h2><p class="hint">By the time the order came in.</p>' +
      '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(total + ' items sold, per ' + (hour ? 'hour' : 'day') + ', by platform') + '">' + grid + bars + labels + '</svg></div>' +
      '<div class="legend">' + plats.map((p) => '<span><span class="sw" style="background:' + PLAT[p].color + '"></span>' + PLAT[p].label + '</span>').join('') + '</div></section>';
  }

  function storesHTML(d) {
    const rows = (d.stores || []).filter((s) => (!S.plat || s.platform === S.plat) && (!S.store || s.key === S.store));
    if (!rows.length) return '';
    const cell = (v, sub, bad) => '<td class="num' + (bad ? ' bad' : '') + '">' + v + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</td>';
    return '<section><h2>Stores</h2><p class="hint">Each store on each platform. Late and over times are against the deadline of the app; arrival and wait come from the driver\'s first "arrived".</p>' +
      '<div class="tbl-wrap"><table><thead><tr><th scope="col">Store</th><th scope="col">Items</th><th scope="col">Orders</th><th scope="col">Preparation</th><th scope="col">Ready late</th><th scope="col">Accept late</th><th scope="col">Driver arrival</th><th scope="col">Driver wait</th><th scope="col">Print</th></tr></thead><tbody>' +
      rows.map((s) => {
        const m = s.m, pr = m.prep, ac = m.accept, dr = m.driver, p = m.print;
        return '<tr><td><span class="store-name"><span class="sw" style="background:' + hex6(s.color) + '"></span>' + esc(s.name) + '</span><span class="sub">' + esc((PLAT[s.platform] || {}).label || s.platform) + '</span></td>' +
          cell(n0(m.items), [S.prev ? n0(((S.prev.stores || []).find((x) => x.key === s.key) || { m: { items: 0 } }).m.items) + ' before' : '', m.cancelled ? n0(m.cancelled) + ' cancelled' : ''].filter(Boolean).join(' · ')) + cell(n0(m.orders)) +
          cell(pr.n ? dur(pr.avgMs) : '–', pr.onTime ? dur(pr.avgLeftMs) + ' left' : '') +
          cell(pr.judged ? pct(pr.latePct) : '–', pr.late ? n0(pr.late) + ' · ' + dur(pr.totalOverMs) + ' over' : '', pr.late > 0) +
          cell(ac.clockN ? pct(ac.latePct) : '–', ac.late ? n0(ac.late) + ' · ' + dur(ac.totalLateMs) : '', ac.late > 0) +
          cell(dr.arrivedN ? dur(dr.avgArriveMs) : '–', dr.arrivedN ? n0(dr.arrivedN) + ' arrived' : '') +
          cell(dr.waitN ? dur(dr.avgWaitMs) : '–', dr.waited ? n0(dr.waited) + ' waited' : '') +
          cell(p.n ? dur(p.avgMs) : '–', p.notPrinted ? n0(p.notPrinted) + ' not printed' : '') + '</tr>';
      }).join('') + '</tbody></table></div></section>';
  }

  function productsHTML(d) {
    const plats = PORDER.filter((p) => (d.platforms || {})[p] && (!S.plat || S.plat === p));
    const qtyOf = (pr) => S.store ? (pr.store || {})[S.store] || 0 : S.plat ? (pr.plat || {})[S.plat] || 0 : pr.qty;
    const list = (d.products || []).map((pr) => [pr, qtyOf(pr)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    if (!list.length) return '';
    const shown = S.prodAll ? list : list.slice(0, 15);
    const showCols = !S.store && plats.length > 1;
    const prevQty = {}; if (S.prev) (S.prev.products || []).forEach((pr) => { prevQty[pr.name.trim().replace(/\s+/g, ' ').toLowerCase()] = qtyOf(pr); });
    const before = (pr) => prevQty[pr.name.trim().replace(/\s+/g, ' ').toLowerCase()] || 0;
    return '<section><h2>Top products</h2><p class="hint">By the item name on the ticket. The same name with other capitals or spaces counts as one product.</p>' +
      '<div class="tbl-wrap"><table><thead><tr><th scope="col">Product</th><th scope="col">Sold</th>' + (S.prev ? '<th scope="col">Before</th>' : '') + (showCols ? plats.map((p) => '<th scope="col">' + PLAT[p].label + '</th>').join('') : '') + '</tr></thead><tbody>' +
      shown.map(([pr, q], i) => '<tr><td><span class="num">' + (i + 1) + '.</span> ' + esc(pr.name) + '</td><td class="num"><b>' + n0(q) + '</b></td>' + (S.prev ? '<td class="num">' + n0(before(pr)) + '</td>' : '') +
        (showCols ? plats.map((p) => '<td class="num">' + (((pr.plat || {})[p]) ? n0(pr.plat[p]) : '–') + '</td>').join('') : '') + '</tr>').join('') +
      '</tbody></table></div>' +
      (list.length > 15 ? '<div class="more"><button class="pick" data-act="prodAll">' + (S.prodAll ? 'Show the top 15' : 'Show all ' + n0(list.length) + ' products') + '</button></div>' : '') + '</section>';
  }

  // ------------------------------------------------------------------ events
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act, arg = el.dataset.arg;
    switch (a) {
      case 'reload': return load();
      case 'range': S.range = arg; LS.set('dashRange', arg); if (arg === 'custom' && !S.from) { S.from = S.to = ymd(new Date()); } return load();
      case 'plat': S.plat = arg; S.store = ''; LS.set('dashPlat', arg); LS.set('dashStore', ''); return render();
      case 'theme': LS.set('theme', arg); return render();
      case 'look': { const i = arg.indexOf(':'); LS.set(arg.slice(0, i), arg.slice(i + 1)); return render(); }
      case 'cmp': S.cmp = arg; LS.set('dashCmp', arg); return load();
      case 'prodAll': S.prodAll = !S.prodAll; return render();
      case 'relogin': LS.set('token', ''); S.err = 'login'; return render();
      default: return undefined;
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const k = f.dataset.form;
    if (k === 'code') {
      const v = ($('#dcode').value || '').replace(/\D/g, '');
      if (v.length !== 6) { S.codeErr = 'The code has 6 digits, e.g. 482193.'; return render(); }
      LS.set('code', v); S.codeErr = ''; return load();
    }
    if (k === 'login') {
      const n = ($('#dname').value || '').trim(), p = ($('#dpin').value || '').trim();
      if (!n || !p) { S.loginErr = 'Type your name and PIN.'; return render(); }
      return login(n, p, $('#dkeep').checked);
    }
    if (k === 'addr') {
      const v = ($('#daddr').value || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
      if (!/^[A-Za-z0-9.\-]+(:\d{2,5})?$/.test(v)) { S.addrErr = 'Type it like 100.101.102.103:8765'; return render(); }
      LS.set('dashAddr', v); S.addrErr = '';
      location.href = 'http://' + (v.indexOf(':') < 0 ? v + ':8765' : v) + '/stats.html';
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'dstore') { S.store = t.value; LS.set('dashStore', t.value); render(); }
    if (t.id === 'dfrom' || t.id === 'dto') { S[t.id === 'dfrom' ? 'from' : 'to'] = t.value; LS.set(t.id === 'dfrom' ? 'dashFrom' : 'dashTo', t.value); load(); }
  });
  document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.look')) LS.set('dashLookOpen', e.target.open ? '1' : '0'); }, true);

  // fresh numbers every minute while the page is open and the dates include now; nothing while it is hidden
  setInterval(() => {
    if (document.hidden || S.loading) return;
    const [, t] = rangeOf();
    if (+t > Date.now() && Date.now() - S.at > 55000) load();
  }, 5000);
  // the chart is drawn at the page's width: redraw when it changes (rotation, window size)
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) > 40 && S.data) { lastW = window.innerWidth; render(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.at > 55000) load(); });

  applyLook();
  load();
})();
