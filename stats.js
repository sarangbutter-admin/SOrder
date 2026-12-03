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
    bag: 'M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6-2c1.1 0 2 .9 2 2h-4c0-1.1.9-2 2-2zm6 16H6V8h2v2c0 .55.45 1 1 1s1-.45 1-1V8h4v2c0 .55.45 1 1 1s1-.45 1-1V8h2v12z',
    timer: 'M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61l1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9 9-4.03 9-9c0-2.12-.74-4.07-1.97-5.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    prep: 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
    bike: 'M15.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM5 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5zm5.8-10l2.4-2.4.8.8c1.3 1.3 3 2.1 5.1 2.1V9c-1.5 0-2.7-.6-3.6-1.5l-1.9-1.9c-.5-.4-1-.6-1.6-.6s-1.1.2-1.4.6L7.8 8.4c-.4.4-.6.9-.6 1.4 0 .6.2 1.1.6 1.4L11 14v5h2v-6.2l-2.2-2.3zM19 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5z',
    print: 'M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z',
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    moon: 'M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z',
    sun: 'M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37a.996.996 0 0 0-1.41 0 .996.996 0 0 0 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 0 0 0-1.41l-1.06-1.06zm1.06-10.96a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36a.996.996 0 0 0 0-1.41.996.996 0 0 0-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z',
    full: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
    exitFull: 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z',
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
  // build D2: inside the Rhea app (KDS): the app hands over its login once (#t=…) and shows its own "Switch to KDS" button
  const APP = params.get('app') === '1';
  if (location.hash.indexOf('#t=') === 0) {
    LS.set('token', location.hash.slice(3));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* old browser */ }
  }
  /** Opened from https (the SOrder copy, installable as an app): it cannot read the KDS itself, it opens the KDS's own dashboard page. */
  const HOSTED = location.protocol === 'https:';

  // ------------------------------------------------------------------ look (saved on this browser)
  const S = {
    range: LS.get('dashRange') || 'today', from: LS.get('dashFrom') || '', to: LS.get('dashTo') || '',
    plat: LS.get('dashPlat') || '', store: LS.get('dashGroup') || '', // build S5: a store is its name, its platforms inside it
    data: null, err: null, loading: false, at: 0, prodAll: false,
    cmp: LS.get('dashCmp') || 'auto', prev: null, prevRange: null,
    edit: null, editMsg: '', saving: false, // build DT: the Colours editor
    menu: false, // build D3: the menu (look, colours, the guide) is open
  };
  // ------------------------------------------------------------------ build DT: colour themes (saved on the KDS tablet, the same for every phone)
  const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
  const rgb = (h) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const toHex = (c) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('').toUpperCase();
  /** a mixed with b: t = how much of a. */
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v * t + y[i] * (1 - t))); };
  const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const COFFEE = '#2B1D16', OAT = '#F3ECE0';
  const isDarkBg = (bg) => lum(bg) < 0.2;
  /** Every colour of the page from a theme's three: words, lines, cards and the words on a main-colour button follow the background. */
  function paletteOf(t) {
    const dark = isDarkBg(t.bg), text = dark ? OAT : COFFEE;
    const ink = ratio('#111111', t.main) >= ratio('#FFFFFF', t.main) ? '#111111' : '#FFFFFF';
    return {
      dark, '--bg': t.bg, '--text': text, '--muted': mix(text, t.bg, dark ? 0.74 : 0.72), '--line': mix(text, t.bg, dark ? 0.2 : 0.16),
      '--surface': dark ? mix(text, t.bg, 0.07) : mix('#FFFFFF', t.bg, 0.62), '--chip': mix(text, t.bg, 0.1), '--chip-hover': mix(text, t.bg, 0.16),
      '--main': t.main, '--main-ink': ink, '--main-soft': mix(t.main, t.bg, dark ? 0.2 : 0.14), '--second': t.second, '--third': mix(text, t.bg, 0.55),
      '--focus': t.main, '--selection': mix(t.main, t.bg, 0.35),
    };
  }
  const VARS = ['--bg', '--text', '--muted', '--line', '--surface', '--chip', '--chip-hover', '--main', '--main-ink', '--main-soft', '--second', '--third', '--focus', '--selection'];
  /** The themes in use: the editor's while it is open (live preview), else the tablet's. */
  const themesNow = () => S.edit || (S.data && S.data.themes) || null;
  const themed = () => !!themesNow() && (LS.get('dashColours') || 'store') === 'store' && LS.get('dashContrast') !== 'high';
  function themeOf(key) {
    const th = themesNow(); if (!th) return null;
    const i = key && th.stores && th.stores[key] != null ? th.stores[key] : th.all;
    return th.themes[Math.max(0, Math.min(th.themes.length - 1, i | 0))];
  }
  /**
   * Build D3: dark or light picked with the sun / moon ('dark' / 'light'; unset = follow the theme). A store keeps its main and second colour;
   * only the background changes (coffee or oat milk). A colour that would be faint there is deepened or lightened until it reads (3:1).
   */
  const modeNow = () => { const m = LS.get('dashMode'); return m === 'dark' || m === 'light' ? m : ''; };
  function forMode(t, mode) {
    if (!t || !mode || isDarkBg(t.bg) === (mode === 'dark')) return t;
    const dark = mode === 'dark', bg = dark ? COFFEE : OAT, toward = dark ? '#FFFFFF' : '#000000';
    const fit = (c) => { let x = c; for (let k = 1; k <= 10 && ratio(x, bg) < 3; k++) x = mix(toward, c, k / 10); return x; };
    return Object.assign({}, t, { bg, main: fit(t.main), second: fit(t.second) });
  }
  /** Chart colours, one per platform: the theme's main, second and a quiet third; the platforms' own colours on the plain look. */
  function pc(p) {
    if (!themed()) return PLAT[p].color;
    return ['var(--main)', 'var(--second)', 'var(--third)'][PORDER.indexOf(p)] || 'var(--third)';
  }

  function applyLook() {
    const r = document.documentElement;
    const t = LS.get('theme'); // shared with the kitchen screen
    let dark = t ? t !== 'LIGHT' : !(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
    if (modeNow()) dark = modeNow() === 'dark'; // build D3: the sun / moon wins on the plain look too
    VARS.forEach((v) => r.style.removeProperty(v));
    r.removeAttribute('data-themed');
    if (themed()) {
      const pal = paletteOf(forMode(themeOf(S.store), modeNow()));
      VARS.forEach((v) => r.style.setProperty(v, pal[v]));
      dark = pal.dark; r.setAttribute('data-themed', '1');
    }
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
        if (!APP && !LS.get('dashGuideSeen')) setTimeout(startGuide, 400); // build D3: the first visit in a browser (the app runs its own first)
        if (S.store && !(j.stores || []).some((x) => x.key === S.store)) { S.store = ''; LS.set('dashGroup', ''); }
        S.prev = b && b.r.ok ? b.j : null; S.prevRange = S.prev ? c : null;
      }
    } catch (e) { S.err = 'down'; }
    S.loading = false; render();
  }

  /** Build S5: a store (by name) of an answer. */
  const storeOf = (d) => (S.store && d ? (d.stores || []).find((x) => x.key === S.store) : null);
  /** The numbers for what is picked: all, one platform, one store, or one store on one platform. Each carries what was not counted. */
  function picked(d) {
    if (!d) return null;
    if (S.store) {
      const s = storeOf(d); if (!s) return null;
      if (S.plat) { const p = (s.platforms || {})[S.plat]; return p ? p.m : null; }
      return s.m;
    }
    if (S.plat) return (d.platforms || {})[S.plat] || null;
    return Object.assign({ skipped: d.skipped }, d.all);
  }
  /** "2 test orders · 1 duplicate", or '' when nothing was left out. */
  function skippedText(m) {
    const k = m && m.skipped; if (!k || !(k.test || k.duplicates)) return '';
    return [k.test ? plural(k.test, 'test order') : '', k.duplicates ? plural(k.duplicates, 'duplicate') : ''].filter(Boolean).join(' · ');
  }

  // ------------------------------------------------------------------ rendering
  function render() {
    applyLook();
    const d = S.data;
    // build D3: one slim bar. Inside the app the app's own bar carries these buttons, so the page has none.
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const fsOk = !APP && !HOSTED && document.fullscreenEnabled, fsOn = !!document.fullscreenElement;
    const head = APP ? '' : '<div class="bar-top">' +
      (d ? '<button class="icon-btn" data-act="menu" aria-label="Menu: look, colours, guide" aria-expanded="' + S.menu + '">' + icon('menu') + '</button>'
        : HOSTED ? '' : '<a class="icon-btn" href="./" aria-label="Back to the kitchen screen">' + icon('back') + '</a>') +
      '<h1>Dashboard<small>' + esc(d ? (d.name || 'KDS') + ', updated ' + hm(S.at) : 'Rhea') + '</small></h1>' +
      (HOSTED ? '' : '<button class="icon-btn' + (S.loading ? ' spin' : '') + '" data-act="reload" aria-label="Refresh the numbers">' + icon('refresh') + '</button>') +
      '<button class="icon-btn" data-act="mode" aria-label="' + (dark ? 'Light background' : 'Dark background') + '">' + icon(dark ? 'sun' : 'moon') + '</button>' +
      (fsOk ? '<button class="icon-btn" data-act="full" aria-label="' + (fsOn ? 'Leave full screen' : 'Full screen') + '">' + icon(fsOn ? 'exitFull' : 'full') + '</button>' : '') + '</div>';
    let body;
    if (HOSTED) body = launcherHTML();
    else if (S.err && S.err !== 'down' || (S.err === 'down' && !d)) body = errorHTML();
    else if (!d) body = '<p class="empty">Loading…</p>';
    else body = (S.err === 'down' ? '<p class="how" role="status">The KDS tablet did not answer just now; showing the last numbers.</p>' : '') + controlsHTML(d) + dashHTML(d);
    // the menu keeps its scroll and the button that had the focus when a choice in it draws the page again
    const dr = $('.dmenu'), top = dr ? dr.scrollTop : 0, fa = document.activeElement, fk = fa && fa.dataset && fa.dataset.act ? '[data-act="' + fa.dataset.act + '"]' + (fa.dataset.arg != null ? '[data-arg="' + fa.dataset.arg + '"]' : '') : '';
    $('#app').innerHTML = '<div class="wrap">' + head + body + '<footer>Built by Pendekar SarBut, Inc. All rights reserved © 2026</footer></div>' + (S.menu && d ? menuHTML(d) : '');
    document.body.classList.toggle('locked', !!(S.menu && d));
    const dr2 = $('.dmenu');
    if (dr2) { dr2.scrollTop = top; const f = fk && dr2.querySelector(fk); if (f) f.focus(); else if (!dr) dr2.querySelector('.icon-btn[data-act="menuClose"]').focus(); }
  }

  /** Build D3 (owner): the menu at the top left: the look, each store's colours, the guide again, and (browser) back to the kitchen screen. */
  function menuHTML(d) {
    const pick = (act, val, cur, label) => '<button class="pick" data-act="' + act + '" data-arg="' + esc(val) + '" aria-pressed="' + (cur ? 'true' : 'false') + '">' + esc(label) + '</button>';
    const look = (key, val, label) => pick('look', key + ':' + val, (LS.get(key) || ({ dashFont: 'system', dashSize: 'm', dashContrast: 'normal' }[key])) === val, label);
    return '<div class="scrim" data-act="menuClose"></div><aside class="drawer dmenu" role="dialog" aria-modal="true" aria-labelledby="dmenu-t">' +
      '<div class="dmenu-head"><h2 id="dmenu-t">Menu</h2><button class="icon-btn" data-act="menuClose" aria-label="Close the menu">' + icon('close') + '</button></div>' +
      '<section class="look"><h3>Look</h3><div class="look-grid">' +
        '<div><div class="lbl">Colours</div><div class="seg">' + (d.themes ? pick('colours', 'store', themed(), 'Store themes') : '') +
          pick('colours', 'plain', !themed(), 'Plain') + '</div>' +
          (LS.get('dashContrast') === 'high' && d.themes ? '<p class="cnote">High contrast uses plain black and white, so the store themes rest until it is Normal.</p>' : '') + '</div>' +
        '<div><div class="lbl">Dark or light</div><div class="seg">' + pick('dmode', '', !modeNow(), themed() ? 'As the theme' : 'As the phone') +
          pick('dmode', 'dark', modeNow() === 'dark', 'Dark') + pick('dmode', 'light', modeNow() === 'light', 'Light') + '</div>' +
          (themed() && modeNow() ? '<p class="cnote">Each store keeps its own colours on the ' + (modeNow() === 'dark' ? 'coffee' : 'oat milk') + ' background; a colour too faint there is made deeper or lighter.</p>' : '') + '</div>' +
        '<div><div class="lbl">Contrast</div><div class="seg">' + look('dashContrast', 'normal', 'Normal') + look('dashContrast', 'high', 'High') + '</div></div>' +
        '<div><div class="lbl">Font</div><div class="seg">' + look('dashFont', 'system', 'System') + look('dashFont', 'readable', 'Easy to read') + look('dashFont', 'mono', 'Monospace') + '</div></div>' +
        '<div><div class="lbl">Text size</div><div class="seg">' + look('dashSize', 's', 'Small') + look('dashSize', 'm', 'Normal') + look('dashSize', 'l', 'Large') + look('dashSize', 'xl', 'Extra large') + '</div></div>' +
      '</div></section>' + coloursHTML(d) +
      '<hr><button class="item-btn" data-act="guide">Show the guide again</button>' +
      (APP ? '' : '<a class="item-btn" href="./">' + icon('back') + 'Back to the kitchen screen</a>') +
      '</aside>';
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
      case 'login': return panel('Log in', 'Managers and the owner only. Use the name and PIN of a user in KDS → Settings → Users and roles.',
        '<form class="form" data-form="login"><label class="lbl" for="dname">Name</label><input id="dname" autocomplete="username" value="' + esc(LS.get('dashName') || '') + '" placeholder="e.g. Janet">' +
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
    const st = storeOf(d);
    return '<div class="controls">' +
      '<div class="row"><div class="seg" role="group" aria-label="Dates">' + RANGES.map(([k, l]) => pick('range', k, S.range === k, l)).join('') + '</div></div>' +
      '<div class="row"><span class="field">Compare with</span><div class="seg" role="group" aria-label="Compare with">' +
        cmpOptions().map(([k, l]) => pick('cmp', k, cmpKind() === k, l)).join('') + pick('cmp', 'off', !cmpKind(), 'Off') + '</div></div>' +
      (S.range === 'custom' ? '<div class="row"><label class="field">From <input type="date" id="dfrom" value="' + esc(S.from) + '"></label><label class="field">To <input type="date" id="dto" value="' + esc(S.to) + '"></label></div>' : '') +
      // build S5: the store first (every store of the KDS, by name), then its platforms; all three platforms always
      '<div class="row"><label class="field">Store <select id="dstore"><option value="">All stores</option>' +
          (d.stores || []).map((s) => '<option value="' + esc(s.key) + '"' + (S.store === s.key ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') +
        '</select></label>' +
      '<div class="seg" role="group" aria-label="Platform">' + pick('plat', '', !S.plat, st ? 'All its platforms' : 'All platforms') +
        PORDER.map((p) => {
          const off = st && !(st.platforms || {})[p];
          return off ? '<button class="pick" disabled aria-disabled="true" title="' + esc(st.name + ' is not set up on ' + PLAT[p].label) + '"><span class="dot" style="background:' + pc(p) + '"></span>' + PLAT[p].label + ' · not set up</button>'
            : pick('plat', p, S.plat === p, PLAT[p].label, pc(p));
        }).join('') + '</div></div>' +
      '</div>';
  }

  // ------------------------------------------------------------------ build DT: the Colours editor (Managers and the owner; saved on the tablet)
  const PARTS = [['bg', 'Background'], ['main', 'Main (buttons, first bars)'], ['second', 'Second (other bars, rings)']];
  function themeNote(t) {
    const out = [];
    [['main', 'Main'], ['second', 'Second']].forEach(([k, l]) => {
      const r = ratio(t[k], t.bg);
      out.push(r < 3 ? '<span class="warnnote">' + l + ' is faint on this background (' + r.toFixed(1) + ':1; bars need 3:1). Pick a ' + (isDarkBg(t.bg) ? 'lighter' : 'darker') + ' colour.</span>'
        : l + ' ' + r.toFixed(1) + ':1 ✓');
    });
    return 'Words ' + ratio(isDarkBg(t.bg) ? OAT : COFFEE, t.bg).toFixed(1) + ':1 ✓ · ' + out.join(' · ');
  }
  function previewHTML(t) {
    const p = paletteOf(t);
    return '<div class="preview" style="background:' + p['--surface'] + ';color:' + p['--text'] + ';border-color:' + p['--line'] + '" aria-hidden="true">' +
      '<span class="pv-title">Items sold <b>128</b></span>' +
      '<span class="pv-bars"><i style="height:70%;background:' + t.main + '"></i><i style="height:45%;background:' + t.second + '"></i><i style="height:90%;background:' + t.main + '"></i><i style="height:30%;background:' + t.second + '"></i><i style="height:60%;background:' + p['--third'] + '"></i></span>' +
      '<span class="pv-btn" style="background:' + t.main + ';color:' + p['--main-ink'] + '">Button</span></div>';
  }
  function coloursHTML(d) {
    const th = themesNow(); if (!th || HOSTED) return '';
    const opts = (cur) => th.themes.map((t, i) => '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(t.name) + '</option>').join('');
    const trio = (t) => '<span class="trio" aria-hidden="true"><span class="sw" style="background:' + t.bg + '"></span><span class="sw" style="background:' + t.main + '"></span><span class="sw" style="background:' + t.second + '"></span></span>';
    const assignRow = (key, label) => {
      const cur = key && th.stores && th.stores[key] != null ? th.stores[key] : (key ? -1 : th.all);
      const shown = cur < 0 ? th.all : cur;
      return '<div class="arow"><label class="field" for="as-' + esc(key || 'all') + '"><span class="aname">' + esc(label) + '</span></label>' +
        '<select id="as-' + esc(key || 'all') + '" data-assign="' + esc(key) + '">' + (key ? '<option value="-1"' + (cur < 0 ? ' selected' : '') + '>Same as All stores</option>' : '') + opts(cur) + '</select>' + trio(th.themes[shown]) + '</div>';
    };
    const cards = th.themes.map((t, i) => '<fieldset class="tcard" data-card="' + i + '"><legend>Theme ' + (i + 1) + '</legend>' +
      '<label class="lbl" for="tn-' + i + '">Name</label><input id="tn-' + i + '" class="tname" data-tf="name" data-i="' + i + '" maxlength="24" value="' + esc(t.name) + '">' +
      '<div data-pv="' + i + '">' + previewHTML(t) + '</div>' +
      PARTS.map(([k, l]) => '<div class="crow"><label for="tc-' + i + k + '">' + l + '</label>' +
        '<input type="color" id="tc-' + i + k + '" data-tf="' + k + '" data-i="' + i + '" value="' + esc(t[k]).toLowerCase() + '">' +
        '<input class="hex num" data-tf="' + k + '" data-i="' + i + '" value="' + esc(t[k]) + '" maxlength="7" aria-label="' + l + ' of theme ' + (i + 1) + ' as #RRGGBB" spellcheck="false" autocomplete="off"></div>').join('') +
      '<p class="cnote" data-note="' + i + '">' + themeNote(t) + '</p>' +
      '<button class="pick" data-act="tReset" data-arg="' + i + '">Back to the built-in colours</button></fieldset>').join('');
    return '<details class="look colours"' + (LS.get('dashColoursOpen') === '1' ? ' open' : '') + '><summary>Colours for each store (every phone)</summary><div class="cgrid">' +
      '<p class="hint">Each store shows in its own theme when it is picked above. Changes show here at once; <b>Save for every phone</b> keeps them on the KDS tablet. Words, lines and button text follow the background by themselves.</p>' +
      '<h3>Which store uses which theme</h3><div class="assign">' + assignRow('', 'All stores') + (d.stores || []).map((st) => assignRow(st.key, st.name)).join('') + '</div>' +
      '<h3>The six themes</h3><div class="themes">' + cards + '</div>' +
      '<div class="row save">' + (S.edit ? '<button class="btnlink" data-act="tSave"' + (S.saving ? ' disabled' : '') + '>' + (S.saving ? 'Saving…' : 'Save for every phone') + '</button><button class="btnlink line" data-act="tUndo">Undo my changes</button>' : '<span class="cnote">No changes yet.</span>') + '</div>' +
      (S.editMsg ? '<p class="cnote" role="status">' + esc(S.editMsg) + '</p>' : '') + '</div></details>';
  }
  /** The editor's copy, made on the first change (the saved themes stay as they are until Save). */
  function editCopy() {
    if (!S.edit) S.edit = JSON.parse(JSON.stringify(S.data.themes));
    S.editMsg = '';
    return S.edit;
  }
  async function saveThemes() {
    if (!S.edit) return;
    S.saving = true; render();
    try {
      const headers = { 'x-code': LS.get('code'), 'content-type': 'application/json' };
      const token = LS.get('token'); if (token) headers['x-token'] = token;
      const r = await fetch('/api/dashThemes', { method: 'POST', headers, body: JSON.stringify({ themes: S.edit.themes, all: S.edit.all, stores: S.edit.stores }), cache: 'no-store' });
      let j = {}; try { j = await r.json(); } catch (e) { /* empty */ }
      if (r.ok && j.themes) {
        S.data.themes = j.themes; S.edit = null;
        S.editMsg = 'Saved: every phone shows these colours now.' + ((j.notTaken || []).length ? ' Not taken: ' + j.notTaken.join('; ') + '.' : '');
      } else if (r.status === 403) S.editMsg = 'Only Managers and the owner can change the colours. Nothing was saved.';
      else if (r.status === 401) S.editMsg = 'Log in again, then Save. Nothing was saved.';
      else S.editMsg = 'The KDS tablet said no (' + r.status + '). Nothing was saved; try again.';
    } catch (e) { S.editMsg = 'The KDS tablet did not answer. Nothing was saved; your changes are still here, try again.'; }
    S.saving = false; render();
  }

  function whatLabel(d) {
    const st = storeOf(d);
    if (st) return st.name + (S.plat ? ' on ' + PLAT[S.plat].label : ', all its platforms');
    if (S.plat) return PLAT[S.plat].label + ', all stores';
    return 'all stores and platforms';
  }

  function dashHTML(d) {
    const m = picked(d);
    const intro = '<p class="hint" style="margin:0 0 1rem">' + esc(rangeLabel()) + ' · ' + esc(whatLabel(d)) +
      (S.prevRange ? '<br>Compared with ' + esc(S.prevRange.label) + (S.prevRange.running ? ' (the same moment of that day)' : '') : '') + '</p>';
    const sk = skippedText(m);
    const skLine = sk ? '<p class="skipped" role="note">Not counted: ' + esc(sk) + ' (test orders and duplicates never count)</p>' : '';
    const st = storeOf(d);
    if (st && S.plat && !(st.platforms || {})[S.plat]) return intro + '<div class="panel"><h2>' + esc(st.name) + ' is not on ' + PLAT[S.plat].label + '</h2><p>This store is not set up on ' + PLAT[S.plat].label + ' on the KDS. When it is (same store name in Stores), it shows here by itself.</p></div>';
    if (!m || (m.orders + m.cancelled) === 0) return intro + skLine + '<div class="panel"><h2>No orders here yet</h2><p>No orders came in for ' + esc(rangeLabel()) + ' (' + esc(whatLabel(d)) + '). Pick other dates or All stores.</p></div>' + storesHTML(d);
    return intro + skLine + kpisHTML(m, picked(S.prev)) + platformsHTML(d) + seriesHTML(d) + storesHTML(d) + productsHTML(d) +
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
    const k = (title, big, line, bad, dl, ic) => '<div class="kpi"><div class="kpi-head"><span class="ic">' + icon(ic) + '</span><h3>' + title + '</h3></div><div class="big num' + (bad ? ' bad' : '') + '">' + big + '</div><p>' + line + '</p>' + (dl || '') + '</div>';
    const p0 = pm || null;
    const pr = m.prep, ac = m.accept, dr = m.driver, p = m.print;
    return '<div class="kpis">' +
      k('Items sold', n0(m.items), '<b class="num">' + n0(m.orders) + '</b> orders' + (m.cancelled ? ' · <b class="num">' + n0(m.cancelled) + '</b> cancelled' : ''), false,
        delta('count', m.items, p0 ? p0.items : 0, !!p0 && (p0.orders + p0.cancelled) > 0), 'bag') +
      k('Ready late', pr.judged ? pct(pr.latePct) : '–', pr.judged
        ? '<b class="num">' + n0(pr.late) + '</b> of ' + n0(pr.judged) + ' · total <b class="num">' + dur(pr.totalOverMs) + '</b> · avg <b class="num">' + dur(pr.avgOverMs) + '</b> over'
        : 'No order with a deadline was marked Ready yet', pr.late > 0,
        pr.judged ? delta('pct', pr.latePct, p0 ? p0.prep.latePct : 0, !!p0 && p0.prep.judged > 0) : '', 'timer') +
      k('Accept late', ac.clockN ? pct(ac.latePct) : '–', ac.clockN
        ? '<b class="num">' + n0(ac.late) + '</b> of ' + n0(ac.clockN) + ' · total <b class="num">' + dur(ac.totalLateMs) + '</b> · avg <b class="num">' + dur(ac.avgLateMs) + '</b> late'
        : 'No accept countdown recorded yet', ac.late > 0,
        ac.clockN ? delta('pct', ac.latePct, p0 ? p0.accept.latePct : 0, !!p0 && p0.accept.clockN > 0) : '', 'check') +
      k('Preparation', pr.n ? dur(pr.avgMs) : '–', pr.n
        ? 'average to Ready · on time with <b class="num">' + dur(pr.avgLeftMs) + '</b> left on average' + (pr.noReady ? ' · ' + n0(pr.noReady) + ' without a Ready time' : '')
        : 'No order marked Ready yet', false,
        pr.n ? delta('time', pr.avgMs, p0 ? p0.prep.avgMs : 0, !!p0 && p0.prep.n > 0) : '', 'prep') +
      k('Driver wait', dr.waitN ? dur(dr.avgWaitMs) : '–', dr.waitN
        ? 'average until Ready · <b class="num">' + n0(dr.waited) + '</b> of ' + n0(dr.waitN) + ' drivers waited · arrived <b class="num">' + dur(dr.avgArriveMs) + '</b> after Accept'
        : (dr.arrivedN ? n0(dr.arrivedN) + ' arrivals, none with a Ready time yet' : 'No driver arrival recorded yet'), false,
        dr.waitN ? delta('time', dr.avgWaitMs, p0 ? p0.driver.avgWaitMs : 0, !!p0 && p0.driver.waitN > 0) : '', 'bike') +
      k('Print time', p.n ? dur(p.avgMs) : '–', p.n
        ? 'average to the first printed ticket · ' + n0(p.n) + ' printed' + (p.notPrinted ? ' · <b class="num">' + n0(p.notPrinted) + '</b> not printed' : '')
        : 'No printed ticket recorded yet', false,
        p.n ? delta('time', p.avgMs, p0 ? p0.print.avgMs : 0, !!p0 && p0.print.n > 0) : '', 'print') +
      '</div>';
  }

  function platformsHTML(d) {
    // all three platforms, always (0 when none), or the chosen store's platforms
    const st = storeOf(d), pst = storeOf(S.prev);
    const rows = PORDER.filter((p) => !S.plat || S.plat === p).map((p) => {
      if (st) { const e = (st.platforms || {})[p]; return e ? [p, e.m, ((pst && pst.platforms || {})[p] || { m: { items: 0 } }).m] : null; }
      return [p, (d.platforms || {})[p] || { items: 0, orders: 0 }, ((S.prev && S.prev.platforms) || {})[p] || { items: 0 }];
    }).filter(Boolean);
    if (!rows.length) return '';
    const sum = rows.reduce((a, r) => a + (r[1].items || 0), 0), total = sum || 1;
    // build DT: a ring of the same shares (the bars beside it carry the names and numbers, so the ring is never the only way to read them)
    const R = 52, C = 2 * Math.PI * R, live = rows.filter((r) => (r[1].items || 0) > 0), gap = live.length > 1 ? 3 : 0;
    let off = 0;
    const segs = live.map(([p, m]) => {
      const len = C * m.items / total, seg = '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="' + pc(p) + '" stroke-width="18" stroke-dasharray="' + Math.max(0, len - gap).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 66 66)"/>';
      off += len; return seg;
    }).join('');
    const ring = '<div class="ring"><svg viewBox="0 0 132 132" role="img" aria-label="' + esc(rows.map(([p, m]) => PLAT[p].label + ' ' + Math.round((m.items || 0) * 100 / total) + '%').join(', ')) + '">' +
      '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="var(--chip)" stroke-width="18"/>' + segs +
      '<text x="66" y="66" text-anchor="middle" class="ring-big">' + n0(sum) + '</text><text x="66" y="84" text-anchor="middle" class="ring-sub">items</text></svg></div>';
    return '<section><h2>Items sold by platform' + (st ? ' · ' + esc(st.name) : '') + '</h2><div class="share-wrap">' + ring + '<div class="share">' + rows.map(([p, m, pm]) => {
      const w = Math.round((m.items || 0) * 1000 / total) / 10, sk = skippedText(m);
      return '<div class="line"><span class="name"><span class="sw" style="background:' + pc(p) + '"></span>' + PLAT[p].label + '</span>' +
        '<div class="track" aria-hidden="true"><div class="fill" style="width:' + w + '%;background:' + pc(p) + '"></div></div>' +
        '<span class="val num"><b>' + n0(m.items) + '</b> items <small>· ' + w + '% · ' + plural(m.orders || 0, 'order') +
          (S.prev ? ' · ' + n0(pm.items) + ' before' : '') + (sk ? ' · not counted: ' + esc(sk) : '') + '</small></span></div>';
    }).join('') + '</div></div></section>';
  }

  function seriesHTML(d) {
    const s = d.series; if (!s || !s.buckets || !s.buckets.length) return '';
    const st = storeOf(d);
    const plats = PORDER.filter((p) => (!S.plat || S.plat === p) && (!st || (st.platforms || {})[p]));
    // a chosen store: its own items per platform ("store|platform")
    const vals = s.buckets.map((b) => plats.map((p) => (S.store ? (b.store || {})[S.store + '|' + p] : (b.items || {})[p]) || 0));
    const max = Math.max(1, ...vals.map((v) => v.reduce((a, x) => a + x, 0)));
    const W = Math.max(300, Math.min(1180, (document.querySelector('.wrap') || document.body).clientWidth - 32 || 720)), H = 220, L = 34, B = 26, T = 10, n = s.buckets.length, gap = n > 40 ? 1 : 3, bw = Math.max(2, (W - L) / n - gap);
    const hour = s.unit === 'hour';
    const lbl = (t) => { const x = new Date(t); return hour ? String(x.getHours()).padStart(2, '0') : x.getDate() + '/' + (x.getMonth() + 1); };
    const every = Math.ceil(n / (hour ? 8 : 10));
    let bars = '', labels = '';
    s.buckets.forEach((b, i) => {
      let y = H - B; const x = L + i * ((W - L) / n) + gap / 2;
      plats.forEach((p, j) => { const v = vals[i][j]; if (!v) return; const h = (H - B - T) * v / max; y -= h; bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + pc(p) + '" stroke="var(--bg)" stroke-width="1"><title>' + esc(lbl(b.t) + (hour ? ':00' : '') + ' · ' + PLAT[p].label + ': ' + v + ' items') + '</title></rect>'; });
      if (i % every === 0) labels += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" font-size="12" text-anchor="middle">' + lbl(b.t) + '</text>';
    });
    const grid = '<line x1="' + L + '" x2="' + W + '" y1="' + (H - B) + '" y2="' + (H - B) + '" stroke="var(--line)"/><line x1="' + L + '" x2="' + W + '" y1="' + T + '" y2="' + T + '" stroke="var(--line)" stroke-dasharray="3 4"/>' +
      '<text x="' + (L - 6) + '" y="' + (T + 4) + '" font-size="12" text-anchor="end">' + max + '</text><text x="' + (L - 6) + '" y="' + (H - B) + '" font-size="12" text-anchor="end">0</text>';
    const total = vals.reduce((a, v) => a + v.reduce((x, y) => x + y, 0), 0);
    return '<section><h2>Items sold per ' + (hour ? 'hour' : 'day') + '</h2><p class="hint">By the time the order came in.</p>' +
      '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(total + ' items sold, per ' + (hour ? 'hour' : 'day') + ', by platform') + '">' + grid + bars + labels + '</svg></div>' +
      '<div class="legend">' + plats.map((p) => '<span><span class="sw" style="background:' + pc(p) + '"></span>' + PLAT[p].label + '</span>').join('') + '</div></section>';
  }

  function storesHTML(d) {
    // build S5: one row per store (by name) with its totals, its platforms underneath
    const list = (d.stores || []).filter((s) => !S.store || s.key === S.store);
    if (!list.length) return '';
    const cell = (v, sub, bad) => '<td class="num' + (bad ? ' bad' : '') + '">' + v + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</td>';
    const row = (cls, label, m, pm) => {
      const pr = m.prep, ac = m.accept, dr = m.driver, p = m.print;
      return '<tr class="' + cls + '"><td>' + label + '</td>' +
        cell(n0(m.items), [S.prev ? n0(pm ? pm.items : 0) + ' before' : '', m.cancelled ? n0(m.cancelled) + ' cancelled' : ''].filter(Boolean).join(' · ')) + cell(n0(m.orders)) +
        cell(pr.n ? dur(pr.avgMs) : '–', pr.onTime ? dur(pr.avgLeftMs) + ' left' : '') +
        cell(pr.judged ? pct(pr.latePct) : '–', pr.late ? n0(pr.late) + ' · ' + dur(pr.totalOverMs) + ' over' : '', pr.late > 0) +
        cell(ac.clockN ? pct(ac.latePct) : '–', ac.late ? n0(ac.late) + ' · ' + dur(ac.totalLateMs) : '', ac.late > 0) +
        cell(dr.arrivedN ? dur(dr.avgArriveMs) : '–', dr.arrivedN ? n0(dr.arrivedN) + ' arrived' : '') +
        cell(dr.waitN ? dur(dr.avgWaitMs) : '–', dr.waited ? n0(dr.waited) + ' waited' : '') +
        cell(p.n ? dur(p.avgMs) : '–', p.notPrinted ? n0(p.notPrinted) + ' not printed' : '') + '</tr>';
    };
    const body = list.map((s) => {
      const ps = (S.prev && (S.prev.stores || []).find((x) => x.key === s.key)) || null;
      const plats = PORDER.filter((p) => (s.platforms || {})[p] && (!S.plat || S.plat === p));
      const sc = themed() ? (themeOf(s.key) || {}).main : hex6(s.color);
      const name = '<span class="store-name"><span class="sw" style="background:' + sc + '"></span>' + esc(s.name) + '</span>';
      if (S.plat) { // one platform picked: the store's row is that platform
        const e = (s.platforms || {})[S.plat]; if (!e) return '';
        return row('', name + '<span class="sub">' + PLAT[S.plat].label + '</span>', e.m, ps && (ps.platforms || {})[S.plat] ? ps.platforms[S.plat].m : null);
      }
      return row('store-row', name + '<span class="sub">' + (plats.length ? plats.map((p) => PLAT[p].label).join(' · ') : 'no platform yet') + '</span>', s.m, ps ? ps.m : null) +
        plats.map((p) => {
          const e = s.platforms[p];
          const lbl = '<span class="plat-name"><span class="sw" style="background:' + pc(p) + '"></span>' + PLAT[p].label + '</span>' + (e.setUp ? '' : '<span class="sub">not in the KDS Stores list</span>');
          return row('plat-row', lbl, e.m, ps && (ps.platforms || {})[p] ? ps.platforms[p].m : null);
        }).join('');
    }).join('');
    if (!body) return '';
    return '<section><h2>Stores</h2><p class="hint">Each store with its platforms underneath. A store is its name in Stores: the same name on GrabFood, GoFood and ShopeeFood is one store. A new store shows here by itself. Late and over times are against the deadline of the app; arrival and wait come from the driver\'s first "arrived".</p>' +
      '<div class="tbl-wrap"><table><thead><tr><th scope="col">Store</th><th scope="col">Items</th><th scope="col">Orders</th><th scope="col">Preparation</th><th scope="col">Ready late</th><th scope="col">Accept late</th><th scope="col">Driver arrival</th><th scope="col">Driver wait</th><th scope="col">Print</th></tr></thead><tbody>' +
      body + '</tbody></table></div></section>';
  }

  function productsHTML(d) {
    const st = storeOf(d);
    const plats = PORDER.filter((p) => (st ? (st.platforms || {})[p] : (d.platforms || {})[p].items > 0) && (!S.plat || S.plat === p));
    // per platform: the store's own ("store|platform") when a store is picked
    const colQty = (pr, p) => (S.store ? (pr.store || {})[S.store + '|' + p] : (pr.plat || {})[p]) || 0;
    const qtyOf = (pr) => S.plat ? colQty(pr, S.plat) : S.store ? (pr.store || {})[S.store] || 0 : pr.qty;
    const list = (d.products || []).map((pr) => [pr, qtyOf(pr)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    if (!list.length) return '';
    const shown = S.prodAll ? list : list.slice(0, 15);
    const showCols = !S.plat && plats.length > 1;
    const prevQty = {}; if (S.prev) (S.prev.products || []).forEach((pr) => { prevQty[pr.name.trim().replace(/\s+/g, ' ').toLowerCase()] = qtyOf(pr); });
    const before = (pr) => prevQty[pr.name.trim().replace(/\s+/g, ' ').toLowerCase()] || 0;
    return '<section><h2>Top products</h2><p class="hint">By the item name on the ticket. The same name with other capitals or spaces counts as one product.</p>' +
      '<div class="tbl-wrap"><table><thead><tr><th scope="col">Product</th><th scope="col">Sold</th>' + (S.prev ? '<th scope="col">Before</th>' : '') + (showCols ? plats.map((p) => '<th scope="col">' + PLAT[p].label + '</th>').join('') : '') + '</tr></thead><tbody>' +
      shown.map(([pr, q], i) => '<tr><td><span class="num">' + (i + 1) + '.</span> ' + esc(pr.name) + '</td><td class="num"><b>' + n0(q) + '</b></td>' + (S.prev ? '<td class="num">' + n0(before(pr)) + '</td>' : '') +
        (showCols ? plats.map((p) => '<td class="num">' + (colQty(pr, p) ? n0(colQty(pr, p)) : '–') + '</td>').join('') : '') + '</tr>').join('') +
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
      case 'plat': S.plat = arg; LS.set('dashPlat', arg); return render();
      case 'colours': LS.set('dashColours', arg === 'store' ? 'store' : 'plain'); return render();
      case 'dmode': LS.set('dashMode', arg); return render();
      case 'mode': return toggleMode();
      case 'menu': S.menu = !S.menu; if (!S.menu) closeFocus(); return render();
      case 'menuClose': S.menu = false; render(); return closeFocus();
      case 'guide': S.menu = false; render(); if (APP) { location.href = 'rhea://guide'; return undefined; } return startGuide();
      case 'full': return toggleFull();
      case 'tReset': { const e2 = editCopy(), b = (S.data.themes.builtIn || [])[+arg]; if (b) e2.themes[+arg] = Object.assign({}, b); return render(); }
      case 'tUndo': S.edit = null; S.editMsg = 'Changes undone: the saved colours are back.'; return render();
      case 'tSave': return saveThemes();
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
    if (t.id === 'dstore') { S.store = t.value; LS.set('dashGroup', t.value); S.plat = ''; LS.set('dashPlat', ''); render(); }
    if (t.dataset && t.dataset.assign != null) { // build DT: a store's theme
      const e2 = editCopy(), v = +t.value;
      if (!t.dataset.assign) e2.all = v; else if (v < 0) delete e2.stores[t.dataset.assign]; else e2.stores[t.dataset.assign] = v;
      return render();
    }
    if (t.dataset && t.dataset.tf) return render(); // a colour or a name was finished: draw the page again with it
    if (t.id === 'dfrom' || t.id === 'dto') { S[t.id === 'dfrom' ? 'from' : 'to'] = t.value; LS.set(t.id === 'dfrom' ? 'dashFrom' : 'dashTo', t.value); load(); }
  });
  document.addEventListener('toggle', (e) => {
    if (!e.target.matches) return;
    if (e.target.matches('details.colours')) LS.set('dashColoursOpen', e.target.open ? '1' : '0');
    else if (e.target.matches('details.look')) LS.set('dashLookOpen', e.target.open ? '1' : '0');
  }, true);
  // build DT: while a colour is being picked or typed, only its card and the page colours change (the field keeps the focus)
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.tf) return;
    const i = +t.dataset.i, k = t.dataset.tf, th = editCopy().themes[i];
    if (k === 'name') { th.name = t.value.slice(0, 24); return; }
    let v = t.value.trim(); if (v && v[0] !== '#') v = '#' + v;
    if (!hexOk(v)) return; // half typed: wait for the rest
    th[k] = v.toUpperCase();
    document.querySelectorAll('[data-i="' + i + '"][data-tf="' + k + '"]').forEach((x) => { if (x !== t) x.value = x.type === 'color' ? v.toLowerCase() : v.toUpperCase(); });
    const pv = $('[data-pv="' + i + '"]'); if (pv) pv.innerHTML = previewHTML(th);
    const nt = $('[data-note="' + i + '"]'); if (nt) nt.innerHTML = themeNote(th);
    applyLook();
  });

  // ------------------------------------------------------------------ build D3: menu, dark / light, full screen, the guide, the app's handle
  function closeFocus() { const b = $('[data-act="menu"]'); if (b) b.focus(); }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (G.on) return endGuide(true);
    if (S.menu) { S.menu = false; render(); closeFocus(); }
  });
  /** The sun / moon: the other background now (the store keeps its colours; the plain look changes with it). */
  function toggleMode() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    LS.set('dashMode', dark ? 'light' : 'dark');
    render();
  }
  function toggleFull() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => { S.fsErr = true; });
    } catch (e) { /* the browser said no: the button stays as it was */ }
  }
  document.addEventListener('fullscreenchange', () => render());

  /** The guide (owner: first-timers learn every icon): a ring round each part in turn and a short line under it; Next, Skip, Esc. */
  const G = { on: false, i: 0, steps: [] };
  function guideSteps() {
    const s = [];
    if (!APP) {
      s.push(['[data-act="menu"]', 'Menu', 'Look (colours, dark or light, text size), each store\'s colours, this guide again and the kitchen screen.']);
      s.push(['[data-act="reload"]', 'Refresh', 'Fresh numbers now. They also refresh by themselves every minute while the dates include today.']);
      s.push(['[data-act="mode"]', 'Dark or light', 'Coffee or oat milk background. Each store keeps its own colours.']);
      if ($('[data-act="full"]')) s.push(['[data-act="full"]', 'Full screen', 'Only the dashboard. Esc or this button again to leave.']);
    }
    s.push(['.seg[aria-label="Dates"]', 'Dates', 'Today, yesterday, the last 7 days, this week or month, or your own dates.']);
    s.push(['.seg[aria-label="Compare with"]', 'Compare with', 'Each number shows how much it went up or down against these days.']);
    s.push(['#dstore', 'Store and platform', 'One store or all of them, then GrabFood, GoFood or ShopeeFood.']);
    s.push(['.kpis', 'The numbers', 'Items sold, preparation time, late orders and more. The arrow and the words say if it got better or worse.']);
    return s.filter((x) => $(x[0]));
  }
  function startGuide() {
    if (!S.data) return undefined;
    G.steps = guideSteps(); G.i = 0; G.on = G.steps.length > 0;
    return showStep();
  }
  function endGuide(skipped) {
    G.on = false; LS.set('dashGuideSeen', '1');
    const c = $('#coach'); if (c) c.remove();
    return skipped;
  }
  function showStep() {
    if (!G.on) return;
    const st = G.steps[G.i], el = st && $(st[0]);
    if (!el) return endGuide(false); // the part is gone (e.g. no data): the guide ends, nothing hangs
    let c = $('#coach');
    if (!c) { c = document.createElement('div'); c.id = 'coach'; document.body.appendChild(c); }
    el.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
    const r = el.getBoundingClientRect(), last = G.i === G.steps.length - 1;
    c.innerHTML = '<div class="coach-ring" style="left:' + (r.left - 6) + 'px;top:' + (r.top - 6) + 'px;width:' + (r.width + 12) + 'px;height:' + (r.height + 12) + 'px"></div>' +
      '<div class="coach-tip" role="dialog" aria-modal="true" aria-labelledby="coach-t" aria-describedby="coach-d"><h2 id="coach-t">' + esc(st[1]) + '</h2><p id="coach-d">' + esc(st[2]) + '</p>' +
      '<div class="coach-row"><span>' + (G.i + 1) + ' of ' + G.steps.length + '</span><button class="pick" data-coach="skip">Skip</button>' +
      '<button class="btnlink" data-coach="next">' + (last ? 'Done' : 'Next') + '</button></div></div>';
    const tip = c.querySelector('.coach-tip'), h = tip.offsetHeight, below = r.bottom + 12 + h < window.innerHeight;
    tip.style.top = Math.max(8, below ? r.bottom + 12 : r.top - 12 - h) + 'px';
    tip.style.left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    c.querySelector('[data-coach="next"]').focus();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-coach]'); if (!b) return;
    if (b.dataset.coach === 'skip') return endGuide(true);
    if (G.i < G.steps.length - 1) { G.i++; return showStep(); }
    return endGuide(false);
  });
  window.addEventListener('resize', () => { if (G.on) showStep(); });

  /** The app's bar calls these (Build D3): the page has no bar of its own inside the app. */
  window.RheaDash = {
    menu() { S.menu = !S.menu; render(); },
    reload() { return load(); },
    toggleMode,
    guide() { S.menu = false; render(); startGuide(); },
    look() {
      const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim();
      return { mode: document.documentElement.getAttribute('data-theme') || 'dark', bg: v('--bg'), text: v('--text'), main: v('--main') };
    },
  };

  /** Build LF2 (owner, 3 Dec): a form is on screen (pairing code, login, a refused login): nothing redraws it, so what is typed stays. */
  const formShown = () => HOSTED || S.err === 'code' || S.err === 'login' || S.err === 'role';
  // fresh numbers every minute while the page is open and the dates include now; nothing while it is hidden
  setInterval(() => {
    if (document.hidden || S.loading || S.edit || S.menu || G.on || formShown()) return; // build DT / D3: never redraw under the editor, the menu or the guide
    const [, t] = rangeOf();
    if (+t > Date.now() && Date.now() - S.at > 55000) load();
  }, 5000);
  // the chart is drawn at the page's width: redraw when it changes (rotation, window size)
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) > 40 && S.data) { lastW = window.innerWidth; render(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !S.edit && !S.menu && !G.on && !formShown() && Date.now() - S.at > 55000) load(); });

  applyLook();
  load();
})();
