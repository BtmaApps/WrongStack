import { describe, expect, it } from 'vitest';
import { patchTool } from '../src/patch.js';

describe('patchTool C-escaped quoted diff targets (F3141)', () => {
  it('unescapes octal and C-style escapes in double-quoted diff headers', () => {
    const envDiff = '--- "a/\\056env"\n+++ "b/\\056env"\n@@ -1 +1 @@\n-SECRET=old\n+SECRET=new\n';
    expect(patchTool.writeTargets?.({ patch: envDiff })).toEqual(['.env']);

    const traversalDiff = '--- a/x.txt\n+++ "b/\\056\\056/outside.txt"\n@@ -1 +1 @@\n-a\n+b\n';
    expect(patchTool.writeTargets?.({ patch: traversalDiff })).toContain('../outside.txt');
  });
});
