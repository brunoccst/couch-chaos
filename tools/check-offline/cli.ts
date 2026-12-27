import { existsSync } from 'node:fs';
import { scanDirectory } from './scan.ts';

/** Usage: node tools/check-offline/cli.ts <build directory>... */
const directories = process.argv.slice(2);
if (directories.length === 0) {
  console.error('Name at least one build directory to check.');
  process.exit(2);
}

let failed = false;
for (const directory of directories) {
  if (!existsSync(directory)) {
    console.error(`${directory}: not found. Build the app first.`);
    failed = true;
    continue;
  }
  const { filesScanned, findings } = scanDirectory(directory);
  if (filesScanned === 0) {
    console.error(`${directory}: no files to check. Build the app first.`);
    failed = true;
  }
  for (const { file, line, url } of findings) {
    console.error(`${file}:${line}: external URL ${url}`);
    failed = true;
  }
  if (filesScanned > 0 && findings.length === 0) {
    console.log(`${directory}: ${filesScanned} files, no external URLs.`);
  }
}

process.exit(failed ? 1 : 0);
