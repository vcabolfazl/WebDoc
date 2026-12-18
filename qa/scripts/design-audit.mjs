#!/usr/bin/env node
// Static, measurable design & structure audit of the local prototype source.
// (Creativity and visual judgement stay human/reviewer-owned; this only checks measurable rules.)
// Usage: node qa/scripts/design-audit.mjs [--dir prototype] [--html index.html]
//          [--expect-lang fa] [--expect-dir rtl] [--out qa/reports/design-audit.json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, nowIso, rel, writeJson } from './_shared.mjs';

const args = parseArgs();
const dirRel = args.dir || 'prototype';
const dirAbs = path.resolve(ROOT, dirRel);
const htmlName = args.html || 'index.html';
const htmlAbs = path.join(dirAbs, htmlName);
const expectLang = String(args['expect-lang'] || 'fa').toLowerCase();
const expectDir = String(args['expect-dir'] || 'rtl').toLowerCase();
const out = args.out || 'qa/reports/design-audit.json';

const BUDGETS = {
  html: 90 * 1024,
  css: 90 * 1024,
  js: 40 * 1024,
  fonts: 400 * 1024,
  images: 500 * 1024,
  inlineJs: 0,
};

if (!fs.existsSync(htmlAbs)) {
  console.error(`[design] HTML not found: ${htmlAbs}`);
  process.exit(1);
}

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(abs));
    else files.push(abs);
  }
  return files;
}

const allFiles = walk(dirAbs);
const cssFiles = allFiles.filter((f) => f.endsWith('.css'));
const jsFiles = allFiles.filter((f) => /\.(m?js)$/.test(f));
const fontFiles = allFiles.filter((f) => /\.(woff2?|ttf|otf)$/.test(f));
const imageFiles = allFiles.filter((f) => /\.(png|jpe?g|webp|avif|gif|svg|ico)$/.test(f) && !/[\\/]fonts[\\/]/.test(f));
const sizeOf = (files) => files.reduce((n, f) => n + fs.statSync(f).size, 0);

const html = fs.readFileSync(htmlAbs, 'utf8');
const cssEntries = cssFiles.map((f) => ({ file: rel(f), raw: fs.readFileSync(f, 'utf8') }));
const css = cssEntries.map((e) => e.raw).join('\n');
const jsEntries = jsFiles.map((f) => ({ file: rel(f), raw: fs.readFileSync(f, 'utf8') }));
const js = jsEntries.map((e) => e.raw).join('\n');
const stripCssComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const stripJsComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const cssClean = stripCssComments(css);
const jsClean = jsEntries.map((e) => stripJsComments(e.raw)).join('\n');
const htmlNoComments = html.replace(/<!--[\s\S]*?-->/g, '');
const htmlNoScripts = htmlNoComments
  .replace(/<script\b[\s\S]*?<\/script>/gi, '')
  .replace(/<style\b[\s\S]*?<\/style>/gi, '')
  .replace(/<template\b[\s\S]*?<\/template>/gi, '')
  .replace(/<svg\b[\s\S]*?<\/svg>/gi, '');
const htmlNoCode = htmlNoComments
  .replace(/<script\b[\s\S]*?<\/script>/gi, '')
  .replace(/<style\b[\s\S]*?<\/style>/gi, '')
  .replace(/<template\b[\s\S]*?<\/template>/gi, '');
const htmlText = htmlNoCode.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const checks = [];
function check(id, code, group, pass, detail, severity = 'error') {
  checks.push({ id, code, group, severity, pass: !!pass, detail });
}
const count = (re, s) => (s.match(re) || []).length;
const decode = (s) =>
  s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim();

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null;
}

/* ---------------- Document & language ---------------- */
const htmlTag = (htmlNoComments.match(/<html\b[^>]*>/i) || [''])[0];
const lang = (attr(htmlTag, 'lang') || '').toLowerCase();
const dir = (attr(htmlTag, 'dir') || '').toLowerCase();
check('html-lang', 'DA-html-lang', 'document', lang.startsWith(expectLang), `<html lang="${lang || '(missing)'}">, expected "${expectLang}"`);
check('html-dir', 'DA-html-dir', 'document', dir === expectDir, `<html dir="${dir || '(missing)'}">, expected "${expectDir}"`);
const charsetOk = /<meta\b[^>]*charset\s*=\s*["']?utf-8/i.test(htmlNoComments);
check('meta-charset', 'DA-meta-charset', 'document', charsetOk, 'UTF-8 charset declared');
const viewportTag = (htmlNoComments.match(/<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*>/i) || [''])[0];
const viewportContent = viewportTag ? attr(viewportTag, 'content') || '' : '';
check('meta-viewport', 'DA-meta-viewport', 'document', /width\s*=\s*device-width/i.test(viewportContent), `viewport: "${viewportContent || '(missing)'}"`);
const zoomBlocked = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0+)?\b/i.test(viewportContent);
check('viewport-zoom-allowed', 'DA-viewport-zoom', 'accessibility', !zoomBlocked, 'Pinch-zoom is not disabled by the viewport meta');
const titleText = decode(((htmlNoComments.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' '));
check('document-title', 'DA-document-title', 'document', titleText.length >= 8, `title: "${titleText}" (${titleText.length} chars)`);
const descTag = (htmlNoComments.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*>/i) || [''])[0];
const desc = descTag ? attr(descTag, 'content') || '' : '';
check('meta-description', 'DA-meta-description', 'document', desc.trim().length >= 40, `meta description length: ${desc.trim().length} chars`);

/* ---------------- Headings ---------------- */
const headings = [...htmlNoScripts.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
  level: Number(m[1]),
  text: decode(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')),
}));
const h1s = headings.filter((h) => h.level === 1);
check('single-h1', 'DA-single-h1', 'structure', h1s.length === 1, `found ${h1s.length} <h1> (${h1s.map((h) => `"${h.text}"`).join(', ') || 'none'})`);
let orderOk = headings.length > 0 && headings[0].level === 1;
let firstJump = '';
for (let i = 1; i < headings.length; i++) {
  if (headings[i].level > headings[i - 1].level + 1) {
    orderOk = false;
    firstJump = `h${headings[i - 1].level} → h${headings[i].level} at "${headings[i].text}"`;
    break;
  }
}
check('heading-order', 'DA-heading-order', 'structure', orderOk, orderOk ? `${headings.length} headings, outline starts at h1 without skipped levels` : `first skip: ${firstJump}`);
const emptyHeadings = headings.filter((h) => !h.text);
check('headings-nonempty', 'DA-heading-empty', 'structure', emptyHeadings.length === 0, `${emptyHeadings.length} empty heading(s)`);

/* ---------------- Images & inline SVG ---------------- */
const imgs = htmlNoComments.match(/<img\b[^>]*>/gi) || [];
const imgsNoAlt = imgs.filter((t) => attr(t, 'alt') === null);
check('img-alt', 'DA-img-alt', 'accessibility', imgsNoAlt.length === 0, `${imgs.length} <img>, missing alt: ${imgsNoAlt.length}`);
const svgs = htmlNoComments.match(/<svg\b[^>]*>/gi) || [];
const badSvgs = svgs.filter((t) => {
  const hidden = attr(t, 'aria-hidden') === 'true';
  const roleImg = (attr(t, 'role') || '') === 'img' && (attr(t, 'aria-label') || attr(t, 'aria-labelledby'));
  return !(hidden || roleImg);
});
check('svg-aria', 'DA-svg-aria', 'accessibility', badSvgs.length === 0, `${svgs.length} inline <svg>, without aria-hidden or role="img"+label: ${badSvgs.length}`);

/* ---------------- Landmarks ---------------- */
const mainCount = count(/<main\b/gi, htmlNoComments);
check('landmark-main', 'DA-landmarks', 'structure', mainCount === 1, `<main> count: ${mainCount}`);
check('landmark-header', 'DA-landmarks', 'structure', /<header\b/i.test(htmlNoComments), '<header> landmark present');
check('landmark-nav', 'DA-landmarks', 'structure', /<nav\b/i.test(htmlNoComments), '<nav> landmark present');
check('landmark-footer', 'DA-landmarks', 'structure', /<footer\b/i.test(htmlNoComments), '<footer> landmark present');
const skipMatch = htmlNoComments.match(/<body\b[\s\S]*?<a\b([^>]*)>([\s\S]*?)<\/a>/i);
const skipOk = !!skipMatch && /href\s*=\s*["']#[^"']+["']/i.test(skipMatch[1]) && /skip|پرش|رفتن به/i.test(skipMatch[1] + ' ' + skipMatch[2]);
check('skip-link', 'DA-skip-link', 'accessibility', skipOk, skipOk ? 'first link is a skip link to in-page content' : 'first anchor in <body> must be a skip link (class="skip-link" / "پرش به ...")');

/* ---------------- Links, buttons, forms ---------------- */
const ids = new Set([...htmlNoComments.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]));
const anchors = [...htmlNoComments.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ attrs: m[1], inner: m[2] }));
const missingHref = anchors.filter((a) => !attr(' ' + a.attrs, 'href') || attr(' ' + a.attrs, 'href') === '#');
check('links-href', 'DA-link-placeholder', 'functionality', missingHref.length === 0, `${anchors.length} links, placeholder/missing href: ${missingHref.length}`);
const unnamedLinks = anchors.filter((a) => {
  const text = decode(a.inner.replace(/<[^>]+>/g, ' '));
  const imgAlt = [...a.inner.matchAll(/<img\b[^>]*>/gi)].some((m) => (attr(m[0], 'alt') || '').trim().length > 0);
  const hasAria = /aria-label(ledby)?\s*=\s*["'][^"']+["']/i.test(a.attrs);
  const hasSvgTitle = /<title\b[^>]*>[^<]+<\/title>/i.test(a.inner);
  return !(text || imgAlt || hasAria || hasSvgTitle);
});
check('links-name', 'DA-link-name', 'accessibility', unnamedLinks.length === 0, `${unnamedLinks.length} link(s) without accessible name`);
const hashLinks = anchors.map((a) => attr(' ' + a.attrs, 'href') || '').filter((h) => h.startsWith('#') && h.length > 1);
const brokenHash = hashLinks.filter((h) => !ids.has(decodeURIComponent(h.slice(1))));
check('anchors-resolve', 'DA-anchor-missing', 'functionality', brokenHash.length === 0, `${hashLinks.length} in-page anchor(s), broken: ${brokenHash.length}${brokenHash.length ? ' → ' + brokenHash.join(', ') : ''}`);

const buttons = [...htmlNoComments.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)].map((m) => ({ attrs: m[1], inner: m[2] }));
const buttonsNoType = buttons.filter((b) => attr(' ' + b.attrs, 'type') === null);
check('button-type', 'DA-button-type', 'structure', buttonsNoType.length === 0, `${buttons.length} <button>, missing type attribute: ${buttonsNoType.length}`);
const unnamedButtons = buttons.filter((b) => {
  const text = decode(b.inner.replace(/<[^>]+>/g, ' '));
  const hasAria = /aria-label(ledby)?\s*=\s*["'][^"']+["']/i.test(b.attrs);
  const imgAlt = [...b.inner.matchAll(/<img\b[^>]*>/gi)].some((m) => (attr(m[0], 'alt') || '').trim().length > 0);
  return !(text || hasAria || imgAlt);
});
check('buttons-name', 'DA-button-name', 'accessibility', unnamedButtons.length === 0, `${unnamedButtons.length} button(s) without accessible name`);

const labelFors = new Set([...htmlNoComments.matchAll(/<label\b[^>]*\bfor\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]));
const controls = [];
for (const tag of ['input', 'select', 'textarea']) {
  const re = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
  for (const m of htmlNoComments.match(re) || []) {
    if (tag === 'input') {
      const type = (attr(m, 'type') || 'text').toLowerCase();
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
    }
    controls.push({ tag, raw: m, id: attr(m, 'id'), aria: attr(m, 'aria-label') || attr(m, 'aria-labelledby') });
  }
}
const unlabeled = controls.filter((c) => !(c.id && labelFors.has(c.id)) && !c.aria);
check('form-labels', 'DA-form-label', 'accessibility', unlabeled.length === 0, `${controls.length} form control(s), without label/aria-label: ${unlabeled.length}`);

const positiveTab = [...htmlNoComments.matchAll(/\btabindex\s*=\s*["']?([1-9]\d*)/gi)].map((m) => m[1]);
check('tabindex-order', 'DA-tabindex-positive', 'accessibility', positiveTab.length === 0, `positive tabindex values: ${positiveTab.length}`);

const dupIds = [...htmlNoComments.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]).filter((v, i, arr) => arr.indexOf(v) !== i);
check('unique-ids', 'DA-duplicate-id', 'structure', dupIds.length === 0, `duplicate id(s): ${[...new Set(dupIds)].join(', ') || 'none'}`);

/* ---------------- Self-containment ---------------- */
const externalTags = [
  ...(htmlNoComments.match(/<link\b[^>]*>/gi) || []),
  ...(htmlNoComments.match(/<script\b[^>]*>/gi) || []),
  ...imgs,
  ...(htmlNoComments.match(/<(?:source|iframe|video|audio)\b[^>]*>/gi) || []),
];
const externalHtml = externalTags.filter((t) => /\b(?:src|href|srcset|poster)\s*=\s*["'](?:https?:)?\/\//i.test(t));
check('no-external-resources', 'DA-external-resource', 'performance', externalHtml.length === 0, `external HTML resource references: ${externalHtml.length}`);
const cssExternal = cssClean.match(/url\(\s*["']?(?:https?:)?\/\//gi) || [];
check('no-external-css', 'DA-external-resource', 'performance', cssExternal.length === 0, `external CSS url() references: ${cssExternal.length}`);
const inlineStyleCount = count(/<[a-z][^>]*\sstyle\s*=\s*["'][^"']+["']/gi, htmlNoComments);
check('no-inline-style', 'DA-inline-style', 'maintainability', inlineStyleCount === 0, `inline style attributes: ${inlineStyleCount}`, 'warn');

/* ---------------- CSS rules ---------------- */
const tokenNames = new Set([...cssClean.matchAll(/(?:^|[;{\s])(--[a-zA-Z0-9-]+)\s*:/g)].map((m) => m[1]));
check('css-tokens', 'DA-css-tokens', 'maintainability', tokenNames.size >= 20, `${tokenNames.size} unique CSS custom properties defined`);
check('css-focus-visible', 'DA-css-focus-visible', 'accessibility', /:focus-visible\b/.test(cssClean), ':focus-visible styling present');
check('css-reduced-motion', 'DA-css-reduced-motion', 'accessibility', /prefers-reduced-motion\s*:\s*reduce/.test(cssClean), 'prefers-reduced-motion: reduce handling present');
check('css-outline-none', 'DA-css-outline-none', 'accessibility', !/outline\s*:\s*(none|0)\b/i.test(cssClean), 'no bare outline:none/0 rules');
const fontFaces = count(/@font-face\b/gi, cssClean);
const fontDisplays = [...cssClean.matchAll(/font-display\s*:\s*([a-z-]+)/gi)].map((m) => m[1].toLowerCase());
const fontDisplayAllowed = fontDisplays.filter((v) => ['swap', 'optional', 'fallback'].includes(v)).length;
check(
  'css-font-display',
  'DA-font-display',
  'performance',
  fontFaces === 0 || fontDisplayAllowed >= fontFaces,
  `${fontFaces} @font-face rule(s); font-display: ${fontDisplays.join(', ') || 'none'} (${fontDisplayAllowed} allowed)`,
);
/** Remove @media (prefers-reduced-motion: reduce) { ... } blocks (the one place !important is allowed). */
function stripReducedMotionBlocks(cssText) {
  let out = cssText;
  let idx = 0;
  while ((idx = out.indexOf('@media (prefers-reduced-motion: reduce)', idx)) !== -1) {
    const open = out.indexOf('{', idx);
    if (open === -1) break;
    let depth = 0;
    let end = -1;
    for (let i = open; i < out.length; i++) {
      if (out[i] === '{') depth++;
      else if (out[i] === '}') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break;
    out = out.slice(0, idx) + ' '.repeat(end - idx + 1) + out.slice(end + 1);
  }
  return out;
}
const cssForImportant = stripReducedMotionBlocks(cssClean);
const importantCount = count(/!important/gi, cssForImportant);
check('css-important', 'DA-css-important', 'maintainability', importantCount === 0, `!important occurrences: ${importantCount}`, 'warn');
const inlineJsCount = count(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, htmlNoComments);
check('js-external-files', 'DA-inline-js', 'maintainability', inlineJsCount === 0, `inline <script> blocks: ${inlineJsCount}`, 'warn');
const inlineStyleBlocks = count(/<style\b/gi, htmlNoComments);
check('css-external-files', 'DA-inline-css', 'maintainability', inlineStyleBlocks === 0, `inline <style> blocks: ${inlineStyleBlocks}`, 'warn');

/* ---------------- JS safety ---------------- */
check('js-no-eval', 'DA-js-eval', 'security', !/\beval\s*\(|\bnew\s+Function\s*\(/.test(jsClean), 'no eval()/new Function() usage');
check('js-no-document-write', 'DA-js-document-write', 'security', !/document\.write\s*\(/.test(jsClean), 'no document.write() usage');
const innerHtmlCount = count(/\.(?:inner|outer)HTML\s*(?:\+?=)/g, jsClean);
check('js-no-innerhtml', 'DA-js-innerhtml', 'security', innerHtmlCount === 0, `innerHTML/outerHTML assignments: ${innerHtmlCount}`, 'warn');

/* ---------------- Budgets ---------------- */
const stats = {
  html: fs.statSync(htmlAbs).size,
  css: sizeOf(cssFiles),
  js: sizeOf(jsFiles),
  fonts: sizeOf(fontFiles),
  images: sizeOf(imageFiles),
  files: { html: [rel(htmlAbs)], css: cssFiles.map(rel), js: jsFiles.map(rel), fonts: fontFiles.map(rel), images: imageFiles.map(rel) },
};
for (const key of ['html', 'css', 'js', 'fonts', 'images']) {
  const bytes = stats[key];
  const budget = BUDGETS[key];
  check(`budget-${key}`, `DA-budget-${key}`, 'performance', bytes <= budget, `${rel(htmlAbs).split('/')[0]} ${key}: ${(bytes / 1024).toFixed(1)} KB (budget ${(budget / 1024).toFixed(0)} KB)`);
}

const errors = checks.filter((c) => !c.pass && c.severity === 'error');
const warnings = checks.filter((c) => !c.pass && c.severity === 'warn');
const report = {
  tool: 'design-audit',
  generatedAt: nowIso(),
  source: { dir: dirRel, html: rel(htmlAbs), expectLang, expectDir },
  stats,
  checks,
  summary: {
    total: checks.length,
    passed: checks.length - errors.length - warnings.length,
    errors: errors.length,
    warnings: warnings.length,
    textChars: htmlText.length,
    headings: headings.map((h) => ({ level: h.level, text: h.text })),
    counts: { links: anchors.length, buttons: buttons.length, controls: controls.length, images: imgs.length, inlineSvgs: svgs.length, cssTokens: tokenNames.size },
  },
};
writeJson(out, report);
console.log(`[design] ${htmlName}: ${report.summary.passed}/${checks.length} checks passed, ${errors.length} error(s), ${warnings.length} warning(s)`);
for (const c of [...errors, ...warnings]) console.log(`  - [${c.severity}] ${c.id} (${c.code}): ${c.detail}`);
console.log(`[design] report -> ${out}`);
process.exitCode = errors.length ? 1 : 0;
