/** Replaces the installed desktop app with a downloaded one. */
import { spawn } from 'node:child_process';
import { chmodSync, copyFileSync, renameSync } from 'node:fs';
import type { AppPlatform } from '@couch-chaos/packs';

/**
 * Which file this copy of the app can install by itself. The Windows portable version, the
 * Linux tar.gz and macOS cannot, so their hosts are only told that there is something newer.
 */
export function selfUpdatePlatform(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
): AppPlatform | null {
  if (platform === 'win32') return env.PORTABLE_EXECUTABLE_FILE ? null : 'windows';
  if (platform === 'linux') return env.APPIMAGE ? 'linux' : null;
  return null;
}

/** The build number in a version such as 0.1.42. */
export const buildNumber = (version: string): number => Number(version.split('.')[2]) || 0;

/** Puts a new AppImage in the place of the running one, which Linux allows. */
export function replaceAppImage(downloaded: string, running: string): void {
  const beside = `${running}.new`;
  copyFileSync(downloaded, beside);
  chmodSync(beside, 0o755);
  renameSync(beside, running);
}

/** Runs the Windows installer without questions. It starts the app again when done. */
export function runInstaller(file: string): void {
  spawn(file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
}
