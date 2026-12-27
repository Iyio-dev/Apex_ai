import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Writable } from 'node:stream';
import { test } from 'node:test';
import React from 'react';
import { renderToPipeableStream, renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

test('mixed prose and equations render accessibly with isolated fallbacks', async () => {
  const server = await createServer({ root, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { QuestionText } = await server.ssrLoadModule('/src/components/ui/QuestionText.jsx');
    const samples = [
      ['\\[h=\frac{v_0^2}{2g}=\frac{10^2}{2\\times9.8}\\approx5.1\\,\\mathrm{m}.\\]', 1, /<mfrac>/],
      ['\\(\frac{1}{2}\times \theta\\)', 1, /<mfrac>/],
      [String.raw`Using (v^2 = u^2 - 2 g h) and (v=0) gives \\(h = \frac{u^2}{2g}\). Plugging in (u=10\,\mathrm{m/s}\) and (g=9.8\,\mathrm{m/s^2}\)`, 5, /<mfrac>/],
      [String.raw`Normal text (a = apple) and \(f(x) = 1\)`, 1, /apple/],
      [String.raw`Gravity is \\(g\) (about \\(9.8\,\text{m/s}^2\)). Then \(-g\).`, 3, /<mtext>m\/s/],
      [String.raw`\\[\\frac{10^2}{2\\times9.8}\\] and \(x\\)`, 2, /<mfrac>/],
      [String.raw`\[\begin{aligned}x&=2\\[2pt]y&=3\end{aligned}\]`, 1, /<mtable/],
      [String.raw`Solve \(\frac{\sqrt{1+x^2}}{3}\) and $2 + 3$.`, 2],
      [String.raw`\[\begin{aligned}x&=2\\y&=3\end{aligned}\]`, 1, /katex-display/],
      [String.raw`Use \frac{1}{\sqrt{1+x^2}} and 10^-12 or a_{12}.`, 3, /<msup><mn>10<\/mn><mrow><mo>−<\/mo><mn>12<\/mn>/],
      [String.raw`Broken \(\badcommand{1}\) next \(x^2\)`, 1, /\\badcommand/],
      [String.raw`Unclosed \( before \(x^2\)`, 1],
      ['Paid $5 and $10. Use ordinary prose.', 0],
      ['Try `$x^2$`\nthen check.', 1],
      ['<img src=x onerror=alert(1)>', 0, /&lt;img/],
    ];

    for (const [sample, count, pattern] of samples) {
      let html = '';
      await new Promise((resolve, reject) => {
        const output = new Writable({
          write(chunk, encoding, done) {
            html += chunk.toString();
            done();
          },
        });
        output.once('finish', resolve);
        const stream = renderToPipeableStream(React.createElement(QuestionText, null, sample), {
          onAllReady() { stream.pipe(output); },
          onError: reject,
        });
      });

      assert.equal((html.match(/class="katex"/g) || []).length, count, sample);
      assert.equal((html.match(/<math\b/g) || []).length, count, sample);
      if (pattern) assert.match(html, pattern);
    }
  } finally {
    await server.close();
  }
});

test('dashboard and Progress card variants omit logged time', async () => {
  const server = await createServer({ root, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { ProgressCards } = await server.ssrLoadModule('/src/features/progress/ProgressCards.jsx');
    const stats = {
      activities: { completed: 1, total: 2 },
      syllabus: {},
      recentScores: [],
      studyMinutes: 100,
    };
    for (const compact of [true, false]) {
      const html = renderToStaticMarkup(React.createElement(ProgressCards, {
        stats, evidence: { legacy: true }, compact,
      }));
      assert.match(html, /Sessions completed/);
      assert.doesNotMatch(html, /Study time logged|100 min/);
    }
  } finally {
    await server.close();
  }
});

test('only OAU JUPEB displays lecturer coverage on Progress', async () => {
  const server = await createServer({ root, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { ProgressCards } = await server.ssrLoadModule('/src/features/progress/ProgressCards.jsx');
    for (const programme of ['general_jupeb','jamb_waec','oau_jupeb']) {
      const html = renderToStaticMarkup(React.createElement(ProgressCards, {
        stats: { programme, activities: {}, syllabus: { total: 4, covered: 2 } },
        evidence: { legacy: true },
      }));
      assert.equal(html.includes('Lecturer coverage'), programme === 'oau_jupeb');
    }
  } finally {
    await server.close();
  }
});
