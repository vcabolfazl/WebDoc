#!/usr/bin/env node
// Design-system audit: enforces token usage (no raw colors, fonts, radii, shadows, z-index or motion values)
// and validates that every var(--token) is defined and every defined token is actually used.
// Usage: node qa/scripts/design-system-audit.mjs [--dir prototype] [--out qa/reports/design-system-audit.json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, parseArgs, nowIso, rel, writeJson } from './_shared.mjs';

const args = parseArgs();
const dirRel = args.dir || 'prototype';
const dirAbs = path.resolve(ROOT, dirRel);
const out = args.out || 'qa/reports/design-system-audit.json';

if (!fs.existsSync(dirAbs)) {
  console.error(`[tokens] Directory not found: ${dirAbs}`);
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
const blank = (m) => m.replace(/[^\n]/g, ' ');
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

const allFiles = walk(dirAbs);
const cssFiles = allFiles.filter((f) => f.endsWith('.css'));
const jsFiles = allFiles.filter((f) => /\.(m?js)$/.test(f));
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));

const findings = [];
function add(code, severity, file, line, prop, value, message) {
  findings.push({ code, severity, file, line, prop, value: String(value).slice(0, 120).trim(), message });
}

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/;
const TIME_RE = /\b\d*\.?\d+m?s\b/;
const LENGTH_RE = /\b\d*\.?\d+(?:px|rem|em|%|vmin|vmax|vh|vw)\b|\b0(?:px|rem|em)\b/;

const definedTokens = new Map(); // name -> [{file, line, value}]
const usedTokens = new Map(); // name -> count

/* ---------------- CSS ---------------- */
for (const abs of cssFiles) {
  const file = rel(abs);
  const raw = fs.readFileSync(abs, 'utf8');
  const text = raw.replace(/\/\*[\s\S]*?\*\//g, blank);

  // Locate @font-face { ... } blocks so font descriptors are not treated as usage.
  const fontFaceRanges = [];
  for (const m of text.matchAll(/@font-face\b[^{]*\{/g)) {
    let depth = 0;
    const start = text.indexOf('{', m.index);
    for (let i = start; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') {
        depth--;
        if (depth === 0) {
          fontFaceRanges.push([start, i]);
          break;
        }
      }
    }
  }
  const insideFontFace = (idx) => fontFaceRanges.some(([a, b]) => idx >= a && idx <= b);

  const declRe = /(--[a-zA-Z0-9-]+|[a-zA-Z-]+)\s*:\s*([^;{}]+?)\s*(?=;|})/g;
  for (const m of text.matchAll(declRe)) {
    const prop = m[1];
    const value = m[2];
    const line = lineAt(text, m.index);
    if (prop.startsWith('--')) {
      if (!definedTokens.has(prop)) definedTokens.set(prop, []);
      definedTokens.get(prop).push({ file, line, value: value.replace(/\s+/g, ' ').trim() });
      continue;
    }
    if (insideFontFace(m.index)) continue;

    if (COLOR_RE.test(value)) add('DS-raw-color', 'error', file, line, prop, value, 'رنگ خام بهجای توکن رنگ');
    if (prop === 'font-family' && !/var\(--/.test(value) && !/^(inherit|initial|unset)$/.test(value.trim())) {
      add('DS-raw-font', 'error', file, line, prop, value, 'خانوادهٔ فونت خام بهجای توکن تایپوگرافی');
    }
    if (/^border(-[a-z]+)*-radius$/.test(prop) && !/var\(--/.test(value) && LENGTH_RE.test(value)) {
      add('DS-raw-radius', 'error', file, line, prop, value, 'شعاع گوشهٔ خام بهجای توکن');
    }
    if (prop === 'box-shadow' && !/var\(--/.test(value) && value.trim() !== 'none') {
      add('DS-raw-shadow', 'error', file, line, prop, value, 'سایهٔ خام بهجای توکن');
    }
    if (prop === 'z-index' && !/var\(--/.test(value) && !/^(auto|inherit)$/.test(value.trim())) {
      add('DS-raw-zindex', 'error', file, line, prop, value, 'z-index خام بهجای توکن');
    }
    if (/^(transition|transition-duration|animation|animation-duration)$/.test(prop) && TIME_RE.test(value) && !/var\(--/.test(value)) {
      add('DS-raw-motion', 'error', file, line, prop, value, 'مدت زمان حرکت خام بهجای توکن حرکت');
    }
  }

  // Token usage in CSS (including fallbacks; tokens must still be defined).
  const noComments = text;
  for (const m of noComments.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
    usedTokens.set(m[1], (usedTokens.get(m[1]) || 0) + 1);
  }
}

/* ---------------- JS ---------------- */
for (const abs of jsFiles) {
  const file = rel(abs);
  const raw = fs.readFileSync(abs, 'utf8');
  const text = raw.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(^|[^:])\/\/.*$/gm, (m) => m.replace(/[^\n]/g, ' '));
  for (const m of text.matchAll(/\.style\.(color|background|backgroundColor|borderColor|fill|stroke)\s*=\s*([^;\n]+)/g)) {
    if (COLOR_RE.test(m[2]) || /['"`]/.test(m[2])) {
      add('DS-raw-color-js', 'error', file, lineAt(text, m.index), `style.${m[1]}`, m[2], 'رنگدهی مستقیم در جاوااسکریپت (باید با کلاس/توکن باشد)');
    }
  }
  for (const m of text.matchAll(/setAttribute\(\s*['"]style['"]\s*,/g)) {
    add('DS-raw-color-js', 'error', file, lineAt(text, m.index), 'setAttribute(style)', 'style attribute', 'استایل درونخطی از طریق جاوااسکریپت');
  }
  for (const m of text.matchAll(/['"`](--[a-zA-Z0-9-]+)['"`]/g)) {
    usedTokens.set(m[1], usedTokens.get(m[1]) || 0);
  }
}

/* ---------------- HTML ---------------- */
for (const abs of htmlFiles) {
  const file = rel(abs);
  const raw = fs.readFileSync(abs, 'utf8');
  const text = raw.replace(/<!--[\s\S]*?-->/g, blank);
  for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    add('DS-inline-css', 'warn', file, lineAt(text, m.index), '<style>', `${m[1].length} chars`, 'بلوک استایل درونخطی در HTML');
  }
  for (const m of text.matchAll(/\sstyle\s*=\s*["']([^"']*)["']/gi)) {
    if (COLOR_RE.test(m[1])) add('DS-raw-color', 'error', file, lineAt(text, m.index), 'style', m[1], 'رنگ خام در استایل درونخطی HTML');
  }
  for (const m of text.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
    usedTokens.set(m[1], (usedTokens.get(m[1]) || 0) + 1);
  }
}

/* ---------------- Token integrity ---------------- */
const undefinedTokens = [...usedTokens.keys()].filter((t) => !definedTokens.has(t)).sort();
const unusedTokens = [...definedTokens.keys()].filter((t) => !usedTokens.has(t)).sort();

// Single source of truth: tokens are declared only in tokens.css and never redefined.
const outsideDefinitions = [];
const duplicateDefinitions = [];
for (const [tok, defs] of definedTokens.entries()) {
  for (const d of defs.filter((x) => x.file.split('/').pop() !== 'tokens.css')) {
    outsideDefinitions.push({ token: tok, file: d.file, line: d.line });
    add('DS-token-outside-tokens', 'error', d.file, d.line, tok, d.value, `توکن باید فقط در tokens.css تعریف شود (تعریف خارج از tokens.css): ${tok}`);
  }
  if (defs.length > 1) {
    const duplicate = defs[1];
    duplicateDefinitions.push({ token: tok, definitions: defs.map((d) => `${d.file}:${d.line}`) });
    add('DS-duplicate-token', 'error', duplicate.file, duplicate.line, tok, duplicate.value, `توکن بیش از یک بار تعریف شده است: ${tok} (${defs.map((d) => `${d.file}:${d.line}`).join(', ')})`);
  }
}

for (const tok of undefinedTokens) {
  add('DS-undefined-token', 'error', rel(dirAbs) + '/*.css', 0, tok, 'var(--…, fallback)', `توکن استفادهشده اما تعریفنشده: ${tok}`);
}
for (const tok of unusedTokens) {
  const def = definedTokens.get(tok)[0];
  add('DS-unused-token', 'warn', def.file, def.line, tok, def.value, `توکن تعریفشده اما بیاستفاده: ${tok}`);
}

const errors = findings.filter((f) => f.severity === 'error');
const warnings = findings.filter((f) => f.severity === 'warn');
const byCode = {};
for (const f of findings) byCode[f.code] = (byCode[f.code] || 0) + 1;

const checks = [
  { id: 'raw-colors', code: 'DS-raw-color', pass: !findings.some((f) => f.code === 'DS-raw-color') },
  { id: 'raw-colors-js', code: 'DS-raw-color-js', pass: !findings.some((f) => f.code === 'DS-raw-color-js') },
  { id: 'raw-fonts', code: 'DS-raw-font', pass: !findings.some((f) => f.code === 'DS-raw-font') },
  { id: 'raw-radii', code: 'DS-raw-radius', pass: !findings.some((f) => f.code === 'DS-raw-radius') },
  { id: 'raw-shadows', code: 'DS-raw-shadow', pass: !findings.some((f) => f.code === 'DS-raw-shadow') },
  { id: 'raw-zindex', code: 'DS-raw-zindex', pass: !findings.some((f) => f.code === 'DS-raw-zindex') },
  { id: 'raw-motion', code: 'DS-raw-motion', pass: !findings.some((f) => f.code === 'DS-raw-motion') },
  { id: 'tokens-defined', code: 'DS-undefined-token', pass: undefinedTokens.length === 0 },
  { id: 'tokens-single-source', code: 'DS-token-outside-tokens', pass: outsideDefinitions.length === 0 },
  { id: 'tokens-unique', code: 'DS-duplicate-token', pass: duplicateDefinitions.length === 0 },
  { id: 'tokens-used', code: 'DS-unused-token', pass: unusedTokens.length === 0 },
  { id: 'inline-css', code: 'DS-inline-css', pass: !findings.some((f) => f.code === 'DS-inline-css') },
].map((c) => ({ ...c, severity: c.id === 'tokens-used' || c.id === 'inline-css' ? 'warn' : 'error' }));

const report = {
  tool: 'design-system-audit',
  generatedAt: nowIso(),
  dir: dirRel,
  tokens: {
    defined: definedTokens.size,
    used: usedTokens.size,
    undefined: undefinedTokens,
    unused: unusedTokens,
    outsideTokensFile: outsideDefinitions,
    duplicates: duplicateDefinitions,
    definitions: Object.fromEntries([...definedTokens.entries()].map(([k, v]) => [k, v[0]])),
  },
  checks,
  findings,
  summary: {
    errors: errors.length,
    warnings: warnings.length,
    byCode,
    scanned: { cssFiles: cssFiles.length, jsFiles: jsFiles.length, htmlFiles: htmlFiles.length },
  },
};
writeJson(out, report);
console.log(
  `[tokens] ${cssFiles.length} css / ${jsFiles.length} js / ${htmlFiles.length} html — tokens defined ${definedTokens.size}, used ${usedTokens.size}; ${errors.length} error(s), ${warnings.length} warning(s)`,
);
for (const f of findings.slice(0, 20)) {
  console.log(`  - [${f.severity}] ${f.code} ${f.file}:${f.line} ${f.prop}: ${f.message}`);
}
if (findings.length > 20) console.log(`  … ${findings.length - 20} more`);
console.log(`[tokens] report -> ${out}`);
process.exitCode = errors.length ? 1 : 0;
