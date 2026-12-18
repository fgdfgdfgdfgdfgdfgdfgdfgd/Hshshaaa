// Multiplayer client: talks to the server, shows the lobby, and hands server snapshots to game.js.
(() => {
const $ = s => document.querySelector(s), PD = window.PD;
let ws = null, me = null, team = 0, inRoom = false, inGame = false, lastIn = '', lastAt = 0;

const status = t => { $('#ostat').textContent = t; $('#lstat').textContent = t; };
const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

function connect(then) {
  if (ws && ws.readyState === 1) return then();
  if (ws) return; // still connecting
  status('Connecting...');
  const w = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  w.onopen = () => { status(''); then(); };
  w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (w === ws) on(m); };
  w.onclose = () => {
    if (w !== ws) return; // we closed it on purpose
    ws = null;
    const was = inRoom; inRoom = inGame = false;
    PD.stop(); PD.show('online');
    status(was ? 'Disconnected from the server.' : 'Could not connect to the server.');
  };
}

function leave() { inRoom = inGame = false; if (ws) { const w = ws; ws = null; w.close(); } }

function on(m) {
  if (m.t === 'hi') me = m.id;
  else if (m.t === 'err') status(m.m);
  else if (m.t === 'lobby') { inRoom = true; inGame = false; PD.stop(); showLobby(m); PD.show('lobby'); }
  else if (m.t === 'start') {
    inGame = true; team = m.players.find(p => p.id === me).team; lastIn = '';
    PD.startOnline({ arena: m.arena, dur: m.dur, players: m.players, me });
  }
  else if (m.t === 'snap') PD.applySnap(m, performance.now());
  else if (m.t === 'end') {
    inGame = false;
    const a = m.sc[0], b = m.sc[1];
    PD.onlineEnd(a === b ? 'Draw' : (a > b ? 0 : 1) === team ? 'You win!' : 'Defeat', a + ' - ' + b, m.host === me);
  }
}

function showLobby(m) {
  const host = m.host === me;
  $('#code').textContent = m.code;
  for (const t of [0, 1]) {
    const el = $('#t' + t); el.textContent = '';
    for (const p of m.players) if (p.team === t) {
      const d = document.createElement('p');
      d.textContent = p.name + (p.id === me ? ' (you)' : '') + (p.id === m.host ? ' \u2605' : '');
      el.appendChild(d);
    }
  }
  $('#ar2').value = m.arena; $('#du2').value = m.dur;
  $('#ar2').disabled = $('#du2').disabled = !host;
  $('#kick').style.display = host ? '' : 'none';
  status(host ? 'You are the host. Kick off when everyone has picked a team.' : 'Waiting for the host to start...');
}

/* buttons */
$('#ar2').innerHTML = Object.keys(PD.ARENAS).map(k => '<option value="' + k + '">' + PD.ARENAS[k].n + '</option>').join('');
$('#mk').onclick = () => connect(() => send({ t: 'create', name: PD.S.name }));
$('#jn').onclick = () => {
  const c = $('#jc').value.trim().toUpperCase();
  if (c.length < 4) return status('Enter the 4-letter room code.');
  connect(() => send({ t: 'join', code: c, name: PD.S.name }));
};
$('#j0').onclick = () => send({ t: 'team', team: 0 });
$('#j1').onclick = () => send({ t: 'team', team: 1 });
$('#ar2').onchange = $('#du2').onchange = () => send({ t: 'cfg', arena: $('#ar2').value, dur: +$('#du2').value });
$('#kick').onclick = () => send({ t: 'start' });
$('#lv').onclick = () => { leave(); PD.show('menu'); };

/* during a match: send our keys/joystick ~30 times a second (only when they change, plus a heartbeat) */
setInterval(() => {
  if (!inGame) return;
  const i = PD.getInput(), x = +i.x.toFixed(2), y = +i.y.toFixed(2), s = x + ',' + y + ',' + i.k, now = Date.now();
  if (s !== lastIn || now - lastAt > 500) { lastIn = s; lastAt = now; send({ t: 'in', x, y, k: i.k }); }
}, 33);

window.PDNET = { leave, lobby: () => send({ t: 'lobby' }) };
})();
