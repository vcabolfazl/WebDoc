#!/usr/bin/env node
// Elementor structural diff: compares two Elementor structures (page _elementor_data arrays or
// exported template JSON with { content: [...] }) and reports added / removed / moved / retyped
// elements plus settings changes. Use before & after any Elementor save to prove what changed.
// Usage: node qa/scripts/elementor-structural-diff.mjs --before a.json --after b.json
//          [--out qa/reports/elementor-structural-diff.json] [--fail-on-removed]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, parseArgs, nowIso, rel, writeJson } from './_shared.mjs';

const args = parseArgs();
const out = args.out || 'qa/reports/elementor-structural-diff.json';
if (!args.before || !args.after) {
  console.error('[structdiff] usage: --before <json> --after <json> [--out report.json] [--fail-on-removed]');
  process.exit(1);
}

function load(fileArg) {
  const abs = path.resolve(ROOT, fileArg);
  if (!fs.existsSync(abs)) throw new Error(`File not found: ${abs}`);
  const doc = JSON.parse(fs.readFileSync(abs, 'utf8'));
  let els;
  if (Array.isArray(doc)) els = doc;
  else if (doc && Array.isArray(doc.content)) els = doc.content;
  else if (doc && doc.data && Array.isArray(doc.data)) els = doc.data;
  else throw new Error(`Unsupported Elementor structure in ${fileArg}: expected an array or an object with a "content" array`);
  return { file: rel(abs), doc, elements: els };
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const sorted = {};
    for (const k of Object.keys(value).sort()) sorted[k] = canonical(value[k]);
    return sorted;
  }
  return value;
}
const shortHash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

function flatten(elements, parentPath = '', depth = 0, out = []) {
  (elements || []).forEach((el, index) => {
    const p = parentPath ? `${parentPath}.${index}` : String(index);
    const id = el && el.id != null ? String(el.id) : null;
    const settings = el && el.settings && typeof el.settings === 'object' && !Array.isArray(el.settings) ? el.settings : {};
    const key = id ? `id:${id}` : `path:${p}`;
    out.push({
      key,
      id: id || `(no-id)`,
      path: p,
      parentPath: parentPath || '(root)',
      index,
      depth,
      elType: el?.elType ?? null,
      widgetType: el?.widgetType ?? null,
      settingsKeys: Object.keys(settings).sort(),
      settingsHash: shortHash(JSON.stringify(canonical(settings))),
      childCount: Array.isArray(el?.elements) ? el.elements.length : 0,
    });
    if (Array.isArray(el?.elements) && el.elements.length) flatten(el.elements, p, depth + 1, out);
  });
  return out;
}

const before = load(args.before);
const after = load(args.after);
const flatBefore = flatten(before.elements);
const flatAfter = flatten(after.elements);
const warnings = [];

function dupes(list, side) {
  const seen = new Set();
  const dup = new Set();
  for (const e of list) {
    if (e.key.startsWith('path:')) continue;
    if (seen.has(e.key)) dup.add(e.id);
    seen.add(e.key);
  }
  if (dup.size) warnings.push(`${side}: duplicate element id(s): ${[...dup].join(', ')} — matching may be ambiguous`);
}
dupes(flatBefore, 'before');
dupes(flatAfter, 'after');

const mapBefore = new Map(flatBefore.map((e) => [e.key, e]));
const mapAfter = new Map(flatAfter.map((e) => [e.key, e]));

const kind = (e) => (e.elType === 'widget' || e.widgetType ? e.widgetType || 'widget' : e.elType || 'unknown');
const brief = (e) => `${kind(e)}#${e.id} (path ${e.path})`;

const added = flatAfter.filter((e) => !mapBefore.has(e.key));
const removed = flatBefore.filter((e) => !mapAfter.has(e.key));
const moved = [];
const typeChanges = [];
const settingsChanges = [];

for (const b of flatBefore) {
  const a = mapAfter.get(b.key);
  if (!a) continue;
  if (a.elType !== b.elType || a.widgetType !== b.widgetType) {
    typeChanges.push({ id: b.id, from: kind(b), to: kind(a), pathBefore: b.path, pathAfter: a.path });
  }
  if (a.parentPath !== b.parentPath || a.index !== b.index) {
    moved.push({ id: b.id, type: kind(a), from: `${b.parentPath} @${b.index}`, to: `${a.parentPath} @${a.index}` });
  }
  if (a.settingsHash !== b.settingsHash) {
    const keysOnlyBefore = b.settingsKeys.filter((k) => !a.settingsKeys.includes(k));
    const keysOnlyAfter = a.settingsKeys.filter((k) => !b.settingsKeys.includes(k));
    const changedKeys = [...new Set([...keysOnlyBefore, ...keysOnlyAfter])].sort();
    settingsChanges.push({
      id: b.id,
      type: kind(a),
      path: a.path,
      changedKeys: changedKeys.length ? changedKeys : ['(values changed in existing keys)'],
      keysRemoved: keysOnlyBefore,
      keysAdded: keysOnlyAfter,
    });
  }
}

function countKinds(list) {
  const counts = {};
  for (const e of list) {
    const k = e.elType === 'widget' || e.widgetType ? 'widgets' : e.elType === 'container' ? 'containers' : e.elType === 'section' ? 'sections' : e.elType === 'column' ? 'columns' : `${e.elType}s`;
    counts[k] = (counts[k] || 0) + 1;
  }
  return counts;
}

const report = {
  tool: 'elementor-structural-diff',
  generatedAt: nowIso(),
  inputs: { before: before.file, after: after.file },
  counts: { before: { elements: flatBefore.length, byKind: countKinds(flatBefore) }, after: { elements: flatAfter.length, byKind: countKinds(flatAfter) } },
  summary: {
    added: added.length,
    removed: removed.length,
    moved: moved.length,
    typeChanges: typeChanges.length,
    settingsChanged: settingsChanges.length,
    unchanged: flatBefore.length - removed.length - moved.length - typeChanges.length - settingsChanges.length,
  },
  added: added.map((e) => ({ key: e.key, id: e.id, type: kind(e), path: e.path, parent: e.parentPath, settingsKeys: e.settingsKeys })),
  removed: removed.map((e) => ({ key: e.key, id: e.id, type: kind(e), path: e.path, parent: e.parentPath, settingsKeys: e.settingsKeys })),
  moved,
  typeChanges,
  settingsChanges,
  warnings,
  structuralCheck: {
    verdict: removed.length || typeChanges.length ? 'REVIEW_REQUIRED' : 'SAFE',
    detail: removed.length || typeChanges.length ? 'Removed elements or changed widget types detected — confirm this was intended.' : 'No elements were removed or retyped.',
  },
};
writeJson(out, report);

console.log(`[structdiff] before ${before.file}: ${flatBefore.length} elements → after ${after.file}: ${flatAfter.length} elements`);
console.log(`[structdiff] +${added.length} added, -${removed.length} removed, ~${moved.length} moved, ${typeChanges.length} type change(s), ${settingsChanges.length} settings change(s)`);
for (const e of added.slice(0, 12)) console.log(`  + ${brief(e)}`);
for (const e of removed.slice(0, 12)) console.log(`  - ${brief(e)}`);
for (const e of moved.slice(0, 12)) console.log(`  > ${e.type}#${e.id}: ${e.from} → ${e.to}`);
for (const e of settingsChanges.slice(0, 12)) console.log(`  ~ ${e.type}#${e.id}: ${e.changedKeys.join(', ')}`);
for (const w of warnings) console.log(`  ! ${w}`);
console.log(`[structdiff] verdict: ${report.structuralCheck.verdict} — report -> ${out}`);

const haveStructuralChange = removed.length > 0 || typeChanges.length > 0;
if (args['fail-on-removed'] && haveStructuralChange) process.exitCode = 2;
