import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findExternalUrls, scanDirectory, UPDATES_URL } from './scan.ts';

const urls = (text: string) => findExternalUrls(text).map((found) => found.url);

describe('findExternalUrls', () => {
  it.each([
    ['<script src="https://cdn.example.com/a.js"></script>', 'https://cdn.example.com/a.js'],
    ['@import url(http://fonts.example.com/font.css);', 'http://fonts.example.com/font.css'],
    ['body { background: url(//img.example.com/a.png) }', '//img.example.com/a.png'],
    ['<img src=//img.example.com/a.png>', '//img.example.com/a.png'],
    ['fetch("https://api.example.com/v1")', 'https://api.example.com/v1'],
    ['new WebSocket(`wss://sync.example.com`)', 'wss://sync.example.com'],
    ['{"url":"https:\\/\\/api.example.com"}', 'https:\\/\\/api.example.com'],
  ])('reports %s', (text, url) => {
    expect(urls(text)).toEqual([url]);
  });

  it.each([
    'createElementNS("http://www.w3.org/2000/svg", "path")',
    'const address = `http://${host}:${port}`;',
    'const address = "http://" + host;',
    '<script src="/assets/app.js"></script>',
    '// a comment about code',
    'window.loadURL(`http://localhost:${port}/screen.html`)',
  ])('accepts %s', (text) => {
    expect(urls(text)).toEqual([]);
  });

  it('does not treat a domain that starts with localhost as this device', () => {
    expect(urls('"http://localhost.example.com/"')).toEqual(['http://localhost.example.com/']);
  });

  it('does not allow a URL that only starts like an allowed one', () => {
    expect(urls('"http://www.w3.org/2000/svg.js"')).toEqual(['http://www.w3.org/2000/svg.js']);
  });
});

describe('check-offline command', () => {
  const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));
  const run = (directory: string) => spawnSync(process.execPath, [cli, directory]);
  let build: string;

  beforeEach(() => {
    build = mkdtempSync(join(tmpdir(), 'check-offline-'));
    mkdirSync(join(build, 'assets'));
    writeFileSync(join(build, 'index.html'), '<script src="/assets/app.js"></script>');
  });

  afterEach(() => rmSync(build, { recursive: true, force: true }));

  it('passes a self-contained build', () => {
    expect(run(build).status).toBe(0);
  });

  it('fails when an external URL is planted', () => {
    writeFileSync(join(build, 'assets', 'app.js'), 'import("https://cdn.example.com/x.js")');
    const result = run(build);
    expect(result.status).toBe(1);
    expect(result.stderr.toString()).toContain('https://cdn.example.com/x.js');
  });

  it('fails when there is nothing to check', () => {
    expect(run(join(build, 'assets')).status).toBe(1);
    expect(run(join(build, 'missing')).status).toBe(1);
  });
});

describe('the address of the updates', () => {
  it('is allowed in the downloader only', () => {
    const folder = mkdtempSync(join(tmpdir(), 'couch-chaos-scan-'));
    writeFileSync(join(folder, 'main.cjs'), `"${UPDATES_URL}"`);
    writeFileSync(join(folder, 'screen.js'), `"${UPDATES_URL}"`);
    const { findings } = scanDirectory(folder);
    expect(findings.map(({ file }) => file)).toEqual([join(folder, 'screen.js')]);
    rmSync(folder, { recursive: true, force: true });
  });
});
