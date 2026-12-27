import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildNumber, replaceAppImage, selfUpdatePlatform } from './self-update.ts';

describe('self-update', () => {
  it('knows which copies can replace themselves', () => {
    expect(selfUpdatePlatform('win32', {})).toBe('windows');
    expect(selfUpdatePlatform('win32', { PORTABLE_EXECUTABLE_FILE: 'x.exe' })).toBeNull();
    expect(selfUpdatePlatform('linux', { APPIMAGE: '/a.AppImage' })).toBe('linux');
    expect(selfUpdatePlatform('linux', {})).toBeNull();
    expect(selfUpdatePlatform('darwin', {})).toBeNull();
    expect(buildNumber('0.1.42')).toBe(42);
    expect(buildNumber('0.1.0')).toBe(0);
  });

  it('puts the new AppImage in the place of the old one', () => {
    const folder = mkdtempSync(join(tmpdir(), 'appimage-'));
    const [running, downloaded] = [join(folder, 'game.AppImage'), join(folder, 'new')];
    writeFileSync(running, 'old');
    writeFileSync(downloaded, 'new');
    replaceAppImage(downloaded, running);
    expect(readFileSync(running, 'utf8')).toBe('new');
    if (process.platform !== 'win32') expect(statSync(running).mode & 0o111).not.toBe(0);
  });
});
