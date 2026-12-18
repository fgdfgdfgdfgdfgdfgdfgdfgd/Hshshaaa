// Pitch Duel - one server for the website AND the multiplayer (Express + WebSockets).
// The server runs the whole match. Clients only send their keys and draw what the server sends.
const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/healthz', (req, res) => res.send('ok')); // Render health check

const server = http.createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 2048 });

/* ---------------- physics (same numbers as public/game.js) ---------------- */
const DT = 1000 / 60, KR = 60, MAX_TEAM = 4;
const ARENAS = {
  classic: { w: 840, h: 400, gh: 130 },
  indoor: { w: 620, h: 300, gh: 110 },
  pro: { w: 1100, h: 520, gh: 160 },
  neon: { w: 900, h: 420, gh: 140 },
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function mk(x, y, r, im, d, b, team, kind) {
  return { x, y, vx: 0, vy: 0, r, im, d, b, team, kind, fl: 0, kReady: true, in: { x: 0, y: 0, k: 0 } };
}
function segs(A) {
  const W = A.w, H = A.h, a = H / 2 - A.gh / 2, b = H / 2 + A.gh / 2, D = 30;
  return [[0, 0, W, 0], [0, H, W, H], [0, 0, 0, a], [0, b, 0, H], [W, 0, W, a], [W, b, W, H],
    [0, a, -D, a], [-D, a, -D, b], [-D, b, 0, b], [W, a, W + D, a], [W + D, a, W + D, b], [W + D, b, W, b]];
}
function touch(g, p) { if (g.last !== p) { g.prev = g.last; g.last = p; } }

function dd(g, a, b) { // disc vs disc
  let dx = b.x - a.x, dy = b.y - a.y, D = dx * dx + dy * dy;
  const rr = a.r + b.r;
  if (D >= rr * rr || D === 0) return;
  D = Math.sqrt(D);
  const nx = dx / D, ny = dy / D, s = a.im + b.im;
  if (!s) return;
  const o = rr - D;
  a.x -= nx * o * a.im / s; a.y -= ny * o * a.im / s;
  b.x += nx * o * b.im / s; b.y += ny * o * b.im / s;
  if (a.kind === 'ball' && b.kind === 'p') touch(g, b); else if (b.kind === 'ball' && a.kind === 'p') touch(g, a);
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (vn < 0) {
    const j = -(1 + a.b * b.b) * vn / s;
    a.vx -= j * a.im * nx; a.vy -= j * a.im * ny;
    b.vx += j * b.im * nx; b.vy += j * b.im * ny;
  }
}
function dw(d, s) { // disc vs wall segment
  const ex = s[2] - s[0], ey = s[3] - s[1];
  let t = ((d.x - s[0]) * ex + (d.y - s[1]) * ey) / (ex * ex + ey * ey);
  t = clamp(t, 0, 1);
  const dx = d.x - (s[0] + ex * t), dy = d.y - (s[1] + ey * t), D = Math.hypot(dx, dy);
  if (D >= d.r || D === 0) return;
  const nx = dx / D, ny = dy / D, o = d.r - D;
  d.x += nx * o; d.y += ny * o;
  const vn = d.vx * nx + d.vy * ny;
  if (vn < 0) { const e = 1 + (d.kind === 'ball' ? 0.65 : 0.1); d.vx -= e * vn * nx; d.vy -= e * vn * ny; }
}

function reset(g, first) {
  const A = g.a, b = g.ball;
  b.x = A.w / 2; b.y = A.h / 2; b.vx = b.vy = 0;
  for (const p of g.pl) {
    const n = p.n, i = p.idx;
    p.x = p.team ? A.w * (1 - p.f) : A.w * p.f;
    p.y = A.h / 2 + ((i === 0 || (n > 1 && i === n - 1)) ? 0 : (i % 2 ? 1 : -1) * A.h * 0.2);
    p.vx = p.vy = 0; p.kReady = true; p.fl = 0;
  }
  g.kicked = false; g.last = g.prev = null; g.first = first; g.st = 'cd'; g.t = first ? 180 : 70;
}
function goal(g, t) {
  const s = g.last, og = s && s.team !== t;
  g.score[t]++; g.st = 'goal'; g.t = 110; g.ko = 1 - t;
  g.gm = 'GOAL!\n' + (s ? s.name + (og ? ' (own goal)' : '') : '');
  g.ev.push('g' + t);
}
function step(g) {
  const A = g.a, b = g.ball;
  for (const p of g.pl) {
    let ix = p.in.x, iy = p.in.y;
    const l = Math.hypot(ix, iy);
    if (l > 1) { ix /= l; iy /= l; }
    const a = p.in.k ? 0.07 : 0.1;
    p.vx += ix * a; p.vy += iy * a;
    if (!p.in.k) p.kReady = true;
    else if (p.kReady && g.st !== 'cd') {
      const dx = b.x - p.x, dy = b.y - p.y, D = Math.hypot(dx, dy);
      if (D > 0 && D < p.r + b.r + 4) {
        b.vx += dx / D * 5; b.vy += dy / D * 5;
        p.kReady = false; p.fl = 8; g.kicked = true; touch(g, p); g.ev.push('k');
      }
    }
    if (p.fl > 0) p.fl--;
  }
  for (const d of g.discs) { d.x += d.vx; d.y += d.vy; d.vx *= d.d; d.vy *= d.d; }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 14) { b.vx *= 14 / sp; b.vy *= 14 / sp; }
  for (let i = 0; i < g.discs.length; i++) for (let j = i + 1; j < g.discs.length; j++) dd(g, g.discs[i], g.discs[j]);
  for (const d of g.discs) if (d.kind !== 'post') for (const s of g.seg) dw(d, s);
  if (g.st === 'cd') { b.x = A.w / 2; b.y = A.h / 2; b.vx = b.vy = 0; }
  if (!g.kicked) { // kickoff rules: own half only, other team stays out of the centre circle
    const h = A.w / 2;
    for (const p of g.pl) {
      if (p.team === 0) { if (p.x > h - p.r) p.x = h - p.r; } else if (p.x < h + p.r) p.x = h + p.r;
      if (p.team !== g.ko) {
        const dx = p.x - h, dy = p.y - A.h / 2, D = Math.hypot(dx, dy), m = KR + p.r;
        if (D < m) { const nx = D ? dx / D : (p.team ? 1 : -1), ny = D ? dy / D : 0; p.x = h + nx * m; p.y = A.h / 2 + ny * m; }
      }
    }
  }
  if (g.st !== 'cd' && !g.kicked && Math.hypot(b.vx, b.vy) > 0.3) g.kicked = true;
  if (g.st === 'play' && b.y > A.h / 2 - A.gh / 2 && b.y < A.h / 2 + A.gh / 2) {
    if (b.x < -b.r) goal(g, 1); else if (b.x > A.w + b.r) goal(g, 0);
  }
}
function tick(g) {
  g.fr++; step(g);
  if (g.st === 'cd') { if (--g.t <= 0) { g.st = 'play'; g.ev.push('w'); } }
  else if (g.st === 'goal') { if (--g.t <= 0) reset(g, false); }
  else if (g.st === 'play') { g.time -= 1 / 60; if (g.time <= 0) { g.time = 0; g.st = 'end'; g.ev.push('w'); } }
}

/* ---------------- rooms ---------------- */
const rooms = new Map();
let nextId = 1;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const sendAll = (r, o) => { const s = JSON.stringify(o); for (const c of r.clients) if (c.readyState === 1) c.send(s); };
const cleanName = n => String(n || 'Player').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12) || 'Player';
const axis = v => clamp(+v || 0, -1, 1);

function newCode() {
  let c;
  do { c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); } while (rooms.has(c));
  return c;
}
function sendLobby(r) {
  sendAll(r, { t: 'lobby', code: r.code, host: r.host.id, arena: r.arena, dur: r.dur,
    players: [...r.clients].map(c => ({ id: c.id, name: c.name, team: c.team })) });
}
function toLobby(r) { r.state = 'lobby'; r.g = null; for (const c of r.clients) c.p = null; sendLobby(r); }
function addToRoom(r, ws, name) {
  const n = [0, 0];
  for (const c of r.clients) n[c.team]++;
  ws.name = cleanName(name); ws.team = n[0] <= n[1] ? 0 : 1; ws.room = r; ws.p = null;
  r.clients.add(ws);
  sendLobby(r);
}
function leave(ws) {
  const r = ws.room;
  if (!r) return;
  ws.room = null; r.clients.delete(ws);
  if (!r.clients.size) { rooms.delete(r.code); return; }
  if (ws.p) { // remove their player from a running match
    ws.p.gone = true;
    r.g.pl = r.g.pl.filter(p => p !== ws.p); r.g.discs = r.g.discs.filter(d => d !== ws.p); ws.p = null;
  }
  if (r.host === ws) r.host = r.clients.values().next().value;
  if (r.state === 'ended') toLobby(r); else if (r.state === 'lobby') sendLobby(r);
}

function startMatch(r) {
  const A = ARENAS[r.arena];
  const g = { a: A, seg: segs(A), all: [], pl: [], discs: [], score: [0, 0], time: r.dur * 60, fr: 0, ko: 0, last: null, prev: null, kicked: false, gm: '', ev: [] };
  g.ball = mk(A.w / 2, A.h / 2, 10, 1, 0.99, 0.8, -1, 'ball');
  g.discs.push(g.ball);
  for (const x of [0, A.w]) for (const y of [A.h / 2 - A.gh / 2, A.h / 2 + A.gh / 2]) g.discs.push(mk(x, y, 5, 0, 1, 0.9, -1, 'post'));
  for (const t of [0, 1]) {
    const cs = [...r.clients].filter(c => c.team === t), n = cs.length;
    cs.forEach((c, i) => {
      const p = mk(0, 0, 15, 0.5, 0.96, 0.6, t, 'p');
      Object.assign(p, { idx: i, n, f: n === 1 ? 0.38 : 0.38 - 0.3 * i / (n - 1), id: c.id, name: c.name });
      c.p = p; g.all.push(p); g.pl.push(p); g.discs.push(p);
    });
  }
  reset(g, true);
  r.g = g; r.state = 'play';
  sendAll(r, { t: 'start', arena: r.arena, dur: r.dur, players: g.all.map(p => ({ id: p.id, name: p.name, team: p.team, idx: p.idx })) });
}
function snapshot(r) {
  const g = r.g, rd = v => Math.round(v * 10) / 10;
  sendAll(r, { t: 'snap', b: [rd(g.ball.x), rd(g.ball.y)], p: g.all.map(p => (p.gone ? [0, 0, 0, 1] : [rd(p.x), rd(p.y), p.fl])),
    sc: g.score, tm: Math.round(g.time * 10) / 10, st: g.st, c: g.t, f: g.first ? 1 : 0, ko: g.ko, kk: g.kicked ? 1 : 0, gm: g.gm, ev: g.ev });
  g.ev = [];
}

/* 60 updates per second for every room that is playing; players get 30 snapshots per second */
let last = Date.now(), acc = 0;
setInterval(() => {
  const now = Date.now();
  acc = Math.min(acc + now - last, 250); last = now;
  while (acc >= DT) {
    acc -= DT;
    for (const r of rooms.values()) {
      if (r.state !== 'play') continue;
      tick(r.g);
      if (r.g.fr % 2 === 0 || r.g.st === 'end') snapshot(r);
      if (r.g.st === 'end') { r.state = 'ended'; sendAll(r, { t: 'end', sc: r.g.score, host: r.host.id }); }
    }
  }
}, 8);

/* ---------------- connections ---------------- */
wss.on('connection', ws => {
  ws.id = nextId++; ws.alive = true; ws.room = null; ws.p = null;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => leave(ws));
  send(ws, { t: 'hi', id: ws.id });

  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    const r = ws.room;

    if (m.t === 'in') { if (ws.p) ws.p.in = { x: axis(m.x), y: axis(m.y), k: m.k ? 1 : 0 }; return; }

    if (m.t === 'create' && !r) {
      const room = { code: newCode(), host: ws, clients: new Set(), arena: 'classic', dur: 3, state: 'lobby', g: null };
      rooms.set(room.code, room); addToRoom(room, ws, m.name);
    } else if (m.t === 'join' && !r) {
      const room = rooms.get(String(m.code || '').toUpperCase());
      if (!room) return send(ws, { t: 'err', m: 'Room not found. Check the code.' });
      if (room.state !== 'lobby') return send(ws, { t: 'err', m: 'That match has already started.' });
      if (room.clients.size >= MAX_TEAM * 2) return send(ws, { t: 'err', m: 'That room is full.' });
      addToRoom(room, ws, m.name);
    } else if (!r) {
      return;
    } else if (m.t === 'team' && r.state === 'lobby') {
      const t = m.team === 1 ? 1 : 0;
      if (t === ws.team) return;
      if ([...r.clients].filter(c => c.team === t).length >= MAX_TEAM) return send(ws, { t: 'err', m: 'That team is full.' });
      ws.team = t; sendLobby(r);
    } else if (m.t === 'cfg' && r.host === ws && r.state === 'lobby') {
      if (ARENAS[m.arena]) r.arena = m.arena;
      if ([1, 2, 3, 5].includes(+m.dur)) r.dur = +m.dur;
      sendLobby(r);
    } else if (m.t === 'start' && r.host === ws && r.state === 'lobby') {
      startMatch(r);
    } else if (m.t === 'lobby' && r.host === ws && r.state === 'ended') {
      toLobby(r);
    }
  });
});

// keep connections alive (Render's proxy closes silent connections) and drop dead ones
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 30000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log('Pitch Duel running on port ' + PORT));
