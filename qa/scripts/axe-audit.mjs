#!/usr/bin/env node
// Automated accessibility audit (axe-core, WCAG 2.2 A/AA + best-practice) in real Chrome.
// Usage: node qa/scripts/axe-audit.mjs [--target prototype/index.html | --url https://...]
//          [--out qa/reports/axe-report.json] [--widths desktop,tablet,mobile]
import { createRequire } from 'node:module';
import {
  parseArgs, nowIso, writeJson, openTarget, launchBrowser, newPage, settlePage, selectViewports,
} from './_shared.mjs';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const args = parseArgs();
const out = args.out || 'qa/reports/axe-report.json';
const target = await openTarget(args.url || args.target);
const viewports = selectViewports(args.widths || 'desktop,tablet,mobile');
const { browser, version } = await launchBrowser();
const perViewport = [];
const unique = new Map();

try {
  for (const vp of viewports) {
    const { context, page } = await newPage(browser, vp);
    await page.goto(target.url, { waitUntil: 'load' });
    await settlePage(page);
    // Scroll through the page so scroll-revealed / lazy content is rendered before auditing.
    await page.evaluate(async () => {
      const step = Math.max(240, Math.floor(window.innerHeight * 0.7));
      for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(700);
    await page.addScriptTag({ path: axePath });
    const results = await page.evaluate(async () => {
      return await window.axe.run(document, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'],
        },
        resultTypes: ['violations', 'incomplete'],
      });
    });
    const violations = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact || 'minor',
      help: v.help,
      helpUrl: v.helpUrl,
      tags: v.tags.filter((t) => t.startsWith('wcag') || t === 'best-practice'),
      nodes: v.nodes.map((n) => ({
        target: n.target,
        html: n.html.length > 220 ? n.html.slice(0, 220) + '…' : n.html,
        failureSummary: n.failureSummary,
      })),
    }));
    const incompleteDetails = results.incomplete.map((v) => ({
      id: v.id,
      help: v.help,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 5).map((n) => n.target),
    }));
    perViewport.push({
      viewport: vp.name,
      width: vp.width,
      violations: violations.length,
      byImpact: countImpact(violations),
      incomplete: results.incomplete.length,
      incompleteDetails,
      passes: results.passes.length,
      details: violations,
    });
    for (const v of violations) {
      const key = v.id + '|' + v.nodes.map((n) => n.target.join(' ')).sort().join(';');
      if (!unique.has(key)) unique.set(key, { ...v, viewports: [vp.name] });
      else unique.get(key).viewports.push(vp.name);
    }
    console.log(
      `[axe] ${vp.name} ${vp.width}px: ${violations.length} violation(s), ${results.incomplete.length} incomplete, ${results.passes.length} passed`,
    );
    await context.close();
  }
} finally {
  await browser.close();
  await target.close();
}

function countImpact(violations) {
  const out = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const v of violations) out[v.impact] = (out[v.impact] || 0) + 1;
  return out;
}

const all = [...unique.values()].sort((a, b) => impactRank(b.impact) - impactRank(a.impact));
const totals = { critical: 0, serious: 0, moderate: 0, minor: 0 };
let nodeCount = 0;
for (const v of all) {
  totals[v.impact] = (totals[v.impact] || 0) + 1;
  nodeCount += v.nodes.length;
}
const blockers = totals.critical + totals.serious;

const report = {
  tool: 'axe-audit',
  generatedAt: nowIso(),
  target: target.target,
  engine: `Chrome ${version}`,
  axeVersion: require('axe-core/package.json').version,
  standards: ['WCAG 2.0 A/AA', 'WCAG 2.1 A/AA', 'WCAG 2.2 A/AA', 'axe best-practice'],
  viewports: perViewport,
  violations: all,
  summary: {
    ruleViolations: all.length,
    affectedNodes: nodeCount,
    byImpact: totals,
    seriousOrCritical: blockers,
    blocking: blockers > 0,
    incompleteRules: Math.max(...perViewport.map((v) => v.incomplete), 0),
  },
};
writeJson(out, report);
console.log(
  `[axe] total: ${all.length} rule violation(s) across ${nodeCount} node(s) — critical ${totals.critical}, serious ${totals.serious}, moderate ${totals.moderate}, minor ${totals.minor}`,
);
for (const v of all) console.log(`  - [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s); ${v.viewports.join(', ')})`);
console.log(`[axe] report -> ${out}`);
process.exitCode = blockers > 0 ? 1 : 0;

function impactRank(i) {
  return { critical: 4, serious: 3, moderate: 2, minor: 1 }[i] || 0;
}
