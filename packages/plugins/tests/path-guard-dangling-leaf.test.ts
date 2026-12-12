import * as fs from 'node:fs';
import * as os from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isSymlinkEscape } from '../src/path-guard/index.js';

describe('path-guard dangling leaf symlink escape (F3122)', () => {
  it('detects a dangling symlink leaf pointing outside the project root', () => {
    const tmp = fs.mkdtempSync(join(os.tmpdir(), 'pg-f3122-'));
    const repo = join(tmp, 'repo');
    const outsideNonExistent = join(tmp, 'outside-target');
    const insideNonExistent = join(repo, 'inside-target');
    fs.mkdirSync(repo, { recursive: true });
    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    fs.symlinkSync(outsideNonExistent, join(repo, 'dangling-out'), linkType);
    fs.symlinkSync(insideNonExistent, join(repo, 'dangling-in'), linkType);

    try {
      expect(isSymlinkEscape(join(repo, 'dangling-out'), repo)).toBe(true);
      expect(isSymlinkEscape(join(repo, 'dangling-out', 'child.ts'), repo)).toBe(true);
      expect(isSymlinkEscape(join(repo, 'dangling-in'), repo)).toBe(false);
      expect(isSymlinkEscape(join(repo, 'plain-new.ts'), repo)).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
