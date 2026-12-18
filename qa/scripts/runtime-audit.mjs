#!/usr/bin/env node
// Real-browser runtime audit: console/page errors, failed requests, layout overflow at
// desktop/tablet/mobile, broken assets/anchors, touch-target sizes, fonts and lab performance
// (LCP / CLS). Optional --extra <module.mjs> runs project-specific interaction scenarios.
// Usage: node qa/scripts/runtime-audit.mjs [--target prototype/index.html | --url https://...]
//          [--out qa/reports/runtime-audit.json] [--widths desktop,tablet,mobile] [--extra qa/scenarios/x.mjs]
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  ROOT, parseArgs, nowIso, rel, writeJson, openTarget, launchBrowser, newPage, settlePage, selectViewports,
} from './_shared.mjs';

const args = parseArgs();
const out = args.out || 'qa/reports/runtime-audit.json';
const target = await openTarget(args.url || args.target);
const viewports = selectViewports(args.widths || 'desktop,tablet,mobile');
const { browser, version } = await launchBrowser();

let extra = null;
if (args.extra) {
  const extraAbs = path.resolve(ROOT, args.extra);
  if (!fs.existsSync(extraAbs)) throw new Error(`Scenario module not found: ${extraAbs}`);
  extra = await import(pathToFileURL(extraAbs).href);
}

const INIT_PERF = () => {
  window.__auditPerf = { lcp: 0, lcpElement: '', cls: 0, shifts: 0, longTasks: 0, shiftLog: [] };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__auditPerf.lcp = e.startTime;
        const el = e.element;
        window.__auditPerf.lcpElement = el
          ? el.tagName.toLowerCase() +
            (el.id ? '#' + el.id : '') +
            (typeof el.className === 'string' && el.className.trim()
              ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
              : '')
          : '';
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.hadRecentInput) {
          window.__auditPerf.cls += e.value;
          window.__auditPerf.shifts++;
          if (window.__auditPerf.shiftLog.length < 8) {
            window.__auditPerf.shiftLog.push({
              value: Math.round(e.value * 10000) / 10000,
              t: Math.round(e.startTime),
              sources: (e.sources || []).map((s) => {
                const n = s.node;
                if (!n) return '(unknown)';
                if (!n.tagName) return String(n.nodeName || n);
                return (
                  n.tagName.toLowerCase() +
                  (n.id ? '#' + n.id : '') +
                  (typeof n.className === 'string' && n.className.trim()
                    ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.')
                    : '')
                );
              }),
            });
          }
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      window.__auditPerf.longTasks += list.getEntries().length;
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
};

const viewportReports = [];
try {
  for (const vp of viewports) {
    const { context, page } = await newPage(browser, vp);
    await context.addInitScript(INIT_PERF);
    const errors = { console: [], page: [], requests: [] };
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.console.push(msg.text().slice(0, 300));
    });
    page.on('pageerror', (err) => errors.page.push(String(err.message).slice(0, 300)));
    page.on('requestfailed', (req) => {
      errors.requests.push(`${req.method()} ${req.url()} — ${req.failure()?.errorText || 'failed'}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) errors.requests.push(`${res.status()} ${res.request().method()} ${res.url()}`);
    });

    await page.goto(target.url, { waitUntil: 'load' });
    await settlePage(page);
    // Give the LCP observer a bounded chance to receive the final buffered entry.
    await page
      .waitForFunction(() => window.__auditPerf && window.__auditPerf.lcp > 0, { timeout: 2000 })
      .catch(() => {});

    const dom = await page.evaluate(() => {
      const de = document.documentElement;
      const vw = de.clientWidth;
      const offenders = [];
      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        const over = Math.max(r.right - vw, -r.left);
        if (over > 1.5) {
          let clipped = false;
          let p = el.parentElement;
          while (p && p !== de) {
            const ps = getComputedStyle(p);
            if (/(hidden|auto|scroll|clip)/.test(ps.overflowX)) {
              clipped = true;
              break;
            }
            p = p.parentElement;
          }
          if (!clipped) {
            offenders.push({
              selector:
                el.tagName.toLowerCase() +
                (el.id ? '#' + el.id : '') +
                (typeof el.className === 'string' && el.className.trim()
                  ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                  : ''),
              overflowPx: Math.round(over * 10) / 10,
              right: Math.round(r.right),
              left: Math.round(r.left),
            });
          }
        }
      }
      offenders.sort((a, b) => b.overflowPx - a.overflowPx);

      const brokenImages = [...document.images]
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.currentSrc || img.src);

      const brokenAnchors = [...document.querySelectorAll('a[href^="#"]')]
        .map((a) => a.getAttribute('href'))
        .filter((h) => h && h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1))));

      const idCounts = new Map();
      for (const el of document.querySelectorAll('[id]')) idCounts.set(el.id, (idCounts.get(el.id) || 0) + 1);
      const duplicateIds = [...idCounts.entries()].filter(([, n]) => n > 1).map(([id]) => id);

      let checkedTargets = 0;
      const smallTargets = [];
      const interactive = document.querySelectorAll(
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])',
      );
      for (const el of interactive) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || el.disabled) continue;
        if (cs.display === 'inline') continue; // inline links inside running text are exempt (WCAG 2.5.8)
        checkedTargets++;
        if (r.width + 0.2 < 24 || r.height + 0.2 < 24) {
          smallTargets.push({
            selector:
              el.tagName.toLowerCase() +
              (el.id ? '#' + el.id : '') +
              (typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                : ''),
            width: Math.round(r.width * 10) / 10,
            height: Math.round(r.height * 10) / 10,
            label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
          });
        }
      }

      const fonts = {
        status: document.fonts ? document.fonts.status : 'unsupported',
        count: document.fonts ? document.fonts.size : 0,
        failed: document.fonts
          ? [...document.fonts].filter((f) => f.status === 'error').map((f) => `${f.family} ${f.weight}`)
          : [],
      };

      const nav = performance.getEntriesByType('navigation')[0];
      const resources = performance.getEntriesByType('resource');
      const tf = resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);
      const perf = window.__auditPerf || { lcp: 0, lcpElement: '', cls: 0, shifts: 0, longTasks: 0 };

      return {
        overflowPx: Math.max(0, de.scrollWidth - de.clientWidth),
        offenders: offenders.slice(0, 6),
        brokenImages,
        brokenAnchors: [...new Set(brokenAnchors)],
        duplicateIds,
        smallTargets: smallTargets.slice(0, 12),
        smallTargetCount: smallTargets.length,
        checkedTargetCount: checkedTargets,
        fonts,
        metrics: {
          lcpMs: Math.round(perf.lcp),
          lcpElement: perf.lcpElement,
          cls: Math.round(perf.cls * 10000) / 10000,
          layoutShifts: perf.shifts,
          longTasks: perf.longTasks,
          shiftLog: perf.shiftLog || [],
          domNodes: document.getElementsByTagName('*').length,
          resourceCount: resources.length,
          transferKb: Math.round(tf / 102.4) / 10,
          navDclMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
          navLoadMs: nav ? Math.round(nav.loadEventEnd) : null,
          pageHeight: de.scrollHeight,
        },
      };
    });

    const checks = [];
    const check = (id, code, pass, detail, severity = 'error') => checks.push({ id, code, severity, pass: !!pass, detail });

    check('console-errors', 'RT-console-error', errors.console.length === 0, `${errors.console.length} console error(s)${errors.console.length ? ': ' + errors.console.slice(0, 3).join(' | ') : ''}`);
    check('page-errors', 'RT-page-error', errors.page.length === 0, `${errors.page.length} uncaught page error(s)${errors.page.length ? ': ' + errors.page.slice(0, 3).join(' | ') : ''}`);
    check('request-failures', 'RT-request-failed', errors.requests.length === 0, `${errors.requests.length} failed/4xx+ request(s)${errors.requests.length ? ': ' + errors.requests.slice(0, 3).join(' | ') : ''}`);
    check('horizontal-overflow', 'RT-overflow-horizontal', dom.overflowPx <= 1, `overflow ${dom.overflowPx}px${dom.offenders.length ? ' — ' + dom.offenders.map((o) => `${o.selector} (+${o.overflowPx}px)`).join(', ') : ''}`);
    check('images-loaded', 'RT-image-broken', dom.brokenImages.length === 0, dom.brokenImages.length ? `broken: ${dom.brokenImages.join(', ')}` : 'all images loaded');
    check('anchors-resolve', 'RT-anchor-missing', dom.brokenAnchors.length === 0, dom.brokenAnchors.length ? `missing targets: ${dom.brokenAnchors.join(', ')}` : 'all in-page anchors resolve');
    check('duplicate-ids', 'RT-duplicate-id', dom.duplicateIds.length === 0, dom.duplicateIds.length ? `duplicates: ${dom.duplicateIds.join(', ')}` : 'all ids unique');
    check('fonts-loaded', 'RT-font-failed', dom.fonts.failed.length === 0 && dom.fonts.status !== 'loading', `document.fonts: ${dom.fonts.status}, ${dom.fonts.count} face(s), failed ${dom.fonts.failed.length}`);
    check('touch-targets', 'RT-target-size', dom.smallTargetCount === 0, dom.smallTargetCount ? `${dom.smallTargetCount} interactive target(s) below 24×24px: ` + dom.smallTargets.map((t) => `${t.selector} ${t.width}×${t.height}`).join(', ') : 'all visible interactive targets ≥ 24×24px');
    check('perf-lcp', 'RT-perf-lcp', dom.metrics.lcpMs <= 2500, `lab LCP ${dom.metrics.lcpMs}ms (target ≤ 2500ms) on ${dom.metrics.lcpElement || 'n/a'}`);
    check('perf-cls', 'RT-perf-cls', dom.metrics.cls <= 0.1, `lab CLS ${dom.metrics.cls} (target ≤ 0.1)`);

    if (extra) {
      await extra.default({
        page,
        context,
        viewport: vp,
        target: target.target,
        settle: () => settlePage(page),
        check: (id, pass, detail, opts = {}) =>
          check(id, opts.code || 'RT-scenario', pass, detail, opts.severity || 'error'),
      });
    }

    const failed = checks.filter((c) => !c.pass && c.severity === 'error');
    viewportReports.push({
      viewport: vp.name,
      width: vp.width,
      height: vp.height,
      overflowPx: dom.overflowPx,
      offenders: dom.offenders,
      errors,
      metrics: dom.metrics,
      fonts: dom.fonts,
      touchTargets: { checked: dom.checkedTargetCount, violations: dom.smallTargetCount, samples: dom.smallTargets },
      checks,
      failed: failed.length,
    });
    console.log(
      `[runtime] ${vp.name} ${vp.width}px: ${checks.length - failed.length}/${checks.length} checks passed — overflow ${dom.overflowPx}px, LCP ${dom.metrics.lcpMs}ms, CLS ${dom.metrics.cls}, console-errors ${errors.console.length}`,
    );
    for (const f of failed) console.log(`  - FAIL [${f.code}] ${f.id}: ${f.detail}`);
    await context.close();
  }
} finally {
  await browser.close();
  await target.close();
}

const allChecks = viewportReports.flatMap((v) => v.checks.map((c) => ({ viewport: v.viewport, ...c })));
const failedChecks = allChecks.filter((c) => !c.pass && c.severity === 'error');
const perf = {
  lcpMsMax: Math.max(...viewportReports.map((v) => v.metrics.lcpMs)),
  clsMax: Math.max(...viewportReports.map((v) => v.metrics.cls)),
  domNodesMax: Math.max(...viewportReports.map((v) => v.metrics.domNodes)),
  transferKbMax: Math.max(...viewportReports.map((v) => v.metrics.transferKb)),
};
const report = {
  tool: 'runtime-audit',
  generatedAt: nowIso(),
  target: target.target,
  engine: `Chrome ${version}`,
  scenario: args.extra ? rel(path.resolve(ROOT, args.extra)) : null,
  measurement: 'lab (local headless Chrome, cold load, no network throttling) — not field data',
  viewports: viewportReports,
  summary: {
    totalChecks: allChecks.length,
    passedChecks: allChecks.length - failedChecks.length,
    failedChecks: failedChecks.length,
    failed: failedChecks.map((c) => `${c.viewport}:${c.id} (${c.code})`),
    performance: perf,
    cwvLab: {
      lcpMs: { max: perf.lcpMsMax, threshold: 2500, pass: perf.lcpMsMax <= 2500 },
      cls: { max: perf.clsMax, threshold: 0.1, pass: perf.clsMax <= 0.1 },
    },
  },
};
writeJson(out, report);
console.log(`[runtime] ${allChecks.length - failedChecks.length}/${allChecks.length} checks passed; LCP max ${perf.lcpMsMax}ms, CLS max ${perf.clsMax}; report -> ${out}`);
process.exitCode = failedChecks.length ? 1 : 0;
