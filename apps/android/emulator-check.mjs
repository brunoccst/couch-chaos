// Installs the test app on a running emulator, reads its report, and talks to
// its server from outside, the way a phone would.
/* global process, console, fetch, WebSocket, AbortSignal, setTimeout, clearTimeout */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const [apk, apiLevel] = process.argv.slice(2);
const APP = 'party.couchchaos.host.check';
const adb = (...args) => execFileSync('adb', args, { maxBuffer: 32 * 1024 * 1024 });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const readReport = () =>
  adb('logcat', '-d', '-v', 'raw', '-s', 'CouchChaosCheck:I').toString().trim();

/** Sends the messages one at a time and returns the replies. */
const exchange = (messages) =>
  new Promise((resolve, reject) => {
    const socket = new WebSocket('ws://127.0.0.1:8080/ws');
    const replies = [];
    const timer = setTimeout(() => reject(new Error('No WebSocket reply')), 20_000);
    socket.onopen = () => socket.send(messages[0]);
    socket.onerror = () => reject(new Error('WebSocket failed'));
    socket.onmessage = (event) => {
      replies.push(event.data);
      if (replies.length < messages.length) return socket.send(messages[replies.length]);
      clearTimeout(timer);
      socket.close();
      resolve(replies);
    };
  });

/** Puts text on the summary of the workflow run. */
const annotate = (kind, text) =>
  console.log(
    `::${kind} title=Android API ${apiLevel}::${text.replaceAll('%', '%25').replaceAll('\n', '%0A')}`,
  );

const problems = [];
const expect = (ok, what) => ok || problems.push(what);
let report = '';

try {
  mkdirSync('emulator-results', { recursive: true });
  adb('install', '-r', apk);
  adb('logcat', '-c');
  adb('shell', 'am', 'start', '-W', '-n', `${APP}/party.couchchaos.host.MainActivity`);
  for (let i = 0; i < 90 && !report.includes('END OF REPORT'); i += 1) {
    await sleep(1000);
    report = readReport();
  }
  expect(report.includes('END OF REPORT'), 'The app did not finish its report');

  const google = report.split('QUICKJS ENGINE')[0].split('GOOGLE JAVASCRIPT ENGINE')[1] ?? '';
  const quickJs = report.split('PHONE TEST')[0].split('QUICKJS ENGINE')[1] ?? '';
  expect(quickJs.includes('OK  500 lobby updates') && !quickJs.includes('FAIL'), 'QuickJS failed');
  // Older emulator images ship an old WebView, which a real tablet can update.
  const googleWorks = google.includes('OK  500 lobby updates') && !google.includes('FAIL');
  if (Number(apiLevel) >= 34) expect(googleWorks, "Google's engine failed");

  adb('forward', 'tcp:8080', 'tcp:8080');
  const page = await fetch('http://127.0.0.1:8080/', { signal: AbortSignal.timeout(20_000) });
  expect((await page.text()).includes('Connected to the tablet'), 'The test page did not load');
  const replies = await exchange(['first', 'second "quoted" \u00fc \u{1F389}']);
  if (googleWorks) {
    expect(replies[0] === 'Message 1 handled by JavaScript: first', `Reply 1: ${replies[0]}`);
    expect(
      replies[1] === 'Message 2 handled by JavaScript: second "quoted" \u00fc \u{1F389}',
      `Reply 2: ${replies[1]}`,
    );
  } else {
    expect(replies.length === 2, 'The server did not answer');
  }

  await sleep(2000);
  writeFileSync('emulator-results/screen.png', adb('exec-out', 'screencap', '-p'));
} catch (error) {
  problems.push(String(error));
} finally {
  writeFileSync('emulator-results/report.txt', report);
  writeFileSync('emulator-results/logcat.txt', adb('logcat', '-d'));
}

annotate('notice', report || 'No report');
if (problems.length > 0) {
  const crash = adb('logcat', '-d', '-s', 'AndroidRuntime:E').toString().slice(-3000);
  annotate('error', `${problems.join('\n')}\n${crash}`);
  process.exitCode = 1;
}
