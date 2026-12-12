import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SecurityScanner } from '../src/scanner.js';
import { SkillGenerator } from '../src/skill-generator.js';

describe('security-scanner npmrc-credentials rule (F3135)', () => {
  it('detects canonical protocol-relative and path-scoped .npmrc tokens while ignoring env interpolation', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'secscan-f3135-'));
    try {
      const techStack = {
        stack: 'nodejs' as const,
        packageManager: 'npm' as const,
        manifestFile: 'package.json',
        dependencies: [],
        projectPath: dir,
      };
      const skill = new SkillGenerator().generate(techStack);
      const scanner = new SecurityScanner();

      writeFileSync(
        join(dir, '.npmrc'),
        '//registry.npmjs.org/:_authToken=npm_1234567890abcdef1234567890abcdef\n',
      );
      const r1 = await scanner.scan(dir, skill, techStack);
      expect(r1.findings.some((f) => f.patternId === 'npmrc-credentials')).toBe(true);

      writeFileSync(
        join(dir, '.npmrc'),
        '//pkgs.dev.azure.com/org/_packaging/feed/npm/registry/:_authToken=pat_secret12345\n',
      );
      const r2 = await scanner.scan(dir, skill, techStack);
      expect(r2.findings.some((f) => f.patternId === 'npmrc-credentials')).toBe(true);

      writeFileSync(join(dir, '.npmrc'), '//registry.npmjs.org/:_authToken=${NPM_TOKEN}\n');
      const r3 = await scanner.scan(dir, skill, techStack);
      expect(r3.findings.some((f) => f.patternId === 'npmrc-credentials')).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
