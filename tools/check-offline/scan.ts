import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

/**
 * Identifiers that look like URLs but are never fetched. Entries must match exactly.
 * Add one only after checking that the app does not load it.
 */
export const ALLOWED_URLS: ReadonlySet<string> = new Set([
  'http://www.w3.org/1998/Math/MathML',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/XML/1998/namespace',
]);

const TEXT_EXTENSIONS = new Set([
  '.cjs',
  '.css',
  '.htm',
  '.html',
  '.js',
  '.json',
  '.kt',
  '.mjs',
  '.svg',
  '.txt',
  '.webmanifest',
  '.xml',
]);

/** An absolute URL with a literal host. A host built at run time does not match. */
const ABSOLUTE_URL = /\b(?:https?|wss?|ftp):(?:\/\/|\\\/\\\/)[a-z0-9[][^\s"'`<>()\\{}]*/gi;

/** A "//host.tld" reference in an attribute, url(), @import or string. */
const PROTOCOL_RELATIVE_URL =
  /(?:["'`]|=|url\(\s*|@import\s+)(\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s"'`<>()\\{}]*)/gi;

/**
 * The one address outside the local network that the apps may ask: this project's releases,
 * for updates. It is allowed only in the files that hold the downloader.
 */
export const UPDATES_URL = 'https://github.com/brunoccst/couch-chaos/releases/download/updates/';
const DOWNLOADERS = /(?:^|[\\/])(?:main\.cjs|Updates\.kt)$/;

/** The app's own device. The path, port or query may follow. */
const LOOPBACK = /^(?:https?|wss?):\/\/(?:localhost|127\.0\.0\.1)(?:[:/?#]|$)/i;

export interface Finding {
  file: string;
  line: number;
  url: string;
}

export interface ScanResult {
  filesScanned: number;
  findings: Finding[];
}

export function findExternalUrls(text: string): { line: number; url: string }[] {
  return text.split('\n').flatMap((content, index) => {
    const absolute = [...content.matchAll(ABSOLUTE_URL)].map((match) => match[0]);
    const relative = [...content.matchAll(PROTOCOL_RELATIVE_URL)].map((match) => match[1]!);
    return [...absolute, ...relative]
      .filter((url) => !ALLOWED_URLS.has(url) && !LOOPBACK.test(url))
      .map((url) => ({ line: index + 1, url }));
  });
}

export function scanDirectory(directory: string): ScanResult {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && TEXT_EXTENSIONS.has(extname(entry.name).toLowerCase()))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();

  return {
    filesScanned: files.length,
    findings: files.flatMap((file) =>
      findExternalUrls(readFileSync(file, 'utf8'))
        .filter(({ url }) => !(url === UPDATES_URL && DOWNLOADERS.test(file)))
        .map((found) => ({ file, ...found })),
    ),
  };
}
