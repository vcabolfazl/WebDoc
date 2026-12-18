#!/usr/bin/env node
// Append-only documentation event recorder for CHANGELOG, TASKS, DECISIONS, and TEAM_SYNC.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  activeDocsDir,
  escapeCell,
  isoDate,
  parseArgs,
  readFrameworkMode,
  readJsonIfExists,
  relPosix,
  resolveRoot,
  writeText,
} from './lib/framework.mjs';

const CHANGE_KINDS = ['Added', 'Changed', 'Fixed', 'Security', 'Removed', 'Deprecated'];
const KIND_LOOKUP = Object.fromEntries(CHANGE_KINDS.map((k) => [k.toLowerCase(), k]));

function trimTrailingBlank(lines) {
  let end = lines.length;
  while (end > 0 && lines[end - 1].trim() === '') end--;
  return { body: lines.slice(0, end), trailing: lines.slice(end) };
}

function findHeading(lines, re, from = 0, to = lines.length) {
  for (let i = from; i < to; i++) {
    if (re.test(lines[i])) return i;
  }
  return -1;
}

function oneLine(value) {
  return String(value ?? '').replace(/\r?\n+/g, ' ').trim();
}

function insertChangelogBullet(text, kind, summary) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  let unreleasedStart = findHeading(lines, /^##\s+\[Unreleased\]/i);
  if (unreleasedStart === -1) {
    const firstVersion = findHeading(lines, /^##\s+\[/);
    const insertAt = firstVersion === -1 ? lines.length : firstVersion;
    lines.splice(insertAt, 0, '## [Unreleased]', '');
    unreleasedStart = insertAt;
  }
  const nextVersion = findHeading(lines, /^##\s+\[/, unreleasedStart + 1);
  const sectionEnd = nextVersion === -1 ? lines.length : nextVersion;
  const section = lines.slice(unreleasedStart, sectionEnd);
  let subStart = findHeading(section, new RegExp(`^###\\s+${kind}\\s*$`, 'i'), 1);
  if (subStart === -1) {
    const { body } = trimTrailingBlank(section);
    body.push('', `### ${kind}`, '', `- ${oneLine(summary)}`, '');
    lines.splice(unreleasedStart, sectionEnd - unreleasedStart, ...body);
  } else {
    let subEnd = findHeading(section, /^#{2,3}\s+/, subStart + 1);
    if (subEnd === -1) subEnd = section.length;
    const sub = section.slice(subStart + 1, subEnd);
    const { body, trailing } = trimTrailingBlank(sub);
    if (!body.length) body.push('', `- ${oneLine(summary)}`);
    else body.push(`- ${oneLine(summary)}`);
    const blank = trailing.length ? trailing : [''];
    section.splice(subStart + 1, subEnd - (subStart + 1), ...body, ...blank);
    lines.splice(unreleasedStart, sectionEnd - unreleasedStart, ...section);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

function ensureTable(lines, sectionHeading, headerLine, separatorLine) {
  let sectionStart = findHeading(lines, new RegExp(`^##\\s+${sectionHeading}\\s*$`));
  if (sectionStart === -1) {
    lines.push('', `## ${sectionHeading}`, '', headerLine, separatorLine, '');
    sectionStart = lines.length - 5;
  }
  const headerIdx = findHeading(lines, /^\|\s*شناسه\s*\|/, sectionStart);
  if (headerIdx === -1) {
    let insertAt = sectionStart + 1;
    while (insertAt < lines.length && lines[insertAt].trim() === '') insertAt++;
    lines.splice(insertAt, 0, headerLine, separatorLine);
    return { headerIdx: insertAt, sepIdx: insertAt + 1, endIdx: insertAt + 2 };
  }
  let endIdx = headerIdx + 2;
  while (endIdx < lines.length && /^\|/.test(lines[endIdx])) endIdx++;
  if (headerIdx + 1 >= lines.length || !/^\|\s*-{3,}/.test(lines[headerIdx + 1])) {
    lines.splice(headerIdx + 1, 0, separatorLine);
    endIdx++;
  }
  return { headerIdx, sepIdx: headerIdx + 1, endIdx };
}

function upsertTableRow(text, opts) {
  const { heading, headerLine, separatorLine, id, idPattern, row } = opts;
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  let { sepIdx, endIdx } = ensureTable(lines, heading, headerLine, separatorLine);
  let existingIdx = -1;
  for (let i = sepIdx + 1; i < endIdx; i++) {
    const m = /^\|\s*([^|]+?)\s*\|/.exec(lines[i]);
    if (m && idPattern.test(m[1].trim())) {
      existingIdx = i;
      break;
    }
  }
  if (existingIdx !== -1) {
    lines[existingIdx] = row;
  } else {
    // Remove placeholder row(s) whose first cell is a dash.
    for (let i = endIdx - 1; i > sepIdx; i--) {
      const m = /^\|\s*([^|]+?)\s*\|/.exec(lines[i]);
      if (m && /^[—–-]+$/.test(m[1].trim())) {
        lines.splice(i, 1);
        endIdx--;
      }
    }
    lines.splice(endIdx, 0, row);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

function appendDecisionSection(text, dec) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  let detailStart = findHeading(lines, /^##\s+جزئیات(?:\s+.*)?$/);
  if (detailStart === -1) {
    const { body } = trimTrailingBlank(lines);
    lines.splice(0, lines.length, ...body, '', '## جزئیات تصمیم‌ها', '');
    detailStart = lines.length - 2;
  }
  if (findHeading(lines, new RegExp(`^###\\s+${dec.id}\\b`)) !== -1) {
    throw new Error(`Decision ${dec.id} already exists in DECISIONS.md.`);
  }
  const section = [
    `### ${dec.id} — ${oneLine(dec.title)}`,
    '',
    `- **تاریخ:** ${dec.date}`,
    `- **وضعیت:** ${oneLine(dec.status)}`,
    `- **زمینه:** ${oneLine(dec.context) || '—'}`,
    `- **تصمیم:** ${oneLine(dec.decision)}`,
    `- **پیامد:** ${oneLine(dec.consequences) || '—'}`,
    `- **شاهد:** ${oneLine(dec.evidence) || '—'}`,
    '',
  ];
  const { body } = trimTrailingBlank(lines);
  body.push('', ...section);
  return body.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

function appendSessionEntry(text, entry) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  let start = findHeading(lines, /^##\s+لاگ نشست‌ها/);
  if (start === -1) {
    lines.push('', '## لاگ نشست‌ها', '');
    start = lines.length - 3;
  }
  let end = findHeading(lines, /^##\s+/, start + 1);
  if (end === -1) end = lines.length;
  const section = lines.slice(start, end);
  const { body } = trimTrailingBlank(section);
  const title = entry.title ? ` — ${oneLine(entry.title)}` : '';
  body.push('', `### نشست ${entry.date}${title}`, '', `- **خلاصه:** ${oneLine(entry.summary)}`);
  if (entry.next) body.push(`- **قدم بعد:** ${oneLine(entry.next)}`);
  if (entry.gate) body.push(`- **وضعیت گیت/تأیید:** ${oneLine(entry.gate)}`);
  body.push('');
  lines.splice(start, end - start, ...body);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

function requireField(event, field) {
  if (!event[field] || !String(event[field]).trim()) {
    throw new Error(`Missing required field "${field}" for event type "${event.type}".`);
  }
}

function normalizeEvent(event) {
  const type = String(event.type || '').toLowerCase();
  const normalized = { ...event, type, date: event.date || isoDate() };
  if (type === 'change') {
    const kind = KIND_LOOKUP[String(event.kind || '').toLowerCase()];
    if (!kind) throw new Error(`Invalid change kind "${event.kind}". Use one of: ${CHANGE_KINDS.join(', ')}.`);
    normalized.kind = kind;
    requireField(normalized, 'summary');
  } else if (type === 'task') {
    requireField(normalized, 'id');
    requireField(normalized, 'title');
    normalized.status = normalized.status || 'OPEN';
  } else if (type === 'decision') {
    requireField(normalized, 'id');
    requireField(normalized, 'title');
    requireField(normalized, 'decision');
    if (!/^ADR-[A-Za-z0-9-]+$/.test(normalized.id)) throw new Error('Decision id must look like ADR-013.');
    normalized.status = normalized.status || 'پذیرفته‌شده';
  } else if (type === 'session') {
    requireField(normalized, 'summary');
  } else {
    throw new Error(`Unknown event type "${event.type}". Use change, task, decision, or session.`);
  }
  return normalized;
}

const EVENT_FILES = {
  change: 'CHANGELOG.md',
  task: 'TASKS.md',
  decision: 'DECISIONS.md',
  session: 'TEAM_SYNC.md',
};

export function applyEvent(root, rawEvent, opts = {}) {
  const event = normalizeEvent(rawEvent);
  const mode = readFrameworkMode(root);
  const docsDir = activeDocsDir(root, mode, opts.scope || event.scope);
  const file = path.join(docsDir, EVENT_FILES[event.type]);
  if (!fs.existsSync(file)) throw new Error(`Target documentation file not found: ${relPosix(root, file)}`);
  let text = fs.readFileSync(file, 'utf8');
  if (event.type === 'change') {
    text = insertChangelogBullet(text, event.kind, event.summary);
  } else if (event.type === 'task') {
    const row = `| ${escapeCell(event.id)} | ${escapeCell(event.title)} | \`${escapeCell(event.status)}\` | ${escapeCell(event.evidence || '—')} |`;
    text = upsertTableRow(text, {
      heading: 'کارها',
      headerLine: '| شناسه | کار | وضعیت | شاهد / توضیح |',
      separatorLine: '| --- | --- | --- | --- |',
      id: event.id,
      idPattern: new RegExp(`^${event.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      row,
    });
  } else if (event.type === 'decision') {
    const row = `| ${escapeCell(event.id)} | ${escapeCell(event.title)} | ${escapeCell(event.status)} | ${escapeCell(event.date)} |`;
    text = upsertTableRow(text, {
      heading: 'خلاصهٔ تصمیم‌ها',
      headerLine: '| شناسه | عنوان | وضعیت | تاریخ |',
      separatorLine: '| --- | --- | --- | --- |',
      id: event.id,
      idPattern: new RegExp(`^${event.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      row,
    });
    text = appendDecisionSection(text, event);
  } else if (event.type === 'session') {
    text = appendSessionEntry(text, event);
  }
  if (!opts.dryRun) writeText(file, text);
  return { type: event.type, file: relPosix(root, file), scope: opts.scope || event.scope || (docsDir.includes(`${path.sep}project`) ? 'project' : 'framework') };
}

function eventFromArgs(args) {
  const type = typeof args.type === 'string' ? args.type : '';
  const base = { type, date: typeof args.date === 'string' ? args.date : undefined, scope: typeof args.scope === 'string' ? args.scope : undefined };
  if (type === 'change') {
    return { ...base, kind: args.kind, summary: args.summary };
  }
  if (type === 'task') {
    return { ...base, id: args.id, title: args.title, status: args.status, evidence: args.evidence };
  }
  if (type === 'decision') {
    return {
      ...base,
      id: args.id,
      title: args.title,
      status: args.status,
      context: args.context,
      decision: args.decision,
      consequences: args.consequences,
      evidence: args.evidence,
    };
  }
  if (type === 'session') {
    return { ...base, title: args.title, summary: args.summary, next: args.next, gate: args.gate };
  }
  return base;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const args = parseArgs();
  const root = resolveRoot(args.root);
  if (args.help || (!args.file && !args.type)) {
    console.log(`Usage:
  node scripts/update-docs.mjs --type change --kind Added --summary "…"
  node scripts/update-docs.mjs --type task --id T-01 --title "…" --status OPEN --evidence "…"
  node scripts/update-docs.mjs --type decision --id ADR-001 --title "…" --context "…" --decision "…" --consequences "…" --evidence "…"
  node scripts/update-docs.mjs --type session --summary "…" --next "…" [--title "…"] [--gate "…"]
  node scripts/update-docs.mjs --file events.json
  Common: [--scope framework|project] [--root DIR] [--json] [--dry-run]

Default target: docs/project/* in a private-project repo (if docs/project exists), otherwise docs/*.
Events JSON may be an array or { "events": [ … ] }.
Exit codes: ${args.help ? '0 help' : '1 usage error'}; 0 applied successfully.`);
    process.exit(args.help ? 0 : 1);
  }
  try {
    let events;
    if (args.file) {
      const eventsPath = path.resolve(process.cwd(), String(args.file));
      const parsed = readJsonIfExists(eventsPath);
      if (!parsed) throw new Error(`Events file not found: ${eventsPath}`);
      events = Array.isArray(parsed) ? parsed : Array.isArray(parsed.events) ? parsed.events : [parsed];
    } else {
      events = [eventFromArgs(args)];
    }
    const results = [];
    for (const ev of events) {
      if (args.scope && !ev.scope) ev.scope = args.scope;
      results.push(applyEvent(root, ev, { scope: args.scope, dryRun: Boolean(args['dry-run']) }));
    }
    if (args.json) {
      console.log(JSON.stringify({ applied: results.length, dryRun: Boolean(args['dry-run']), results }, null, 2));
    } else {
      for (const r of results) {
        console.log(`[docs] ${args['dry-run'] ? 'would update' : 'updated'} ${r.file} (${r.type})`);
      }
    }
  } catch (err) {
    console.error(`[docs] ${err.message}`);
    process.exit(1);
  }
}
