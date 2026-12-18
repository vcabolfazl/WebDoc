#!/usr/bin/env node
// Capture full-page screenshots at the supported viewports (desktop 1440, tablet 768, mobile 390).
// Usage: node qa/scripts/screenshot.mjs [--target prototype/index.html | --url https://...]
//          [--name prototype] [--out qa/reports/screenshots] [--widths 1440,768,390]
import path from 'node:path';
import fs from 'node:fs';
import {
  ROOT, parseArgs, nowIso, rel, writeJson, openTarget, launchBrowser, newPage,
  settlePage, selectViewports,
} from './_shared.mjs';

const args = parseArgs();
const targetArg = args.url || args.target;
const name = String(args.name || 'prototype').replace(/[^\w.-]+/g, '-');
const outDirRel = args.out || 'qa/reports/screenshots';
const outDirAbs = path.resolve(ROOT, outDirRel);
const manifestRel = args.report || 'qa/reports/screenshot-report.json';

const target = await openTarget(targetArg);
const viewports = selectViewports(args.widths || 'desktop,tablet,mobile');
const { browser, version } = await launchBrowser();
const shots = [];

try {
  fs.mkdirSync(outDirAbs, { recursive: true });
  for (const vp of viewports) {
    const { context, page } = await newPage(browser, vp);
    // Reduced motion makes captures deterministic (no entrance animation mid-flight).
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(target.url, { waitUntil: 'load' });
    await settlePage(page);
    const metrics = await page.evaluate(() => {
      const de = document.documentElement;
      return {
        scrollHeight: de.scrollHeight,
        clientWidth: de.clientWidth,
        scrollWidth: de.scrollWidth,
        overflowPx: Math.max(0, de.scrollWidth - de.clientWidth),
      };
    });
    const file = `${name}-${vp.width}.png`;
    const absFile = path.join(outDirAbs, file);
    await page.screenshot({ path: absFile, fullPage: args.viewportOnly ? false : true, animations: 'disabled' });
    const sizeKb = Math.round(fs.statSync(absFile).size / 1024);
    shots.push({
      viewport: vp.name,
      width: vp.width,
      height: vp.height,
      file: rel(absFile),
      pageHeight: metrics.scrollHeight,
      horizontalOverflow: metrics.overflowPx > 1,
      overflowPx: metrics.overflowPx,
      bytes: fs.statSync(absFile).size,
    });
    console.log(`[shot] ${vp.name} ${vp.width}x${vp.height} -> ${rel(absFile)} (${sizeKb} KB, page ${metrics.scrollHeight}px)`);
    await context.close();
  }
} finally {
  await browser.close();
  await target.close();
}

const report = {
  tool: 'screenshot',
  generatedAt: nowIso(),
  target: target.target,
  engine: `Chrome ${version}`,
  fullPage: !args.viewportOnly,
  reducedMotion: 'reduce',
  shots,
  summary: {
    total: shots.length,
    overflowing: shots.filter((s) => s.horizontalOverflow).map((s) => s.width),
  },
};
writeJson(manifestRel, report);
console.log(`[shot] manifest -> ${manifestRel}`);
process.exitCode = report.summary.overflowing.length ? 1 : 0;
