import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// #415: Browsers omit crypto.randomUUID on plain HTTP, including LAN and
// Tailscale addresses. Both web clients bundle shared project and protocol code.
const PACKAGES = join(__dirname, '..', '..', '..');
const SAFE_ID = join(PACKAGES, 'project-surfaces', 'src', 'lib', 'utils.ts');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
  });
}

describe('secure-context-only crypto.randomUUID', () => {
  it.each(['webui', 'webui-protocol', 'project-surfaces', 'vibeui'])(
    '%s uses only the shared safeId implementation',
    (pkg) => {
      const offenders = sourceFiles(join(PACKAGES, pkg, 'src'))
        .filter((path) => path !== SAFE_ID && /\brandomUUID\b/.test(readFileSync(path, 'utf8')))
        .map((path) => relative(PACKAGES, path).replaceAll('\\', '/'));
      expect(offenders).toEqual([]);
    },
  );
});
