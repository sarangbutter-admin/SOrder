/* Rhea · web kitchen screen.
 * One page, three ways to run:
 *  - served by the KDS phone (http://<phone>:8765): live orders over its small JSON API
 *  - demo: made-up orders, so the page can be tried anywhere (this is what github.io shows)
 *  - launcher (https hosting such as github.io): a browser will not let an https page talk to the
 *    phone's plain-http address, so the launcher opens the page the phone itself serves.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ helpers
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const PLAT = {
    grab: { label: 'GrabFood', color: 0xFF00B14F, mark: 'G' },
    gofood: { label: 'GoFood', color: 0xFFEE2737, mark: 'Go' },
    shopee: { label: 'ShopeeFood', color: 0xFFEE4D2D, mark: 'S' },
  };
  const hex6 = (c) => '#' + ((Number(c) & 0xFFFFFF) >>> 0).toString(16).padStart(6, '0');
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (a) => '#' + a.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = (h) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const [r, g, b] = rgb(h); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const onColor = (h) => (lum(h) > 0.4 ? '#111111' : '#ffffff');
  const validHex = (s) => /^#[0-9a-fA-F]{6}$/.test(s || '');
  const pad2 = (n) => String(n).padStart(2, '0');
  const clock = (ms) => {
    const s = Math.floor(Math.abs(ms) / 1000);
    return s >= 3600 ? Math.floor(s / 3600) + ':' + pad2(Math.floor(s / 60) % 60) + ':' + pad2(s % 60) : pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  };
  const ageText = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return m < 1 ? '<1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + pad2(m % 60); };
  const shortAge = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h'; };
  const plural = (n) => (n === 1 ? '1 order' : n + ' orders');
  const HIST = ['READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];
  const isHistory = (o) => HIST.indexOf(o.status) >= 0;
  const STALE_MS = 10 * 60 * 1000;
  const STICKY_MS = 6 * 60 * 60 * 1000; // a reading that came from a notification (shop closed / check-in)

  // ------------------------------------------------------------------ icons (Material paths)
  const PATH = {
    chart: 'M5 9.2h3V19H5V9.2zM10.6 5h2.8v14h-2.8V5zm5.6 8H19v6h-2.8v-6z',
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    timer: 'M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61 1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.96 8.96 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9 9-4.03 9-9c0-2.12-.74-4.07-1.97-5.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    refresh: 'M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
    link: 'M3.9,12c0,-1.71 1.39,-3.1 3.1,-3.1h4L11,7L7,7c-2.76,0 -5,2.24 -5,5s2.24,5 5,5h4v-1.9L7,15.1c-1.71,0 -3.1,-1.39 -3.1,-3.1zM8,13h8v-2L8,11v2zM17,7h-4v1.9h4c1.71,0 3.1,1.39 3.1,3.1s-1.39,3.1 -3.1,3.1h-4L13,17h4c2.76,0 5,-2.24 5,-5s-2.24,-5 -5,-5z',
    linkoff: 'M17,7h-4v1.9h4c1.71,0 3.1,1.39 3.1,3.1 0,1.43 -0.98,2.63 -2.31,3.01l1.48,1.48C20.55,15.67 22,13.99 22,12c0,-2.76 -2.24,-5 -5,-5zM2,4.27l3.11,3.11C3.29,8.12 2,9.91 2,12c0,2.76 2.24,5 5,5h4v-1.9L7,15.1c-1.71,0 -3.1,-1.39 -3.1,-3.1 0,-1.72 1.4,-3.1 3.1,-3.1h0.01L8.73,11H8v2h2.73L13,15.27V17h1.73l4.01,4L20,19.74 3.27,3 2,4.27zM16,11h-2.73l2,2H16v-2z',
    printer: 'M19,8H5c-1.66,0 -3,1.34 -3,3v6h4v4h12v-4h4v-6c0,-1.66 -1.34,-3 -3,-3zM16,19H8v-5h8v5zM19,12c-0.55,0 -1,-0.45 -1,-1s0.45,-1 1,-1 1,0.45 1,1 -0.45,1 -1,1zM18,3H6v4h12V3z',
    moto: 'M20,11c-0.18,0 -0.36,0.02 -0.53,0.04L17.41,9L20,9V6l-3.72,1.86L13.41,5H9v2h3.59l2,2H11l-4,2L5,9H0v2h4c-2.21,0 -4,1.79 -4,4s1.79,4 4,4c2.21,0 4,-1.79 4,-4l2,2h3l3.49,-6.1l1.01,1.01C16.59,12.64 16,13.75 16,15c0,2.21 1.79,4 4,4s4,-1.79 4,-4S22.21,11 20,11zM4,17c-1.1,0 -2,-0.9 -2,-2c0,-1.1 0.9,-2 2,-2c1.1,0 2,0.9 2,2C6,16.1 5.1,17 4,17zM20,17c-1.1,0 -2,-0.9 -2,-2s0.9,-2 2,-2s2,0.9 2,2S21.1,17 20,17z',
    warn: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
    vol: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
    mute: 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',
    lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    theme: 'M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6zm0-10c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z',
    history: 'M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
    board: 'M10 18h5V5h-5v13zm-6 0h5V5H4v13zM16 5v13h5V5h-5z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    grid: 'M3 3v8h8V3H3zm6 6H5V5h4v4zm-6 4v8h8v-8H3zm6 6H5v-4h4v4zm4-16v8h8V3h-8zm6 6h-4V5h4v4zm-6 4v8h8v-8h-8zm6 6h-4v-4h4v4z',
    list: 'M3 14h4v-4H3v4zm0 5h4v-4H3v4zM3 9h4V5H3v4zm5 5h13v-4H8v4zm0 5h13v-4H8v4zM8 5v4h13V5H8z',
    chevDown: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z',
    chevUp: 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z',
  };
  const icon = (n, cls, label) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" ' + (label ? 'role="img" aria-label="' + esc(label) + '"' : 'aria-hidden="true"') + '><path d="' + PATH[n] + '"/></svg>';

  // ------------------------------------------------------------------ state
  const params = new URLSearchParams(location.search);
  const HOSTED = location.protocol === 'https:' || params.has('hosted');
  const S = {
    mode: 'boot', // boot | start | demo | phone
    src: null, data: null, view: 'board', layout: LS.get('layout') === 'list' ? 'list' : 'grid',
    filter: '', tab: 0, listTab: 0, expanded: {},
    hist: { range: 'today', from: '', to: '' },
    menu: false, query: '', searchOpen: false, pauseUntil: 0, opMenu: false, overlay: null, overlayErr: '', connErr: '',
    sound: LS.get('sound') === '1', themePref: LS.get('theme'),
    armed: null, holds: {}, ringTick: 0, helloInfo: null,
  };
  const app = $('#app');
  const cache = {};
  const setHTML = (el, key, html) => { if (cache[key] !== html) { cache[key] = html; el.innerHTML = html; return true; } return false; };

  // ------------------------------------------------------------------ data sources
  function phoneSource() {
    const base = ''; // the page is served by the phone, so the API is on the same address
    let token = LS.get('token') || '';
    async function call(method, path, body) {
      const headers = { 'x-code': LS.get('code') || '' };
      if (token) headers['x-token'] = token;
      if (body) headers['content-type'] = 'application/json';
      const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
      let j = {};
      try { j = await r.json(); } catch (e) { /* empty */ }
      if (!r.ok) { const e = new Error(j.error || 'error ' + r.status); e.status = r.status; e.body = j; throw e; }
      return j;
    }
    return {
      live: true,
      hello: () => call('GET', '/api/hello'),
      async login(name, pin) { const j = await call('POST', '/api/login', { name, pin }); token = j.token || ''; LS.set('token', token); return j; },
      state: () => call('GET', '/api/state'),
      act: (action, id, arg) => call('POST', '/api/action', { action, id: id || '', arg: arg || '' }),
      async logout() { try { await call('POST', '/api/logout', {}); } catch (e) { /* ignore */ } token = ''; LS.del('token'); },
    };
  }

  function demoSource() {
    const t0 = Date.now();
    const min = (m) => m * 60000;
    const stores = [
      { id: 'a', platform: 'grab', name: 'GrabFood A', chip: 'GF-A', color: 0xFF00B14F },
      { id: 'b', platform: 'grab', name: 'GrabFood B', chip: 'GF-B', color: 0xFF6A1B9A },
      { id: 'c', platform: 'gofood', name: 'GoFood Kemang', chip: 'GO-K', color: 0xFFEE2737 },
    ];
    const mk = (o) => Object.assign({
      id: '', platform: 'grab', orderNo: '', customerName: '', itemCount: 0, items: [], note: '', pin: '', sourceName: 'Order phone',
      storeId: '', storeName: '', storeShort: '', storeColor: 0, attention: '', prepMinutes: 0, acceptedAt: 0, stage: 'NONE', stageAt: 0,
      etaAt: 0, readyAt: 0, prepFrom: 0, driverName: '', driverStatus: 'NONE', status: 'NEW', acknowledged: false, autoAccepted: false, foundInApp: false,
      printCount: 0, createdAt: t0, updatedAt: t0,
    }, o);
    const sc = (id) => stores.find((s) => s.id === id);
    const items = (list) => list.map((x) => ({ qty: x[0], name: x[1], note: x[2] || '', opts: x[3] || '' }));
    const base = (id, store, no, who, ageMin, its, extra) => mk(Object.assign({
      id, platform: sc(store).platform, orderNo: no, customerName: who, items: items(its), itemCount: its.reduce((n, x) => n + (x[0] || 1), 0),
      storeId: store, storeName: sc(store).name, storeShort: sc(store).chip, storeColor: sc(store).color,
      createdAt: t0 - min(ageMin), updatedAt: t0 - min(ageMin),
    }, extra));
    let orders = [
      base('1', 'a', 'A-4821', 'Budi Santoso', 3, [[2, 'Fudgy Brownies', 'no nuts'], [1, 'Iced Latte', 'less sugar, no ice']], { prepMinutes: 15, longId: 'A-8XKQ2LMPZ9', detailsReadAt: t0 - min(2) }),
      base('2', 'b', 'B-7782', 'Siti', 12, [[1, 'Butter Croissant'], [2, 'Kopi Susu']], { note: 'please call on arrival' }),
      base('h', 'c', 'GF-201', 'Andi', 4, [[2, 'Nasi Goreng'], [1, 'Es Teh']], { stage: 'HOLD', stageAt: t0 - 190000 }),
      base('f', 'c', 'GF-198', 'Rina', 9, [[1, 'Mie Ayam']], { acknowledged: true, status: 'ACCEPTED', prepMinutes: 10, acceptedAt: t0 - min(6), stage: 'FINDING', stageAt: t0 - 130000 }),
      base('w', 'a', 'A-4810', 'Budi', 11, [[2, 'Fudgy Brownies', 'no nuts']], { acknowledged: true, status: 'ACCEPTED', prepMinutes: 15, acceptedAt: t0 - min(9), stage: 'ON_WAY', stageAt: t0 - 200000, etaAt: t0 + min(4), driverName: 'Pak Joko · B 1234 XY', driverStatus: 'ON_THE_WAY' }),
      base('r', 'b', 'B-7790', 'Siti', 18, [[1, 'Butter Croissant']], { acknowledged: true, status: 'ACCEPTED', prepMinutes: 15, acceptedAt: t0 - min(13.5), stage: 'ARRIVED', stageAt: t0 - 95000, driverName: 'Mas Dedi', driverStatus: 'ARRIVED' }),
      base('x', 'b', 'B-7750', 'Joko', 34, [[2, 'Cookie box']], { acknowledged: true, status: 'ACCEPTED', prepMinutes: 15, acceptedAt: t0 - min(30), attention: 'Extra time not set' }),
      base('g', 'c', 'GF-123', 'Dewi', 40, [[3, 'Nasi Goreng', 'extra spicy'], [1, 'Es Teh']], { acknowledged: true, status: 'ACCEPTED', pin: '4821', prepMinutes: 15, acceptedAt: t0 - min(13.5) }),
      base('p', 'c', 'GF-210', 'Mira', 6, [[1, 'Nasi Goreng']], { acknowledged: true, status: 'ACCEPTED', prepMinutes: 10, acceptedAt: t0 - min(2), foundInApp: true }),
      base('d', 'a', 'A-4801', 'Rina', 25, [[4, 'Cookie box']], { acknowledged: true, status: 'READY', stage: 'ARRIVED', stageAt: t0 - 240000, updatedAt: t0 - min(5) }),
      // build 12 demo: a DUPLICATED pair, a ticket whose Ready did not find its card, Out for delivery / Delivered, a test order, print lines
      base('dup', 'a', 'A-4821', 'Budi Santoso', 1, [[2, 'Fudgy Brownies', 'no nuts'], [1, 'Iced Latte', 'less sugar, no ice']], { duplicateOf: 'A-4821', duplicateAt: t0 - min(1), longId: 'A-8XKQ2LMPZ9' }),
      base('nf', 'a', 'A-4790', 'Lina', 22, [[1, 'Salt Bread']], { acknowledged: true, status: 'ACCEPTED', prepMinutes: 15, acceptedAt: t0 - min(20), longId: 'A-7HZQ1KMW3P', attention: 'Ready: GrabFood order not found: #A-4790 is not in Preparing or Ready. Tap FIND READY CARD to look in History and Cancelled, or check the app and Retry', printCount: 1, printState: 'Printed 14:02 · Kitchen printer' }),
      base('o1', 'b', 'B-7701', 'Agus', 30, [[2, 'Kopi Susu']], { acknowledged: true, status: 'OUT_FOR_DELIVERY', stage: 'PICKED_UP', pickedUpAt: t0 - min(6), updatedAt: t0 - min(6), driverName: 'Mas Dedi', printState: 'Not printed: no printer station takes this order' }),
      base('o2', 'a', 'A-4760', 'Wati', 50, [[1, 'Cookie box']], { acknowledged: true, status: 'DELIVERED', deliveryConfirmed: true, pickedUpAt: t0 - min(10), updatedAt: t0 - min(2) }),
      base('ts', 'c', 'T-1001', 'Test customer', 2, [[1, 'Es Teh']], { isTest: true, pin: '1111', detailsReadAt: t0 - min(1) }),
      base('y1', 'a', 'A-4700', 'Eko', 60 * 26, [[1, 'Chocolate Cake Slice']], { acknowledged: true, status: 'DELIVERED', updatedAt: t0 - 3600000 * 25 }),
    ];
    let holdLifted = false; let n = 0;
    const pick = (id) => orders.find((o) => o.id === id);
    return {
      live: false, demo: true,
      async hello() { return { name: 'Demo kitchen', usersRequired: false }; },
      async login() { return { token: '', name: '', role: 'OPEN' }; },
      async state() {
        const now = Date.now();
        if (!holdLifted && now - t0 > 25000) { // the platform says "prepare" a little after the page opens
          holdLifted = true; const h = pick('h');
          if (h) { h.stage = 'PREPARE'; h.stageAt = now; h.prepFrom = now; h.prepMinutes = 12; h.updatedAt = now; }
        }
        return {
          now, name: 'Demo kitchen', user: '', role: 'ADMIN', orders: JSON.parse(JSON.stringify(orders)), stores,
          status: { stores: { a: { state: 'ONLINE', at: now }, b: { state: 'OFFLINE', at: now - 20000 }, c: { state: 'WARNING', at: now - 5000, sticky: true } }, refreshed: { a: now - 25000 } },
          printer: 'CONNECTED', settings: { warnMin: 10, lateMin: 20, theme: 'DARK', bg: '', text: '', button: '', font: 'DEFAULT', acceptWaitSec: 20, newTabAfterSec: 5, deliveryMin: 15 },
        };
      },
      async act(action, id, arg) {
        const now = Date.now(); const o = pick(id);
        if (action === 'accept' && o) Object.assign(o, { acknowledged: true, status: 'ACCEPTED', acceptedAt: o.acceptedAt || now, updatedAt: now });
        else if (action === 'acceptAll') orders.filter((x) => !x.acknowledged && !isHistory(x)).forEach((x) => Object.assign(x, { acknowledged: true, status: 'ACCEPTED', acceptedAt: now, updatedAt: now }));
        else if (action === 'ready' && o) Object.assign(o, { status: 'READY', acknowledged: true, readyAt: now, updatedAt: now });
        else if (action === 'done' && o) Object.assign(o, { status: 'DELIVERED', updatedAt: now });
        else if (action === 'undo' && o) Object.assign(o, { status: 'ACCEPTED', updatedAt: now });
        else if (action === 'dismiss' && o) o.attention = '';
        else if (action === 'retry' && o) o.attention = '';
        else if (action === 'refreshOrder' && o) { o.refreshCount = (o.refreshCount || 0) + 1; o.activity = 'Refresh requested'; o.activityAt = now; setTimeout(() => { o.activity = ''; o.refreshResult = 'Refreshed ' + new Date().toTimeString().slice(0, 5) + ': no change'; o.refreshResultAt = Date.now(); }, 1500); }
        else if (action === 'gotit' && o) o.cancelOpen = false;
        else if (action === 'startpin' && o) o.pinWait = false;
        else if (action === 'removeDuplicate' && o) Object.assign(o, { status: 'DELIVERED', dupSeenAt: o.dupSeenAt || now, updatedAt: now });
        else if (action === 'notDuplicate' && o) Object.assign(o, { duplicateOf: '', duplicateAt: 0, dupSeenAt: o.dupSeenAt || now, updatedAt: now });
        else if (action === 'findReady' && o) { o.activity = 'Find ready card: looking in History and Cancelled'; o.activityAt = now; }
        else if (action === 'delete') orders = orders.filter((x) => x.id !== id);
        else if (action === 'deleteMany') { const ids = (arg || '').split(','); orders = orders.filter((x) => ids.indexOf(x.id) < 0); }
        else if (action === 'addTest') {
          n++; const s = stores[n % stores.length];
          orders.unshift(mk({ id: 't' + n + now, platform: s.platform, orderNo: 'T-' + (1000 + n), customerName: 'Test customer', items: items([[2, 'Fudgy Brownies', 'no nuts'], [1, 'Iced Latte']]), itemCount: 3, storeId: s.id, storeName: s.name, storeShort: s.chip, storeColor: s.color, createdAt: now, updatedAt: now, prepMinutes: 12 }));
        }
        return { ok: true };
      },
      async logout() {},
    };
  }

  // ------------------------------------------------------------------ order helpers
  function look(o) {
    const st = (S.data.stores || []).find((s) => s.id === o.storeId);
    const p = PLAT[o.platform] || PLAT.grab;
    let name = '', color = p.color;
    if (st) { name = st.name; color = st.color; } else if (o.storeName) { name = o.storeName; color = o.storeColor || p.color; }
    return { name, color: hex6(color), title: p.label.toUpperCase() + (name ? ' · ' + name : '') };
  }
  // build 12: the same board rules as the app (KdsRules, DuplicatePair, MissingTicket), so the web screen and the KDS phone agree
  const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const finished = (o) => o.status === 'DELIVERED' || o.status === 'CANCELLED';
  const isDup = (o) => o.duplicateAt > 0 && !finished(o);
  // build OD: the Delivery tab follows the KDS setting "Out for delivery: Delivered, then leaves the Delivery tab" (minutes after pickup)
  const outSince = (o) => o.pickedUpAt > 0 ? o.pickedUpAt : (o.stage === 'PICKED_UP' && o.stageAt > 0 ? o.stageAt : (o.updatedAt || 0));
  function inDelivery(o, t) {
    if (o.status === 'OUT_FOR_DELIVERY') return true;
    const m = +(((S.data && S.data.settings) || {}).deliveryMin || 0);
    return o.status === 'DELIVERED' && (o.deliveryConfirmed || o.pickedUpAt > 0 || o.stage === 'PICKED_UP') && m > 0 && t - outSince(o) < m * 60000;
  }
  function colOf(o, now) {
    if (o.status === 'CANCELLED' && o.cancelOpen) return 'NEW'; // stays on the board, red, until GOT IT
    if (inDelivery(o, now)) return 'DELIVERY';
    if (o.status === 'CANCELLED' || o.status === 'DELIVERED') return null;
    if (o.status === 'READY') return now - o.updatedAt < 2 * 3600000 ? 'READY' : null;
    return o.acknowledged ? 'ACCEPTED' : 'NEW';
  }
  const COLS = [['NEW', 'New', 'No new orders'], ['ACCEPTED', 'Accepted', 'Nothing being prepared'], ['READY', 'Ready', 'Nothing ready'], ['DELIVERY', 'Delivery', 'Nothing out for delivery']];
  const listedQty = (o) => (o.items || []).reduce((n, i) => n + Math.max(1, i.qty || 1), 0);
  const detailsComplete = (o) => !!(o.orderNo && o.customerName && (o.items || []).length && !(o.itemCount > 0 && listedQty(o) < o.itemCount) && o.detailsReadAt > 0);
  const missingPinHold = (o) => o.platform === 'gofood' && !o.pin && !o.selfPickup && !isHistory(o) && o.status !== 'OUT_FOR_DELIVERY' && !isDup(o);
  /** ACCEPT ALL takes only these: complete details; never a duplicate, held, cancelled or missing-PIN ticket (KdsRules.acceptable). */
  const acceptable = (o) => !o.acknowledged && !isHistory(o) && !isDup(o) && o.stage !== 'HOLD' && !o.cancelOpen && !missingPinHold(o) && detailsComplete(o);
  /** When a single ACCEPT on an incomplete ticket may be pressed (KdsRules.acceptWaitLeft); 0 = now. */
  // accept countdown (AcceptClock): the merchant app's own clock, until the app proves the Accept (Rhea's proven Accept, a prep timer, a later status)
  const acceptProof = (o) => !!(o.autoAccepted || o.deadline > 0 || o.appAcceptedAt > 0 || ['READY', 'OUT_FOR_DELIVERY', 'DELIVERED'].indexOf(o.status) >= 0);
  const acceptClockOn = (o) => o.acceptBy > 0 && !isHistory(o) && !o.isTest && !acceptProof(o);
  const acceptAt = (o) => {
    const w = +((S.data.settings || {}).acceptWaitSec || 0);
    if (!(w > 0) || detailsComplete(o)) return 0;
    const own = o.createdAt + w * 1000;
    return acceptClockOn(o) ? Math.min(own, o.acceptBy - 30000) : own; // never past the merchant's clock (30 s before it runs out)
  };
  function acceptClockHTML(o) {
    if (!acceptClockOn(o)) return '';
    return '<div class="pstate aclock" data-kind="aclock" data-by="' + o.acceptBy + '" data-app="' + esc((PLAT[o.platform] || {}).label || 'the app') + '">' + icon('timer') + '<span></span></div>';
  }
  const readyNotFound = (o) => (o.platform === 'grab' && ((o.attention || '').indexOf('Ready: GrabFood order not found') === 0 || ((o.attention || '').indexOf('Order not found in the GrabFood app: #') === 0 && (o.attention || '').indexOf('is not in Preparing or Ready') >= 0))) || (o.attention || '').indexOf('Ready: order not found in the') === 0;
  const longIdOf = (o) => o.platform === 'gofood' ? (/^F-/i.test(o.orderNo || '') ? o.orderNo : '') : (o.longId || '');
  const longLabel = (p) => p === 'grab' ? 'Booking ID' : p === 'shopee' ? 'Order ID' : 'Order';
  const sameNo = (a, b) => String(a || '').replace(/^#/, '').trim().toLowerCase() === String(b || '').replace(/^#/, '').trim().toLowerCase();
  /** The original of a DUPLICATED ticket: today first, an open one first, the newest (DuplicatePair.originalOf). */
  function originalOf(d) {
    if (!isDup(d)) return null;
    const no = d.duplicateOf || d.orderNo, sod = startOfDay(now());
    return (S.data.orders || []).filter((o) => o.id !== d.id && o.platform === d.platform && !isDup(o) && sameNo(o.orderNo, no))
      .sort((a, b) => ((b.createdAt >= sod) - (a.createdAt >= sod)) || (finished(a) - finished(b)) || b.createdAt - a.createdAt)[0] || null;
  }
  function tabWord(o) { const c = colOf(o, now()); return c ? COLS.find((x) => x[0] === c)[1] : o.status === 'CANCELLED' ? 'Cancelled' : 'History'; }
  function dupHTML(o) {
    if (!isDup(o)) return '';
    const orig = originalOf(o), a = longIdOf(o), b = orig ? longIdOf(orig) : '', lbl = longLabel(o.platform);
    const proven = !!(a && b && a.toLowerCase() === b.toLowerCase());
    const line = proven ? 'Proven: same ' + lbl + ' ' + a : (a && b) ? '' : 'Not proven yet: the ' + lbl + ' is read from the card';
    return '<div class="dupbox"><div class="dt"><span class="badge bad">DUPLICATED</span>' + (o.dupSeenAt > 0 ? '' : '<span class="badge ring">RINGING</span>') + '<b>' + (proven ? 'DUPLICATE (proven)' : 'POSSIBLE DUPLICATE') + '</b></div>' +
      (orig ? '<div class="m">of #' + esc(orig.orderNo || '-') + ' in ' + esc(tabWord(orig)) + ' (' + esc(({ NEW: 'not accepted', ACCEPTED: 'preparing' })[orig.status] || statusLabel(orig)) + ', ' + ageText(now() - orig.createdAt) + ')</div>' : '') +
      (line ? '<div class="m">' + esc(line) + '</div>' : '') + '<div class="m">Refresh to check, then decide below.</div></div>';
  }
  function printLineHTML(o) {
    if (o.lastPrintError) return '<div class="perr"><b>Print failed</b> <button class="ydet" data-act="perr" data-id="' + esc(o.id) + '">' + (S.perr && S.perr[o.id] ? 'hide' : 'details') + '</button>' + (S.perr && S.perr[o.id] ? '<div class="m">' + esc(o.lastPrintError) + '</div>' : '') + '</div>';
    const t = o.printState || (o.phonePrint ? 'Order phone: ' + o.phonePrint : '');
    if (!t) return '';
    const u = t.replace(/^Order phone: /, ''), bad = u.indexOf('Print failed') === 0 || (u.indexOf('Not printed') === 0 && u.indexOf('DUPLICATED') < 0 && u.indexOf('finished') < 0);
    return '<div class="pstate' + (bad ? ' bad' : '') + '">' + icon('printer') + '<span>' + esc(t) + '</span></div>';
  }
  const canDelete = () => { const r = S.data && S.data.role; return r === 'OPEN' || r === 'MANAGER' || r === 'ADMIN'; };
  const unacked = () => (S.data ? S.data.orders.filter((o) => !o.acknowledged && !isHistory(o)) : []);
  const now = () => (S.data ? S.data.now + (Date.now() - S.fetchedAt) : Date.now());

  // ------------------------------------------------------------------ rendering
  function applyLook() {
    const set = (S.data && S.data.settings) || {};
    const root = document.documentElement;
    const theme = S.themePref || set.theme || 'DARK';
    let base = theme === 'LIGHT' ? 'light' : 'dark';
    const bg = validHex(set.bg) ? set.bg : null, tx = validHex(set.text) ? set.text : null;
    ['--bg', '--surface', '--text', '--muted', '--line', '--btn', '--btn-fg', '--font', '--main', '--main-fg', '--second'].forEach((v) => root.style.removeProperty(v));
    if (bg) base = lum(bg) < 0.4 ? 'dark' : 'light';
    root.setAttribute('data-theme', base);
    if (bg || tx) {
      const b = bg || (base === 'dark' ? '#0e1013' : '#f6f6f8');
      const t = tx || (bg ? (base === 'dark' ? '#eceff1' : '#1b1b1f') : null);
      if (bg) { root.style.setProperty('--bg', b); root.style.setProperty('--surface', mix(b, t, 0.08)); }
      if (t) { root.style.setProperty('--text', t); root.style.setProperty('--muted', mix(t, b, 0.35)); }
      root.style.setProperty('--line', mix(b, t || '#ffffff', 0.2));
    }
    // build KT: the Dashboard's 3-colour pattern (main = selected tab and chips, second = card lines); step colours never change
    if (validHex(set.main)) { root.style.setProperty('--main', set.main); root.style.setProperty('--main-fg', onColor(set.main)); }
    if (validHex(set.second)) {
      const b2 = getComputedStyle(root).getPropertyValue('--bg').trim();
      root.style.setProperty('--second', set.second);
      root.style.setProperty('--line', validHex(b2) ? mix(b2, set.second, 0.45) : set.second);
    }
    if (validHex(set.button)) { root.style.setProperty('--btn', set.button); root.style.setProperty('--btn-fg', onColor(set.button)); }
    const fonts = { SANS: 'Helvetica, Arial, sans-serif', SERIF: 'Georgia, "Times New Roman", serif', MONO: 'ui-monospace, Menlo, Consolas, monospace', CURSIVE: '"Brush Script MT", "Comic Sans MS", cursive' };
    if (fonts[set.font]) root.style.setProperty('--font', fonts[set.font]);
    const meta = $('meta[name=theme-color]'); if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim() || '#0e1013');
  }

  function pillHTML(p, chip, key, full, stat, refreshed, tap) {
    const fresh = stat && now() - stat.at <= (stat.sticky ? STICKY_MS : STALE_MS);
    const state = fresh ? stat.state : 'UNKNOWN';
    const word = state === 'ONLINE' ? 'online' : state === 'OFFLINE' ? 'offline' : state === 'WARNING' ? 'needs attention' : 'status unknown';
    const blink = (state === 'OFFLINE' || state === 'WARNING') && policyOpen();
    const lk = blink ? icon(state === 'OFFLINE' ? 'linkoff' : 'link', 'lk warn blink') : state === 'ONLINE' ? icon('link', 'lk') : state === 'OFFLINE' ? icon('linkoff', 'lk off') : state === 'WARNING' ? icon('link', 'lk warn') : icon('link', 'lk unk');
    const plat = PLAT[p];
    return '<button class="pill' + (tap ? ' tap' : '') + '" data-act="refreshStore" data-arg="' + esc(key) + '" title="' + esc(full + ' is ' + word + (tap ? ' (touch to refresh)' : '')) + '" aria-label="' + esc(full + ' ' + word + (tap ? ', tap to refresh' : '')) + '">' +
      '<span class="pi" style="background:' + hex6(plat.color) + '">' + plat.mark + '</span>' + (chip ? '<span>' + esc(chip) + '</span>' : '') + lk +
      (stat ? '<span class="age" data-kind="pillage" data-at="' + stat.at + '"></span>' : '') + '</button>';
  }
  function policyOpen() { const p = S.data && S.data.policy; return !p || p.open !== false; }
  /** Running text: stores that are closed / paused (or need a check-in) during open hours; a calm line outside them. */
  /** The order items of the top line, grouped, most urgent first (same rules as the app). */
  function tickerItems() {
    const d = S.data, sw = ((d.settings || {}).ticker) || {}, on = (k) => sw[k] !== false, t = now();
    const hold = !!(d.settings || {}).gofoodHold;
    const live = d.orders.filter((o) => !isHistory(o)), nos = (l) => l.slice(0, 3).map((o) => '#' + (o.orderNo || '-')).join(', ') + (l.length > 3 ? ' +' + (l.length - 3) : '');
    const out = [];
    if (on('cancelled')) d.orders.filter((o) => o.cancelOpen).forEach((o) => out.push(['#d32f2f', '#' + (o.orderNo || '-') + ' CANCELLED' + (o.cancelReason ? ': ' + o.cancelReason : '') + ' · check the app']));
    const att = live.filter((o) => o.attention); if (on('attention') && att.length) out.push(['#f5b301', att.length === 1 ? '#' + (att[0].orderNo || '-') + ' needs attention: ' + att[0].attention : att.length + ' orders need attention: ' + nos(att)]);
    const nw = live.filter((o) => !o.acknowledged); if (on('new') && nw.length) out.push(['#ef6c00', nw.length === 1 ? 'New order #' + (nw[0].orderNo || '-') : nw.length + ' new orders: ' + nos(nw)]);
    const arr = live.filter((o) => (o.stage === 'ARRIVED' || o.driverStatus === 'ARRIVED') && (o.status === 'NEW' || o.status === 'ACCEPTED')); if (on('arrived') && arr.length) out.push(['#2e7d32', 'Driver arrived: ' + nos(arr)]);
    const hd = live.filter((o) => o.stage === 'HOLD'); if (on('hold') && hd.length) out.push(['#546e7a', 'Waiting for instruction (GoFood): ' + nos(hd)]);
    const ph = live.filter((o) => hold && o.platform === 'gofood' && o.pinWait && !o.pin && o.stage !== 'HOLD'); if (on('hold') && ph.length) out.push(['#546e7a', 'Waiting for the driver\'s PIN: ' + nos(ph)]);
    const ofd = d.orders.filter((o) => o.status === 'OUT_FOR_DELIVERY'); if (on('out') && ofd.length) out.push(['#1565c0', 'Out for delivery: ' + nos(ofd)]);
    const dl = d.orders.filter((o) => o.status === 'DELIVERED' && o.deliveryConfirmed && t - o.updatedAt < 30000); if (on('delivered') && dl.length) out.push(['#00838f', 'Delivered: ' + nos(dl)]);
    return out;
  }

  function marqueeHTML() {
    const d = S.data, p = d.policy || {}, st = (d.status && d.status.stores) || {};
    let text, html = '', cls = 'marq';
    const ti = policyOpen() ? tickerItems() : [];
    if (ti.length) {
      const speed = Math.min(200, Math.max(10, +p.speed || 40));
      const txt = ti.map((i) => i[1]).join(' • ');
      const dur = Math.round((txt.length * 8 + 700) / speed);
      const red = ti.some((i) => i[0] === '#d32f2f');
      return '<div class="marq ticker' + (red ? ' alarm' : '') + '" role="status" aria-label="' + esc(txt) + '"><span style="animation-duration:' + dur + 's">' +
        ti.map((i) => '<b class="mq-store" style="background:' + i[0] + ';color:' + onColor(i[0]) + '">' + esc(i[1]) + '</b>').join('&nbsp;&nbsp; • &nbsp;&nbsp;') + '</span></div>';
    }
    if (!policyOpen()) { text = 'Closed now (open ' + (p.hours || '') + '). No orders are read and no merchant app is visited.'; cls += ' calm'; }
    else {
      if (p.marquee === false) return '';
      const names = {}, colors = {}; (d.stores || []).forEach((s) => { names[s.id] = s.name || (PLAT[s.platform] || {}).label || s.id; colors[s.id] = s.color; });
      Object.keys(PLAT).forEach((k) => { names['p:' + k] = PLAT[k].label; colors['p:' + k] = PLAT[k].color; });
      const items = Object.keys(st).filter((k) => now() - st[k].at <= (st[k].sticky ? STICKY_MS : STALE_MS) && (st[k].state === 'OFFLINE' || st[k].state === 'WARNING'))
        .map((k) => ({ name: names[k] || k, color: colors[k], off: st[k].state === 'OFFLINE' })).sort((a, b) => a.name.localeCompare(b.name));
      if (!items.length) return '';
      text = 'Warning: ' + items.map((i) => i.name + (i.off ? ' is CLOSED / PAUSED' : ' needs attention')).join(' • ');
      html = icon('warn', 'mq-ic') + items.map((i) => {
        const c = i.color ? hex6(i.color) : '#888888', fg = onColor(c);
        return '<b class="mq-store" style="background:' + c + ';color:' + fg + '">' + esc(i.name) + '</b> <b class="mq-bad">' + (i.off ? 'CLOSED / PAUSED' : 'NEEDS ATTENTION') + '</b>';
      }).join('&nbsp;&nbsp; • &nbsp;&nbsp;');
    }
    const speed = Math.min(200, Math.max(10, +p.speed || 40));
    const dur = Math.round((text.length * 8 + 700) / speed);
    return '<div class="' + cls + '" role="status" aria-label="' + esc(text) + '"><span style="animation-duration:' + dur + 's">' + (html || esc(text)) + '</span></div>';
  }
  function pillsHTML() {
    const d = S.data, st = (d.status && d.status.stores) || {}, ref = (d.status && d.status.refreshed) || {};
    const tap = true; const out = [];
    Object.keys(PLAT).forEach((p) => {
      const mine = (d.stores || []).filter((s) => s.platform === p);
      if (mine.length) mine.forEach((s) => out.push(pillHTML(p, s.chip, s.id, s.name, st[s.id], ref[s.id], tap)));
      else if (st['p:' + p]) out.push(pillHTML(p, '', 'p:' + p, PLAT[p].label, st['p:' + p], ref['p:' + p], tap));
    });
    if (d.printer && d.printer !== 'NONE') {
      const on = d.printer === 'CONNECTED';
      out.push('<span class="pill printer" role="img" aria-label="printer ' + (on ? 'connected' : 'disconnected') + '">' + icon('printer') + (on ? icon('link', 'lk') : icon('linkoff', 'lk off')) + '</span>');
    }
    return out.join('');
  }

  function alarmHTML() {
    const w = unacked(); if (!w.length) return '';
    const same = w.every((o) => o.storeId === w[0].storeId && o.platform === w[0].platform);
    const l = look(w[0]); const store = same && l.name;
    const bg = store ? l.color : '#d32f2f', fg = store ? onColor(l.color) : '#ffffff';
    const holdOnly = w.every((o) => o.stage === 'HOLD');
    return '<div class="alarm" style="background:' + bg + ';color:' + fg + '" role="alert"><div class="grow">' +
      (same ? '<div class="t1">' + esc(l.title) + '</div>' : '') +
      '<div class="t2">' + (w.length > 1 ? w.length + ' new orders' : 'New order') + (holdOnly ? ', on hold: don\'t prepare yet' : '') + '</div></div>' +
      (w.some(acceptable) ? '<button class="btn" style="background:' + fg + ';color:' + bg + '" data-act="acceptAll">ACCEPT ALL</button>' : '') + '</div>';
  }

  function armedBtn(key, cls, label, armedLabel, attrs) {
    const on = S.armed && S.armed.key === key;
    return '<button class="' + cls + (on ? ' armed' : '') + '" data-act="armed" data-key="' + esc(key) + '" ' + attrs + '>' + esc(on ? armedLabel : label) + '</button>' +
      (on ? '<div class="tip">Tap again within 3 seconds to confirm</div>' : '');
  }

  function driverHTML(o, col) {
    if (!col || o.status === 'CANCELLED') return '';
    let stage = (o.status === 'OUT_FOR_DELIVERY' || o.stage === 'PICKED_UP') ? 'PICKED_UP' : o.stage;
    if (stage !== 'FINDING' && stage !== 'ON_WAY' && stage !== 'ARRIVED' && stage !== 'PICKED_UP') {
      if (o.driverStatus === 'ON_THE_WAY') stage = 'ON_WAY'; else if (o.driverStatus === 'ARRIVED') stage = 'ARRIVED'; else return '';
    }
    const cls = stage === 'FINDING' ? 'finding' : stage === 'ON_WAY' ? 'onway' : stage === 'PICKED_UP' ? 'pickedup' : 'arrived';
    const label = stage === 'FINDING' ? 'Finding driver' : stage === 'ON_WAY' ? 'Driver on the way' : stage === 'PICKED_UP' ? 'Out for delivery' : 'Driver arrived';
    const since = (stage === 'PICKED_UP' && o.pickedUpAt > 0) ? o.pickedUpAt : (o.stageAt > 0 ? o.stageAt : o.updatedAt);
    return '<div class="driver ' + cls + '" data-kind="driver" data-since="' + since + '" data-eta="' + (stage === 'ON_WAY' ? o.etaAt : 0) + '">' +
      icon('moto') + '<div class="who"><div class="lbl">' + label + '</div>' + (o.driverName ? '<div class="nm">' + esc(o.driverName) + '</div>' : '') + '</div>' +
      '<span class="dtimer mono" data-kind="dtimer"></span></div>';
  }

  function prepHTML(o, col, pinHold) {
    if (col !== 'NEW' && col !== 'ACCEPTED') return '';
    if (o.stage === 'HOLD' || pinHold) {
      const since = o.stage === 'HOLD' && o.stageAt > 0 ? o.stageAt : o.createdAt;
      return '<div class="hold"><div class="bar"><span class="tag">HOLD</span><span class="grow">' + (o.stage === 'HOLD' ? ' don\'t prepare yet' : ' waiting for the driver\'s PIN') + '</span><span class="mono" data-kind="hold" data-since="' + since + '"></span></div>' +
        '<div class="why">' + (o.stage === 'HOLD' ? 'Waiting for the platform\'s instruction. It becomes a normal order when it says to prepare; the label prints then.'
          : 'Don\'t cook yet. When GoFood finds a driver, the PIN is read, the label prints and this becomes a normal order.') + '</div></div>';
    }
    if (o.prepMinutes <= 0 && !(o.deadline > 0)) return col === 'ACCEPTED' ? '<div class="sub" style="margin-top:6px;font-size:13px">Prep time not read from the merchant app yet</div>' : '';
    if (col === 'NEW' && o.prepMinutes > 0) return '<div class="sub" style="margin-top:6px">Prep time ' + o.prepMinutes + ' min</div>';
    const start = o.prepFrom > 0 ? o.prepFrom : o.acceptedAt > 0 ? o.acceptedAt : o.createdAt;
    const due = o.deadline > 0 ? o.deadline : start + o.prepMinutes * 60000; // the merchant app's own clock when it was read
    return '<div><span class="prep mono" data-kind="prep" data-due="' + due + '"></span>' + (o.prepMinutes > 0 ? '<span class="prepof">of ' + o.prepMinutes + ' min</span>' : '') + '</div>';
  }

  function ticketState(o, col) {
    const settings = (S.data && S.data.settings) || {};
    const pinHold = !!settings.gofoodHold && o.platform === 'gofood' && o.pinWait && !o.pin;
    const cancelled = o.status === 'CANCELLED' && o.cancelOpen;
    const hold = !cancelled && (o.stage === 'HOLD' || pinHold) && (col === 'NEW' || col === 'ACCEPTED');
    return { pinHold, cancelled, hold };
  }

  function statusLabel(o) {
    if (o.status === 'DELIVERED') return o.deliveryConfirmed ? 'Delivered' : (o.autoDone ? 'System Done' : 'Done');
    return { READY: 'Ready', OUT_FOR_DELIVERY: 'Out for delivery', CANCELLED: 'CANCELLED' }[o.status] || o.status;
  }

  function statusBadgeCls(o) {
    if (o.status === 'CANCELLED') return 'bad';
    if (o.status === 'DELIVERED') return o.deliveryConfirmed ? 'teal' : (o.autoDone ? 'sysdone' : 'grey');
    if (o.status === 'READY') return 'ok';
    if (o.status === 'OUT_FOR_DELIVERY') return 'blue';
    return 'grey';
  }

  function ticketChipsHTML(o, col, pinHold) {
    const chips = [];
    if (!col && o.driverStatus === 'ARRIVED' && o.status !== 'OUT_FOR_DELIVERY' && o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && o.stage !== 'PICKED_UP') chips.push('<span class="badge ok">Driver arrived</span>');
    // found on the merchant app's own list without a notification: it may be a second copy of an order already cooked (the label says the same)
    if (o.foundInApp) chips.push('<span class="badge bad attn-dup">ATTENTION · POSSIBLE DUPLICATED</span>');
    if (o.isTest) chips.push('<span class="badge grey">TEST · no merchant job</span>');
    if (o.autoAccepted) chips.push('<span class="badge purple">Auto-accepted</span>');
    if (o.selfPickup) chips.push('<span class="badge teal">Self pickup</span>');
    if (o.pinWait && !o.pin && !pinHold) chips.push(o.platform === 'gofood' ? '<span class="badge bad">WAITING PIN</span>' : '<span class="badge grey">Reading details…</span>');
    if (!col) chips.push('<span class="badge ' + statusBadgeCls(o) + '">' + esc(statusLabel(o)) + '</span>');
    return chips.length ? '<div class="chipline">' + chips.join('') + '</div>' : '';
  }

  function ticketActionsHTML(o, col, st) {
    if (st.cancelled) return '<button class="btn gotit block" data-act="gotit" data-id="' + esc(o.id) + '">GOT IT</button>';
    if (st.hold && col === 'ACCEPTED') return '<button class="btn holdbtn block" disabled>HOLD</button>' + (st.pinHold ? '<button class="textbtn block" style="width:100%" data-act="startpin" data-id="' + esc(o.id) + '">Start anyway (no PIN)</button>' : '');
    if (st.hold && col === 'NEW') return '<button class="btn holdbtn block" disabled>HOLD</button><button class="textbtn block" style="width:100%" data-act="accept" data-id="' + esc(o.id) + '">Accept anyway</button>';
    if (isDup(o)) return armedBtn('rmdup:' + o.id, 'btn line block', 'Remove duplicate', 'Tap again: remove', 'data-id="' + esc(o.id) + '" data-do="removeDuplicate"') +
      armedBtn('keep:' + o.id, 'btn line block', 'Not a duplicate', 'TAP AGAIN: NOT A DUPLICATE', 'data-id="' + esc(o.id) + '" data-do="notDuplicate"');
    if (col === 'NEW') {
      const at = acceptAt(o);
      if (at > now()) return '<button class="btn accept block" data-act="accept" data-id="' + esc(o.id) + '" data-kind="acceptwait" data-at="' + at + '" disabled>ACCEPT IN ' + clock(at - now()) + '</button>';
      return '<button class="btn accept block" data-act="accept" data-id="' + esc(o.id) + '">ACCEPT</button>';
    }
    if (col === 'ACCEPTED') return (readyNotFound(o) ? armedBtn('findready:' + o.id, 'btn line block', 'FIND READY CARD', 'TAP AGAIN: FIND CARD', 'data-id="' + esc(o.id) + '" data-do="findReady"') : '') +
      armedBtn('ready:' + o.id, 'btn ready block', 'READY', 'TAP AGAIN: READY', 'data-id="' + esc(o.id) + '" data-do="ready"');
    if (col === 'DELIVERY') return o.status === 'OUT_FOR_DELIVERY' ? '<div class="actions two"><button class="btn line" data-act="undo" data-id="' + esc(o.id) + '">Undo</button><button class="btn done" data-act="done" data-id="' + esc(o.id) + '">DONE</button></div>'
      : '<button class="btn line block" data-act="undo" data-id="' + esc(o.id) + '">Undo</button>';
    if (col === 'READY') return '<div class="actions two"><button class="btn line" data-act="undo" data-id="' + esc(o.id) + '">Undo</button><button class="btn done" data-act="done" data-id="' + esc(o.id) + '">DONE</button></div>';
    return '<button class="btn line block" style="min-height:52px;font-size:16px" data-act="undo" data-id="' + esc(o.id) + '">Undo</button>';
  }

  function ticketItemsHTML(o) {
    return (o.items || []).map((it) => '<div><div class="item"><span class="q">' + (it.qty > 0 ? it.qty + '×' : '•') + '</span><span>' + esc(it.name) + '</span></div>' +
      (it.opts ? it.opts.split('\n').map((l) => '<div class="opt">' + esc(l) + '</div>').join('') : '') +
      (it.note ? '<div class="note">Note: ' + esc(it.note) + '</div>' : '') + '</div>').join('');
  }

  function ticketHTML(o, col) {
    const l = look(o);
    const st = ticketState(o, col);
    const items = ticketItemsHTML(o);
    const main = ticketActionsHTML(o, col, st);
    return '<article class="ticket' + (col === 'NEW' ? ' new' : '') + (st.hold ? ' onhold' : '') + (st.cancelled ? ' cancelled' : '') + (isDup(o) ? ' dup' : '') + '" style="--sc:' + l.color + '" data-id="' + esc(o.id) + '">' +
      '<div class="tband" style="background:' + l.color + ';color:' + onColor(l.color) + '"><span class="ttl">' + esc(l.title) + '</span>' + (o.sourceName ? '<span class="src">' + esc(o.sourceName) + '</span>' : '') + '<button class="rfo" data-act="refreshOrder" data-id="' + esc(o.id) + '" aria-label="Refresh this order, ' + (o.refreshCount || 0) + ' used" style="color:' + onColor(l.color) + '">' + icon('refresh') + '</button></div>' +
      ((o.refreshResult && now() - (o.refreshResultAt || 0) < 30000) ? '<div class="act">' + esc(o.refreshResult) + '</div>' : '') +
      ((o.activity && now() - (o.activityAt || 0) < 90000) ? '<div class="act"><span class="spin"></span>' + esc(o.activity) + '…</div>' : '') +
      '<div class="tbody"><div class="row"><div class="no">#' + esc(o.orderNo || '-') + '</div><div class="age mono" data-kind="age" data-since="' + o.createdAt + '" data-work="' + (col === 'NEW' || col === 'ACCEPTED' ? 1 : 0) + '"></div></div>' +
      '<div class="sub">' + esc(o.customerName || 'Customer') + ' · ' + o.itemCount + ' items' + ((o.itemCount > 0 && (o.items || []).length && (o.items || []).reduce((n, i) => n + Math.max(1, i.qty || 1), 0) < o.itemCount) ? ' (only ' + (o.items || []).reduce((n, i) => n + Math.max(1, i.qty || 1), 0) + ' listed)' : '') + '</div>' +
      (o.platform !== 'gofood' && o.longId ? '<div class="sub lid mono">' + longLabel(o.platform) + ' ' + esc(o.longId) + '</div>' : '') + dupHTML(o) +
      (st.cancelled ? '<div class="cxl"><b>CANCELLED</b>' + (o.cancelReason ? '<div>Why: ' + esc(o.cancelReason) + '</div>' : '') + '<div class="m">Check the ' + esc((PLAT[o.platform] || {}).label || '') + ' app. Stop preparing this order.</div></div>'
        : prepHTML(o, col, st.pinHold) + driverHTML(o, col)) +
      (o.pin ? '<div class="pinrow">PIN<span class="pin mono">' + esc(o.pin) + '</span></div>' : '') +
      '<div class="items">' + (items || '<div class="noitems">Items not read yet. Open the order in the merchant app and they will appear.</div>') +
      (o.note ? '<div class="note order">Order note: ' + esc(o.note) + '</div>' : '') + '</div>' +
      ticketChipsHTML(o, col, st.pinHold) +
      (!st.cancelled && o.status === 'CANCELLED' && o.cancelReason ? '<div class="cxl-reason">Reason: ' + esc(o.cancelReason) + '</div>' : '') +
      acceptClockHTML(o) + printLineHTML(o) +
      (o.attention ? '<div class="attn">' + icon('warn') + '<div class="t"><b>Needs attention</b><span class="m">' + esc(o.attention) + '. Finish it on the order phone.</span></div><button class="textbtn" data-act="retry" data-id="' + esc(o.id) + '">Retry</button><button class="textbtn" data-act="dismiss" data-id="' + esc(o.id) + '">Dismiss</button></div>' : '') +
      '<div class="actions">' + main + '</div>' +
      '<div class="more"><button class="textbtn" data-act="print" data-id="' + esc(o.id) + '">' + (o.printCount > 0 ? 'Reprint' : 'Print') + '</button><span class="grow"></span>' +
      (canDelete() ? armedBtn('delete:' + o.id, 'textbtn danger', 'Delete', 'Tap again to delete', 'data-id="' + esc(o.id) + '" data-do="delete"') : '') + '</div></div></article>';
  }

  function ticketRowHTML(o, col) {
    const l = look(o);
    const st = ticketState(o, col);
    const exp = !!S.expanded[o.id];
    const items = ticketItemsHTML(o);
    const main = ticketActionsHTML(o, col, st);
    const summary = (o.items || []).map((i) => (i.qty > 0 ? i.qty + '× ' : '') + i.name).join(', ');
    return '<article class="ticket trow' + (col === 'NEW' ? ' new' : '') + (st.hold ? ' onhold' : '') + (st.cancelled ? ' cancelled' : '') + '" style="--sc:' + l.color + '" data-act="expand" data-id="' + esc(o.id) + '">' +
      '<div class="trow-head">' +
        '<div class="trow-meta">' +
          '<div class="trow-top">' +
            '<span class="storepill" style="background:' + l.color + ';color:' + onColor(l.color) + '">' + esc(l.title) + '</span>' +
            (o.sourceName ? '<span class="badge grey">' + esc(o.sourceName) + '</span>' : '') +
            '<span class="age mono" data-kind="age" data-since="' + o.createdAt + '" data-work="' + (col === 'NEW' || col === 'ACCEPTED' ? 1 : 0) + '"></span>' +
          '</div>' +
          '<div class="trow-title">' +
            '<span class="no">#' + esc(o.orderNo || '-') + '</span>' +
            '<span class="sub">' + esc(o.customerName || 'Customer') + ' · ' + o.itemCount + ' items</span>' +
            (o.pin ? '<span class="pin mono">PIN ' + esc(o.pin) + '</span>' : '') +
          '</div>' +
          (!exp && summary ? '<div class="trow-sum">' + esc(summary) + '</div>' : '') +
          (st.cancelled ? '<div class="cxl"><b>CANCELLED</b>' + (o.cancelReason ? '<div>Why: ' + esc(o.cancelReason) + '</div>' : '') + '</div>' : prepHTML(o, col, st.pinHold) + driverHTML(o, col)) +
          ticketChipsHTML(o, col, st.pinHold) + dupHTML(o) +
          (!st.cancelled && o.status === 'CANCELLED' && o.cancelReason ? '<div class="cxl-reason">Reason: ' + esc(o.cancelReason) + '</div>' : '') +
        '</div>' +
        '<div class="trow-side">' +
          '<div class="actions">' + main + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="trow-toggle-wrap"><button class="trow-toggle" data-act="expand" data-id="' + esc(o.id) + '" aria-expanded="' + exp + '">' +
        (exp ? 'Hide details' : 'Tap here') + icon(exp ? 'chevUp' : 'chevDown') + '</button></div>' +
      ((o.refreshResult && now() - (o.refreshResultAt || 0) < 30000) ? '<div class="act">' + esc(o.refreshResult) + '</div>' : '') +
      ((o.activity && now() - (o.activityAt || 0) < 90000) ? '<div class="act"><span class="spin"></span>' + esc(o.activity) + '…</div>' : '') +
      acceptClockHTML(o) + printLineHTML(o) +
      (o.attention ? '<div class="attn">' + icon('warn') + '<div class="t"><b>Needs attention</b><span class="m">' + esc(o.attention) + '. Finish it on the order phone.</span></div><button class="textbtn" data-act="retry" data-id="' + esc(o.id) + '">Retry</button><button class="textbtn" data-act="dismiss" data-id="' + esc(o.id) + '">Dismiss</button></div>' : '') +
      (exp ? '<div class="trow-exp"><div class="items">' + (items || '<div class="noitems">Items not read yet. Open the order in the merchant app and they will appear.</div>') +
        (o.note ? '<div class="note order">Order note: ' + esc(o.note) + '</div>' : '') + '</div>' +
        '<div class="more"><button class="textbtn" data-act="print" data-id="' + esc(o.id) + '">' + (o.printCount > 0 ? 'Reprint' : 'Print') + '</button>' +
        '<button class="textbtn" data-act="refreshOrder" data-id="' + esc(o.id) + '">Refresh</button><span class="grow"></span>' +
        (canDelete() ? armedBtn('delete:' + o.id, 'textbtn danger', 'Delete', 'Tap again to delete', 'data-id="' + esc(o.id) + '" data-do="delete"') : '') + '</div></div>' : '') +
      '</article>';
  }

  function filterHTML() {
    const stores = S.data.stores || []; if (stores.length < 2) return '';
    const n = (id) => S.data.orders.filter((o) => o.storeId === id && colOf(o, now())).length;
    return '<button class="chip" data-act="filter" data-arg="" aria-pressed="' + (S.filter === '') + '">All stores</button>' +
      stores.map((s) => '<button class="chip" data-act="filter" data-arg="' + esc(s.id) + '" aria-pressed="' + (S.filter === s.id) + '"><span class="dot" style="background:' + hex6(s.color) + '"></span>' + esc(s.chip) + ' (' + n(s.id) + ')</button>').join('');
  }

  function boardHTML() {
    const t = now();
    const wide = window.matchMedia('(min-width: 900px)').matches;
    const compact = window.matchMedia('(max-width: 599px)').matches;
    const orders = S.data.orders.filter((o) => (!S.filter || o.storeId === S.filter) && matchQ(o));
    const by = { NEW: [], ACCEPTED: [], READY: [], DELIVERY: [] };
    orders.forEach((o) => { const c = colOf(o, t); if (c) by[c].push(o); });
    // a DUPLICATED pair (the duplicate and its original) is pinned on top, as on the KDS phone
    const pairIds = {}; (S.data.orders || []).filter(isDup).forEach((d) => { pairIds[d.id] = 1; const og = originalOf(d); if (og) pairIds[og.id] = 1; });
    const pin = (a, b) => (pairIds[b.id] ? 1 : 0) - (pairIds[a.id] ? 1 : 0);
    by.NEW.sort((a, b) => (b.cancelOpen ? 1 : 0) - (a.cancelOpen ? 1 : 0) || pin(a, b) || a.createdAt - b.createdAt); by.ACCEPTED.sort((a, b) => pin(a, b) || a.createdAt - b.createdAt); by.READY.sort((a, b) => pin(a, b) || b.updatedAt - a.updatedAt);
    by.DELIVERY.sort((a, b) => ((a.status === 'OUT_FOR_DELIVERY' ? 0 : 1) - (b.status === 'OUT_FOR_DELIVERY' ? 0 : 1)) || ((b.pickedUpAt || b.updatedAt) - (a.pickedUpAt || a.updatedAt)));

    if (S.layout === 'list') {
      const all = by.NEW.map((o) => [o, 'NEW']).concat(by.ACCEPTED.map((o) => [o, 'ACCEPTED'])).concat(by.READY.map((o) => [o, 'READY'])).concat(by.DELIVERY.map((o) => [o, 'DELIVERY']));
      const listTabs = [['ALL', 'All', 'No active orders', all]].concat(COLS.map(([k, lbl, emp]) => [k, lbl, emp, by[k].map((o) => [o, k])]));
      const idx = Math.min(S.listTab || 0, listTabs.length - 1);
      const cur = listTabs[idx];
      return '<div class="tabs" role="tablist">' + listTabs.map(([, lbl, , arr], i) => '<button class="tab" role="tab" data-act="listTab" data-arg="' + i + '" aria-selected="' + (idx === i) + '">' + lbl + ' (' + arr.length + ')</button>').join('') + '</div>' +
        '<div class="listboard">' + (cur[3].length ? cur[3].map(([o, c]) => ticketRowHTML(o, c)).join('') : '<div class="empty">' + esc(cur[2]) + '</div>') + '</div>';
    }

    const col = (c, label, empty, cls) => '<div class="col ' + (cls || '') + '">' + (by[c.k].length ? by[c.k].map((o) => ticketHTML(o, c.k)).join('') : '<div class="empty">' + esc(empty) + '</div>') + '</div>';
    if (wide) {
      return '<div class="board wide">' + COLS.map(([k, label, empty]) => {
        const list = by[k]; const oldest = list.length && k !== 'READY' && k !== 'DELIVERY' ? '<span class="old">oldest <span data-kind="oldest" data-since="' + Math.min.apply(null, list.map((o) => o.createdAt)) + '"></span></span>' : '';
        return '<div><div class="colhead">' + label + '<span class="n">' + list.length + '</span>' + oldest + '</div>' + col({ k }, label, empty, '') + '</div>';
      }).join('') + '</div>';
    }
    const k = COLS[Math.min(S.tab, COLS.length - 1)][0];
    return '<div class="tabs" role="tablist">' + COLS.map(([ck, label], i) => '<button class="tab" role="tab" data-act="tab" data-arg="' + i + '" aria-selected="' + (S.tab === i) + '">' + label + ' (' + by[ck].length + ')</button>').join('') + '</div>' +
      '<div class="board">' + col({ k }, '', COLS[Math.min(S.tab, COLS.length - 1)][2], 'grid-cards' + (compact ? ' compact' : '')) + '</div>';
  }

  // ----- history
  function dayBounds() {
    const d0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
    const today = d0(new Date());
    if (S.hist.range === 'today') return [today.getTime(), today.getTime() + 86400000];
    if (S.hist.range === 'yesterday') return [today.getTime() - 86400000, today.getTime()];
    const parse = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; };
    const a = parse(S.hist.from), b = parse(S.hist.to) || a;
    if (a == null) return [0, 0];
    const lo = Math.min(a, b), hi = Math.max(a, b);
    return [lo, hi + 86400000];
  }
  function histLabel() {
    if (S.hist.range === 'today') return 'Today'; if (S.hist.range === 'yesterday') return 'Yesterday';
    const [a, b] = dayBounds(); if (!a) return 'Pick dates';
    const f = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return f(a) === f(b - 1) ? f(a) : f(a) + ' – ' + f(b - 1);
  }
  function historyHTML() {
    const [lo, hi] = dayBounds();
    const compact = window.matchMedia('(max-width: 599px)').matches;
    const list = S.data.orders.filter((o) => isHistory(o) && matchQ(o) && (!S.filter || o.storeId === S.filter) && o.createdAt >= lo && o.createdAt < hi).sort((a, b) => b.updatedAt - a.updatedAt);
    const r = S.hist.range;
    const chip = (k, label) => '<button class="chip" data-act="histrange" data-arg="' + k + '" aria-pressed="' + (r === k) + '">' + label + '</button>';
    const body = list.length
      ? (S.layout === 'list' ? '<div class="listboard">' + list.map((o) => ticketRowHTML(o, null)).join('') + '</div>' : '<div class="histlist' + (compact ? ' compact' : '') + '">' + list.map((o) => ticketHTML(o, null)).join('') + '</div>')
      : '<div class="empty">No finished orders for ' + esc(histLabel().toLowerCase()) + '</div>';
    return '<div class="hist"><div class="bar">' + chip('today', 'Today') + chip('yesterday', 'Yesterday') + chip('custom', r === 'custom' ? esc(histLabel()) : 'Custom') + '</div>' +
      (r === 'custom' ? '<div class="bar"><label>From <input type="date" id="hfrom" value="' + esc(S.hist.from) + '"></label><label>To <input type="date" id="hto" value="' + esc(S.hist.to) + '"></label></div>' : '') +
      '<div class="bar"><span class="count">' + plural(list.length) + ' · ' + esc(histLabel()) + '</span></div>' +
      (list.length && canDelete() ? armedBtn('deleteMany', 'btn line small', 'Delete ' + plural(list.length), 'Tap again: delete ' + plural(list.length), 'data-do="deleteMany" data-arg="' + list.map((o) => o.id).join(',') + '"') : '') + '</div>' +
      body;
  }

  function drawerHTML() {
    if (!S.menu) return '';
    const d = S.data; const item = (act, ic, label, cur, arg) => '<button class="item-btn" data-act="' + act + '"' + (arg ? ' data-arg="' + arg + '"' : '') + (cur ? ' aria-current="true"' : '') + '>' + icon(ic) + '<span>' + label + '</span></button>';
    const who = d.user ? d.user + ' · ' + ({ ADMIN: 'Admin (owner)', MANAGER: 'Manager', STAFF: 'Staff' }[d.role] || d.role) : (S.src.demo ? 'Demo, nothing here is real' : 'Kitchen screen');
    return '<div class="scrim" data-act="closemenu"></div><nav class="drawer" aria-label="Menu"><h2>Rhea</h2><div class="who">' + esc(who) + '</div><hr>' +
      item('view', 'board', 'Kitchen board', S.view === 'board', 'board') + item('view', 'history', 'History', S.view === 'history', 'history') +
      item('layout', S.layout === 'list' ? 'grid' : 'list', S.layout === 'list' ? 'Switch to grid view' : 'Switch to list view') +
      // build S2: the dashboard, for Managers and the owner (open when the KDS has no logins)
      (S.src.live && canDelete() ? item('dashboard', 'chart', 'Dashboard') : '') + '<hr>' +
      item('sound', S.sound ? 'vol' : 'mute', S.sound ? 'Sound on (tap to mute)' : 'Turn sound on') +
      '<div class="volrow"><label for="vol">Alarm volume</label><input type="range" id="vol" min="10" max="100" step="10" value="' + Math.round(vol() * 100) + '"></div>' +
      item('testSound', 'vol', 'Test the alarm') +
      item('theme', 'theme', 'Switch dark / light') +
      (S.src.demo ? item('addTest', 'plus', 'Add a test order') : '') +
      (S.src.live && d.role !== 'OPEN' ? '<hr>' + item('logout', 'lock', 'Log out') : '') +
      (HOSTED || S.src.demo ? '<hr>' + item('exitDemo', 'link', 'Connect to my KDS') : '') +
      '<div class="ver">Web kitchen screen. The KDS phone keeps ringing and printing.</div></nav>';
  }

  /** Same fields the phone searches: order number, customer, items, store, driver, note, PIN. */
  function matchQ(o) {
    const q = (S.query || '').trim().toLowerCase(); if (!q) return true;
    const st = (S.data.stores || []).find((s) => s.id === o.storeId);
    const hay = [o.orderNo, o.displayNo, o.customerName, o.driverName, o.note, o.pin, o.sourceName, o.cancelReason, statusLabel(o), st && st.name, st && st.chip, (PLAT[o.platform] || {}).label]
      .concat((o.items || []).map((i) => i.name)).join(' ').toLowerCase();
    return q.split(/\s+/).every((w) => hay.indexOf(w) >= 0);
  }
  function opState() {
    const p = (S.data && S.data.policy) || {}; const until = Math.max(S.pauseUntil || 0, p.pausedUntil || 0);
    if (!policyOpen()) return { k: 'closed', label: 'Closed', tip: 'Closed now. Opens ' + (p.hours || '') };
    if (p.closedByHand) return { k: 'closed', label: 'Closed', tip: 'Closed by hand on the KDS: orders still show, nothing is accepted by itself' };
    if (until > now()) { const d = new Date(until); return { k: 'paused', label: 'Paused ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()), tip: 'Paused: no merchant app is visited until then' }; }
    return { k: 'open', label: 'Open', tip: 'Open' };
  }
  function opHTML() {
    const s = opState(); const can = S.src.demo;
    return '<span class="opwrap"><button class="op ' + s.k + '" data-act="' + (can ? 'opmenu' : 'optip') + '" title="' + esc(s.tip) + '" aria-label="Status: ' + esc(s.label) + (can ? '. Tap to pause or resume' : '. Set on the KDS phone') + '">' + esc(s.label) + (can ? ' ▾' : '') + '</button>' +
      (S.opMenu ? '<div class="opmenu" role="menu">' + (s.k === 'paused' ? '<button data-act="oppause" data-arg="0">Resume</button>' : '<button data-act="oppause" data-arg="15">Pause 15 minutes</button><button data-act="oppause" data-arg="30">Pause 30 minutes</button><button data-act="oppause" data-arg="60">Pause 60 minutes</button><button data-act="oppause" data-arg="today">Pause for today</button>') + '<div class="opnote">Pausing here does not pause your stores in the delivery apps.</div></div>' : '') + '</span>';
  }
  function topHTML() {
    const d = S.data; const ringing = unacked().length > 0;
    return '<div class="top"><button class="icon-btn" data-act="menu" aria-label="Menu">' + icon('menu') + '</button>' +
      '<h1><span class="ttl">' + (S.view === 'history' ? 'History' : 'Kitchen') + '</span>' + (S.src.demo ? '<span class="badge demo-badge">DEMO</span>' : '<span class="badge ' + (S.connErr ? 'bad' : 'ok') + '">' + (S.connErr ? 'Offline' : 'Live') + '</span>') + '</h1>' +
      opHTML() +
      '<button class="icon-btn" data-act="layout" aria-label="' + (S.layout === 'list' ? 'Switch to grid view' : 'Switch to list view') + '" aria-pressed="' + (S.layout === 'list') + '">' + icon(S.layout === 'list' ? 'grid' : 'list') + '</button>' +
      '<button class="icon-btn" data-act="search" aria-label="' + (S.searchOpen ? 'Close search' : 'Search orders') + '">' + icon(S.searchOpen ? 'close' : 'search') + '</button>' +
      '<button class="icon-btn" data-act="theme" aria-label="Switch dark / light">' + icon('theme') + '</button>' +
      '<button class="icon-btn" data-act="sound" aria-label="' + (S.sound ? 'Mute sound' : 'Turn sound on') + '" aria-pressed="' + S.sound + '">' + icon(S.sound ? 'vol' : 'mute') + '</button>' +
      '<button class="icon-btn" data-act="refreshAll" aria-label="Refresh the order phones">' + icon('refresh') + '</button></div>';
  }

  function overlayHTML() {
    const o = S.overlay; if (!o) return '';
    if (o === 'start') {
      const last = LS.get('kdsAddr') || '';
      return '<div class="card"><h2>Kitchen screen</h2><p>Try it with sample orders, or open the kitchen screen of your own KDS phone.</p>' +
        '<div class="stack"><button class="btn line block" data-act="startDemo">Try the demo</button></div>' +
        '<hr class="card-rule"><h2 class="card-subhead">Open my KDS</h2>' +
        '<p>Type the address shown on the KDS phone (Settings → Kitchen display), for example <b>192.168.1.50:8765</b>. You must be on the same WiFi. Your browser may ask to allow local network access.</p>' +
        '<label class="field"><span>KDS address</span><input id="addr" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="192.168.1.50:8765" value="' + esc(last) + '"></label>' +
        '<div class="err" id="oerr">' + esc(S.overlayErr) + '</div><button class="btn ready block" data-act="openKds">Open my KDS</button>' +
        '<p class="card-footnote">Why a separate page? A page on https cannot talk to the phone\'s plain http address, so this opens the page the phone serves itself.</p></div>';
    }
    if (o === 'code') {
      return '<div class="card"><h2>Pairing code</h2><p>Type the code shown on the KDS phone (Settings → Kitchen display).</p>' +
        '<label class="field"><span>Pairing code</span><input id="code" inputmode="numeric" autocomplete="off" value=""></label><div class="err">' + esc(S.overlayErr) + '</div>' +
        '<button class="btn block" data-act="saveCode">Continue</button></div>';
    }
    if (o === 'login') {
      return '<div class="card"><h2>Who is working?</h2><p>Type your name and PIN.</p>' +
        '<label class="field"><span>Name</span><input id="uname" autocomplete="username" autocapitalize="words" value="' + esc(LS.get('uname') || '') + '"></label>' +
        '<label class="field"><span>PIN</span><input id="upin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6"></label><div class="err">' + esc(S.overlayErr) + '</div>' +
        '<button class="btn block" data-act="doLogin">Log in</button></div>';
    }
    if (o === 'down') {
      return '<div class="card"><h2>Can\'t reach the KDS</h2><p>' + esc(S.overlayErr || 'Check that the KDS phone is on, in KDS mode, and that this device is on the same WiFi.') + '</p><button class="btn block" data-act="retry">Try again</button></div>';
    }
    return '';
  }

  function render() {
    applyLook();
    if (S.overlay) { setHTML(app, 'app', '<div class="shell">' + overlayHTML() + '</div>'); return; }
    if (!S.data) { setHTML(app, 'app', '<div class="shell"><div class="empty">Loading…</div></div>'); return; }
    const shell = '<div class="shell"><div id="s-marq"></div><div id="s-conn"></div><div id="s-top"></div><div id="s-search"></div><div class="pills" id="s-pills"></div><div id="s-alarm"></div><div class="chips" id="s-filter"></div><div class="body" id="s-body"></div></div><div id="s-drawer"></div>';
    if (!$('#s-body')) { cache.app = shell; app.innerHTML = shell; Object.keys(cache).forEach((k) => { if (k !== 'app') delete cache[k]; }); }
    setHTML($('#s-top'), 'top', topHTML());
    setHTML($('#s-conn'), 'conn', (S.connErr ? '<div class="conn" role="status"><span>' + esc(S.connErr) + '</span></div>' : '') + (S.sound && !S.ready ? '<div class="conn info"><span>Tap anywhere to turn the alarm sound on</span></div>' : ''));
    setHTML($('#s-search'), 'search', S.searchOpen ? '<div class="search"><input id="q" type="search" inputmode="search" autocomplete="off" placeholder="Order no., customer, item, store, driver" value="' + esc(S.query) + '"></div>' : '');
    setHTML($('#s-pills'), 'pills', pillsHTML());
    setHTML($('#s-marq'), 'marq', marqueeHTML());
    setHTML($('#s-alarm'), 'alarm', alarmHTML());
    setHTML($('#s-filter'), 'filter', filterHTML());
    setHTML($('#s-body'), 'body', S.view === 'history' ? historyHTML() : boardHTML());
    setHTML($('#s-drawer'), 'drawer', drawerHTML());
    $('#s-filter').style.display = filterHTML() ? '' : 'none';
    tick();
  }

  // ------------------------------------------------------------------ timers (text only, so animations are not restarted)
  function tick() {
    if (!S.data) return;
    const t = now(); const set = S.data.settings || {};
    const warn = Math.max(1, set.warnMin || 10), late = Math.max(warn + 1, set.lateMin || 20);
    $$('[data-kind=age]').forEach((el) => {
      const ms = t - Number(el.dataset.since); el.textContent = ageText(ms);
      const m = ms / 60000; el.classList.toggle('late', el.dataset.work === '1' && m >= late); el.classList.toggle('warn', el.dataset.work === '1' && m >= warn && m < late);
    });
    $$('[data-kind=prep]').forEach((el) => {
      const left = Number(el.dataset.due) - t; const lateNow = left < 0, soon = !lateNow && left <= 120000;
      el.textContent = lateNow ? 'LATE +' + clock(left) : clock(left) + ' left';
      el.classList.toggle('late', lateNow); el.classList.toggle('soon', soon);
      el.setAttribute('aria-label', lateNow ? 'Late by ' + clock(left) : clock(left) + ' left to prepare');
    });
    $$('[data-kind=hold]').forEach((el) => { el.textContent = clock(t - Number(el.dataset.since)); });
    $$('[data-kind=aclock]').forEach((el) => {
      const left = Number(el.dataset.by) - t, passed = left <= 0;
      el.querySelector('span').textContent = passed ? 'Accept time passed: check ' + el.dataset.app : 'EXPIRES ' + clock(left);
      el.classList.toggle('bad', passed || left < 60000);
    });
    $$('[data-kind=acceptwait]').forEach((el) => { const left = Number(el.dataset.at) - t; if (left > 0) el.textContent = 'ACCEPT IN ' + clock(left); else { el.textContent = 'ACCEPT'; el.disabled = false; el.removeAttribute('data-kind'); } });
    // build 12: on the phone layout a new order opens the New tab once nobody touched the screen for N s (KdsRules.switchToNew)
    const after = +(set.newTabAfterSec || 0);
    if (after > 0 && S.layout !== 'list' && !window.matchMedia('(min-width: 900px)').matches) {
      const newest = Math.max(0, ...(S.data.orders || []).filter((o) => colOf(o, t) === 'NEW').map((o) => o.createdAt));
      if (newest > (S.lastSwitchFor || 0) && Date.now() - (S.lastTouch || 0) >= after * 1000) { S.lastSwitchFor = newest; if (S.tab !== 0) { S.tab = 0; delete cache.body; render(); } }
    }
    $$('[data-kind=oldest]').forEach((el) => { el.textContent = ageText(t - Number(el.dataset.since)); });
    $$('[data-kind=pillage]').forEach((el) => { el.textContent = shortAge(t - Number(el.dataset.at)); });
    $$('[data-kind=driver]').forEach((el) => {
      const eta = Number(el.dataset.eta); const out = $('[data-kind=dtimer]', el);
      out.textContent = eta > 0 ? (eta - t >= 0 ? 'ETA ' + clock(eta - t) : 'ETA +' + clock(eta - t)) : clock(t - Number(el.dataset.since));
    });
  }

  // ------------------------------------------------------------------ sound
  // The alarm is a generated WAV played through an <audio> element, not a quiet Web Audio beep:
  //  - a hard-edged siren near full scale (about 9 dB louder than a plain sine at the same setting)
  //  - loops until every order is accepted, like the app
  //  - an <audio> element is not muted by the iPhone silent switch the way Web Audio is
  // The device's own media volume still sets the final loudness: turn it up.
  const SR = 22050;
  function makeWav(parts) { // parts: [[hz, seconds], ...]; hz 0 = silence
    let total = 0; parts.forEach((q) => { total += Math.round(q[1] * SR); });
    const buf = new ArrayBuffer(44 + total * 2), v = new DataView(buf);
    const w = (o, str) => { for (let k = 0; k < str.length; k++) v.setUint8(o + k, str.charCodeAt(k)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + total * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, total * 2, true);
    // build the samples, then scale the loudest one to 97% of full scale (louder, without clipping)
    const x = new Float32Array(total); let at = 0, peak = 0.0001;
    parts.forEach((q) => {
      const f = q[0], n = Math.round(q[1] * SR);
      for (let k = 0; k < n; k++, at++) {
        if (f > 0) {
          const ph = 2 * Math.PI * f * k / SR;
          const y = (Math.tanh(2.2 * Math.sin(ph)) + 0.25 * Math.sin(3 * ph)) * Math.min(1, k / (SR * 0.006), (n - k) / (SR * 0.006)); // square-ish, short fades
          x[at] = y; if (Math.abs(y) > peak) peak = Math.abs(y);
        }
      }
    });
    for (let k = 0; k < total; k++) v.setInt16(44 + k * 2, Math.round((x[k] / peak) * 0.97 * 32767), true);
    return new Blob([buf], { type: 'audio/wav' });
  }
  const ALARM = [[880, 0.22], [660, 0.22], [880, 0.22], [660, 0.22], [0, 0.3]];
  const CHIME = [[988, 0.18], [1319, 0.32]];
  const vol = () => { const v = Number(LS.get('vol')); return (v >= 10 && v <= 100 ? v : 100) / 100; };
  function sounds() {
    if (!S.alarm) {
      S.alarm = new Audio(URL.createObjectURL(makeWav(ALARM))); S.alarm.loop = true; S.alarm.preload = 'auto';
      S.chime = new Audio(URL.createObjectURL(makeWav(CHIME))); S.chime.preload = 'auto';
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not supported */ }
    }
    S.alarm.volume = vol(); S.chime.volume = vol();
    return S;
  }
  // a browser only allows sound after a tap: unlock both players inside one
  function unlockAudio() {
    sounds();
    const un = (a) => a.play().then(() => { a.pause(); a.currentTime = 0; }).catch(() => {});
    un(S.alarm); un(S.chime);
    S.ready = true;
  }
  function playChime() { if (!S.sound) return; sounds(); S.chime.currentTime = 0; S.chime.play().catch(() => { S.ready = false; }); }
  function soundLoop() {
    if (!S.sound || !S.data || !S.alarm) return;
    const want = S.ready && unacked().length > 0;
    if (want && S.alarm.paused) S.alarm.play().catch(() => { S.ready = false; render(); });
    if (!want && !S.alarm.paused) { S.alarm.pause(); S.alarm.currentTime = 0; }
  }
  function chimeIfHoldLifted(orders) {
    orders.forEach((o) => { if (S.holds[o.id] === 'HOLD' && o.stage !== 'HOLD') playChime(); S.holds[o.id] = o.stage; });
  }

  // ------------------------------------------------------------------ networking
  S.fetchedAt = Date.now();
  async function poll() {
    if (!S.src || S.overlay === 'start') return;
    try {
      const d = await S.src.state();
      S.fetchedAt = Date.now(); chimeIfHoldLifted(d.orders || []);
      S.data = d; S.connErr = ''; if (S.overlay === 'down') S.overlay = null;
      // build S2: the dashboard sent a person here to log in: back to it once logged in as a Manager or the owner
      if (params.get('then') === 'stats' && S.src.live && canDelete()) { location.replace('stats.html'); return; }
      render();
    } catch (e) {
      if (e.status === 401 && e.message === 'wrong code') { S.overlay = 'code'; S.overlayErr = LS.get('code') ? 'That code was not accepted' : ''; render(); return; }
      if (e.status === 401) { S.overlay = 'login'; S.overlayErr = ''; render(); return; }
      S.connErr = 'Connection lost, retrying…'; if (!S.data) { S.overlay = 'down'; S.overlayErr = ''; }
      render();
    }
  }
  async function connect() {
    try {
      S.helloInfo = await S.src.hello();
    } catch (e) { S.overlay = 'down'; S.overlayErr = 'No answer from this address.'; render(); return; }
    if (!S.src.demo && !LS.get('code')) { S.overlay = 'code'; render(); return; }
    await poll();
  }
  async function act(action, id, arg) {
    try { await S.src.act(action, id, arg); } catch (e) { toast(e.status === 403 ? 'Not allowed for your role' : 'Could not do that: ' + e.message); }
    await poll();
  }
  // a store-wide refresh waits while a ticket is active (same rule as the app: RefreshRules.refreshAllAllowed)
  const ACTIVE_MSG = 'Active ticket exist: tap Refresh in the ticket card or mark the ticket Done';
  function activeTicket() { return ((S.data && S.data.orders) || []).some((o) => o.status === 'NEW' || o.status === 'ACCEPTED' || o.status === 'READY' || o.status === 'OUT_FOR_DELIVERY'); }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600); }

  // ------------------------------------------------------------------ events
  document.addEventListener('pointerdown', () => { S.lastTouch = Date.now(); if (S.sound && !S.ready) { unlockAudio(); render(); } }, { passive: true });
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act, id = el.dataset.id, arg = el.dataset.arg;
    if (a === 'armed') {
      const key = el.dataset.key;
      if (S.armed && S.armed.key === key) { S.armed = null; render(); await act(el.dataset.do, id, arg); return; }
      S.armed = { key }; render(); clearTimeout(S.armedH); S.armedH = setTimeout(() => { S.armed = null; render(); }, 3000); return;
    }
    switch (a) {
      case 'accept': case 'ready': case 'done': case 'undo': case 'dismiss': case 'acceptAll': case 'gotit': case 'startpin': case 'retry': return act(a, id, arg);
      case 'refreshOrder': { const o = (S.data.orders || []).find((x) => x.id === id); await act('refreshOrder', id, ''); return toast('Refresh sent for #' + ((o && o.orderNo) || '-')); }
      case 'print': await act('print', id); return toast('Sent to the KDS printer');
      case 'refreshAll': if (activeTicket()) { await act('findNew', '', ''); return toast('Find new orders sent to the order phones (tickets are active: a full refresh waits)'); } await act('refresh', '', ''); return toast('Refresh sent to the order phones');
      case 'refreshStore': if (activeTicket()) return toast(ACTIVE_MSG); await act('refresh', '', arg); return toast('Refresh sent');
      case 'filter': S.filter = arg || ''; return render();
      case 'tab': S.tab = Number(arg); return render();
      case 'listTab': S.listTab = Number(arg); return render();
      case 'layout': S.layout = S.layout === 'list' ? 'grid' : 'list'; LS.set('layout', S.layout); S.menu = false; delete cache.body; return render();
      case 'expand': S.expanded[id] = !S.expanded[id]; delete cache.body; return render();
      case 'histrange': S.hist.range = arg; if (arg === 'custom' && !S.hist.from) { const d = new Date(); S.hist.from = S.hist.to = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); } return render();
      case 'menu': S.menu = true; return render();
      case 'perr': S.perr = S.perr || {}; S.perr[id] = !S.perr[id]; delete cache.body; return render();
      case 'search': S.searchOpen = !S.searchOpen; if (!S.searchOpen) S.query = ''; render(); if (S.searchOpen) { const q = $('#q'); if (q) q.focus(); } return;
      case 'opmenu': S.opMenu = !S.opMenu; return render();
      case 'optip': return toast(opState().tip + '. The KDS phone sets the open hours and pauses.');
      case 'oppause': { const m = arg === 'today' ? ((() => { const d = new Date(); d.setHours(24, 0, 0, 0); return (d.getTime() - now()) / 60000; })()) : Number(arg); S.pauseUntil = m > 0 ? now() + m * 60000 : 0; S.opMenu = false; return render(); }
      case 'closemenu': S.menu = false; return render();
      case 'view': S.view = arg; S.menu = false; return render();
      case 'dashboard': location.href = 'stats.html'; return;
      case 'sound': S.sound = !S.sound; LS.set('sound', S.sound ? '1' : '0'); if (S.sound) { unlockAudio(); setTimeout(() => { S.chime.currentTime = 0; S.chime.play().catch(() => {}); }, 120); } else if (S.alarm) { S.alarm.pause(); S.alarm.currentTime = 0; } S.menu = false; return render();
      case 'testSound': { S.sound = true; LS.set('sound', '1'); unlockAudio(); setTimeout(() => { S.alarm.currentTime = 0; S.alarm.play().catch(() => {}); setTimeout(() => { if (!unacked().length) { S.alarm.pause(); S.alarm.currentTime = 0; } }, 2600); }, 150); toast('Playing the alarm for a moment'); return render(); }
      case 'theme': { const cur = document.documentElement.getAttribute('data-theme'); S.themePref = cur === 'dark' ? 'LIGHT' : 'DARK'; LS.set('theme', S.themePref); S.menu = false; return render(); }
      case 'addTest': S.menu = false; return act('addTest');
      case 'logout': await S.src.logout(); S.data = null; S.menu = false; S.overlay = 'login'; return render();
      case 'exitDemo': S.menu = false; S.src = null; S.data = null; S.mode = 'start'; S.overlay = 'start'; return render();
      case 'startDemo': S.mode = 'demo'; S.src = demoSource(); S.overlay = null; return connect();
      case 'openKds': {
        const v = ($('#addr').value || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
        if (!/^[A-Za-z0-9.\-]+(:\d{2,5})?$/.test(v)) { S.overlayErr = 'Type it like 192.168.1.50:8765'; return render(); }
        LS.set('kdsAddr', v); location.href = 'http://' + (v.indexOf(':') < 0 ? v + ':8765' : v) + '/'; return;
      }
      case 'saveCode': { const c = ($('#code').value || '').trim(); if (!c) { S.overlayErr = 'Type the code'; return render(); } LS.set('code', c); S.overlay = null; S.overlayErr = ''; return poll(); }
      case 'doLogin': {
        const n = ($('#uname').value || '').trim(), p = $('#upin').value || '';
        try { await S.src.login(n, p); LS.set('uname', n); S.overlay = null; S.overlayErr = ''; return poll(); }
        catch (er) { S.overlayErr = er.status === 429 ? 'Too many tries. Wait ' + ((er.body && er.body.seconds) || 30) + ' seconds.' : er.status === 401 && er.message === 'wrong code' ? 'Wrong pairing code' : 'Wrong name or PIN'; return render(); }
      }
      case 'retry': S.overlay = null; return connect();
    }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'q') { S.query = e.target.value; delete cache.body; delete cache.filter; render(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } return; } if (e.target.id === 'vol') { LS.set('vol', e.target.value); if (S.alarm) { S.alarm.volume = vol(); S.chime.volume = vol(); } } });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'hfrom') { S.hist.from = e.target.value; if (!S.hist.to || S.hist.to < S.hist.from) S.hist.to = S.hist.from; render(); }
    if (e.target.id === 'hto') { S.hist.to = e.target.value; render(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = $('.card .btn'); if (b && e.target.tagName === 'INPUT') b.click(); } if (e.key === 'Escape' && S.menu) { S.menu = false; render(); } });
  window.matchMedia('(min-width: 900px)').addEventListener('change', () => { delete cache.body; render(); });
  window.matchMedia('(max-width: 599px)').addEventListener('change', () => { delete cache.body; render(); });

  // ------------------------------------------------------------------ start
  if (params.has('demo')) { S.mode = 'demo'; S.src = demoSource(); connect(); }
  else if (HOSTED) { S.mode = 'start'; S.overlay = 'start'; render(); }
  else { S.mode = 'phone'; S.src = phoneSource(); connect(); }
  setInterval(() => { if (S.mode === 'demo' || S.mode === 'phone') poll(); }, 2000);
  setInterval(() => { tick(); soundLoop(); }, 1000);
  window.__kds = { S, render, tick, makeWav, ALARM, CHIME, SR }; // handy for tests
})();
