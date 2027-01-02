/**
 * How fast do phones react over your Wi-Fi? A short test for The Dragon Is Only Napping.
 * Run `node reaction-test.mjs` on a computer in the same network, open the address it prints
 * on the phones, and on the computer itself to have a big screen. Nothing else is needed.
 */
/* global process, console, setTimeout, performance, URL */
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';

const PORT = Number(process.env.PORT ?? 8090);
const LOOKS = 8;
/** How long after the eye opens a release still counts as a try, in milliseconds. */
const LIMIT = 3000;

const phones = new Map();
const screens = new Set();
let look = 0;
let openedAt = 0;
let timer = null;

const page = `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Reaction test</title>
<style>
body{font:1.3rem system-ui;margin:0;text-align:center;background:#222;color:#fff;
user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
body.open{background:#c0392b}
h1{font-size:4rem;margin:.5em 0}
button{font:inherit;width:90vw;height:45vh;border-radius:2em;border:0;background:#ffc94d;
touch-action:none}
button.held{background:#8ad16b}
table{margin:1em auto;border-collapse:collapse}td,th{padding:.2em .7em}
</style>
<h1 id="eye">Dragon asleep</h1>
<button id="hold" hidden>Hold me. Let go when the eye opens.</button>
<p id="note"></p><table id="table"></table>
<script>
const isScreen = ['localhost', '127.0.0.1'].includes(location.hostname);
const id = sessionStorage.id ||= Math.random().toString(36).slice(2, 8);
const post = (what, data) => fetch('/' + what, { method: 'POST',
  body: JSON.stringify({ id, ...data }) });
const button = document.getElementById('hold');
button.hidden = isScreen;
if (!isScreen) {
  const down = (e) => { e.preventDefault(); button.setPointerCapture(e.pointerId);
    button.classList.add('held'); post('hold'); };
  const up = () => { if (!button.classList.contains('held')) return;
    button.classList.remove('held'); post('release'); };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  // The round trip to the computer and back, ten times.
  (async () => {
    const times = [];
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      await post('ping');
      times.push(performance.now() - start);
      await new Promise((done) => setTimeout(done, 300));
    }
    post('rtt', { times });
  })();
}
new EventSource('/events?screen=' + isScreen + '&id=' + id).onmessage = (event) => {
  const state = JSON.parse(event.data);
  document.body.className = state.open ? 'open' : '';
  document.getElementById('eye').textContent = state.open ? 'EYE OPEN!' : 'Dragon asleep';
  document.getElementById('note').textContent = state.note;
  document.getElementById('table').innerHTML = state.rows.length
    ? '<tr><th>Phone</th><th>Network (ms)</th><th>Let go after (ms)</th><th>Typical</th></tr>' +
      state.rows.map((r) => '<tr><td>' + r.name + '</td><td>' + r.rtt + '</td><td>' +
        r.last + '</td><td>' + r.median + '</td></tr>').join('')
    : '';
};
</script>`;

const median = (list) => {
  if (list.length === 0) return '-';
  const sorted = [...list].sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)]);
};

function state() {
  const rows = [...phones.values()].map((p) => ({
    name: p.name,
    rtt: p.rtt.length ? `${median(p.rtt)} (worst ${Math.round(Math.max(...p.rtt))})` : '...',
    last: p.times.at(-1) ?? '-',
    median: median(p.times),
  }));
  const note =
    look >= LOOKS
      ? summary()
      : phones.size === 0
        ? 'Open this page on the phones.'
        : `Look ${look} of ${LOOKS}. Hold the button and watch the big screen.`;
  return { open: openedAt > 0, note, rows };
}

function summary() {
  const all = [...phones.values()].flatMap((p) => p.times).sort((a, b) => a - b);
  if (all.length === 0) return 'Nobody let go in time. Restart to try again.';
  const most = all[Math.floor((all.length - 1) * 0.95)];
  return `Done. Typical ${median(all)} ms, 95 of 100 within ${most} ms, slowest ${all.at(-1)} ms.`;
}

function tell() {
  const data = `data: ${JSON.stringify(state())}\n\n`;
  for (const screen of screens) screen.write(data);
}

/** The eye opens at a moment nobody can guess, once somebody is holding. */
function wait() {
  if (timer || openedAt || look >= LOOKS) return;
  if (![...phones.values()].some((p) => p.holding)) return;
  timer = setTimeout(
    () => {
      timer = null;
      look += 1;
      openedAt = performance.now();
      for (const p of phones.values()) p.due = p.holding;
      tell();
      setTimeout(() => {
        openedAt = 0;
        tell();
        if (look >= LOOKS) print();
        wait();
      }, LIMIT);
    },
    3000 + Math.random() * 4000,
  );
}

function print() {
  console.log('');
  for (const row of state().rows) {
    console.log(`${row.name}: network ${row.rtt} ms, typical let-go ${row.median} ms`);
  }
  console.log(summary());
  console.log('Copy these lines into the chat.');
}

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://x');
  if (url.pathname === '/events') {
    response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    screens.add(response);
    request.on('close', () => screens.delete(response));
    tell();
    return;
  }
  if (request.method !== 'POST') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(page);
    return;
  }
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
    if (body.length > 2000) request.destroy();
  });
  request.on('end', () => {
    response.writeHead(204).end();
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return;
    }
    const id = String(data.id).slice(0, 12).replace(/\W/g, '');
    let phone = phones.get(id);
    if (!phone) {
      phone = { name: `Phone ${phones.size + 1}`, rtt: [], times: [], holding: false };
      phones.set(id, phone);
    }
    if (url.pathname === '/hold') phone.holding = true;
    else if (url.pathname === '/release') {
      phone.holding = false;
      if (phone.due && openedAt) phone.times.push(Math.round(performance.now() - openedAt));
      phone.due = false;
    } else if (url.pathname === '/rtt' && Array.isArray(data.times)) {
      phone.rtt = data.times.filter(Number.isFinite).slice(0, 10);
    } else return;
    wait();
    tell();
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Big screen, on this computer:  http://localhost:${PORT}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`Phones, in the same Wi-Fi:     http://${net.address}:${PORT}`);
      }
    }
  }
  console.log('Stop with Ctrl+C.');
});
