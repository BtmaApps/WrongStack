// Run with bun tests/loom-flow-browser.mjs. DOM emulators don't resolve SVG paint or CSS variables.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const server = await createServer({
  root,
  cacheDir: 'node_modules/.vite/loom-flow-test',
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: {
    entries: [
      'src/surface-i18n.ts',
      '../../packages/project-surfaces/src/loom/Loom{Graph,EditorCanvas}.tsx',
    ],
    include: ['react-dom/client'],
  },
  plugins: [
    {
      name: 'loom-flow-fixture',
      resolveId(id) {
        if (id === 'virtual:loom-flow') return '\0loom-flow.js';
      },
      load(id) {
        if (id !== '\0loom-flow.js') return;
        return `
          import '/src/square-corners.css';
          import '/src/styles.css';
          import '/src/appearance.css';
          import '/src/controls.css';
          import '/src/surfaces.css';
          import '/src/surface-i18n.ts';
          import {createElement as h, useState} from 'react';
          import {createRoot} from 'react-dom/client';
          import {LoomGraph} from '@wrongstack/project-surfaces/loom/LoomGraph';
          import {LoomEditorCanvas} from '@wrongstack/project-surfaces/loom/LoomEditorCanvas';
          const graph = {
            entry: 'prepare',
            nodes: [
              {id: 'prepare', type: 'agent', description: 'Prepare release notes'},
              {id: 'review', type: 'approval', description: 'Review release notes'},
            ],
            edges: [
              {from: 'prepare', to: 'review', when: 'ready'},
              {from: 'review', to: 'prepare', when: 'revise', loopMax: 2},
              {from: 'review', to: 'end.success'},
              {from: 'review', to: 'end.failure'},
            ],
          };
          const view = {
            nodes: {prepare: {state: 'ok'}, review: {state: 'waiting'}},
            edgesTaken: {'prepare->review': 1},
          };
          const model = {
            entry: graph.entry,
            nodes: Object.fromEntries(graph.nodes.map(n => [n.id, {type: n.type, title: n.description}])),
            edges: graph.edges.map((e, index) => ({...e, index, loop: e.loopMax && {max:e.loopMax}})),
          };
          function Fixture() {
            const [selected, onSelect] = useState(null);
            return location.search === '?edit'
              ? h(LoomEditorCanvas, {model, selection: selected, onSelect, problems: new Map([['review', 'error']]), readOnly: false})
              : h(LoomGraph, {graph, view, selected, onSelect});
          }
          createRoot(document.querySelector('main')).render(h(Fixture));`;
      },
      configureServer(vite) {
        vite.middlewares.use('/__loom', async (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(
            await vite.transformIndexHtml(
              '/__loom',
              `<!doctype html>
            <main class="ws-surfaces project-loom" style="height:100vh"></main>
            <script type="module" src="/@id/virtual:loom-flow"></script>`,
            ),
          );
        });
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const [width, height] of [
    [1440, 900],
    [390, 800],
    [1280, 480],
  ]) {
    await page.setViewportSize({ width, height });
    for (const edit of [false, true]) {
      await page.goto(`${server.resolvedUrls.local[0]}__loom${edit ? '?edit' : ''}`, {
        waitUntil: 'domcontentloaded',
        timeout: 60_000,
      });
      const step = page.getByRole('group', { name: /Prepare release notes/ });
      const review = page.getByRole('group', { name: /Review release notes/ });
      const edges = page.locator('.react-flow__edge-path');
      assert.deepEqual(errors, []);
      await expect(step).toBeVisible();
      await expect(edges).toHaveCount(4);
      for (const mode of ['light', 'dark']) {
        await page.evaluate((mode) => {
          document.documentElement.dataset.mode = mode;
        }, mode);
        await expect(step).toBeInViewport({ ratio: 0.99 });
        await expect(step).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(step).toHaveCSS('border-style', 'solid');
        await expect(review).not.toHaveCSS(
          'border-color',
          await step.evaluate((el) => getComputedStyle(el).borderColor),
        );
        const strokes = await edges.evaluateAll((paths) =>
          paths.map((path) => getComputedStyle(path).stroke),
        );
        assert(!strokes.includes('none'), 'every route should have a visible stroke');
        assert.equal(
          new Set(strokes).size,
          edit ? 1 : 2,
          'only taken routes should be highlighted',
        );
        await expect(page.getByText('ready', { exact: true })).toHaveCSS(
          'fill',
          await step.evaluate((el) => getComputedStyle(el).color),
        );
        const picker = page.getByRole('combobox');
        // The editor also tabs through Auto arrange and its selectable routes.
        await picker.focus();
        for (let tab = 0; tab < 8; tab++) {
          await page.keyboard.press('Tab');
          if (await step.evaluate((el) => el === document.activeElement)) break;
        }
        await expect(step).toBeFocused();
        await expect(step).toHaveCSS('outline-style', 'solid');
        await picker.selectOption('review');
        await expect(picker).toHaveValue('review');
        await expect(review).toHaveCSS('outline-style', 'solid');
        await expect(review).toBeInViewport({ ratio: 0.99 });
        await picker.selectOption('');
        await expect(review).not.toHaveCSS('outline-style', 'solid');
      }
      console.log(`${edit ? 'Editor' : 'Run'} ${width}x${height}: light and dark passed`);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
