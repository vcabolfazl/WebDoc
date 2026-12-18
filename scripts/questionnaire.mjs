#!/usr/bin/env node
// Adaptive questionnaire CLI: show selected questions and/or record answers without asking irrelevant ones.
import fs from 'node:fs';
import path from 'node:path';
import { listArg, parseArgs, resolveRoot, writeJson } from './lib/framework.mjs';
import {
  clearAnswer,
  loadProfile,
  loadQuestionnaire,
  profilePath,
  renderQuestionsMarkdown,
  selectQuestions,
  setAnswer,
  summaryOf,
} from './lib/questionnaire.mjs';

function fail(message, code = 1) {
  console.error(`[questionnaire] ${message}`);
  process.exit(code);
}

const args = parseArgs();
const root = resolveRoot(args.root);
if (args.help) {
  console.log(`Usage:
  node scripts/questionnaire.mjs [--json] [--all] [--status]
  node scripts/questionnaire.mjs --set A2=corporate --set H1=search,filtering [--source client-input]
  node scripts/questionnaire.mjs --clear A2 --clear H1

Options:
  --set ID=VALUE     Record an answer (repeatable; choice/multi values must match options).
  --clear ID         Remove an answer (repeatable).
  --source LABEL     Provenance label stored in answersMeta (default: client-input).
  --json             Machine-readable output.
  --all              Include answered questions; unanswered stay visible in the text output.
  --status           Print only counts.
  --section CODE     Limit the text output to one section (A-K).
  --init-profile     Create an empty profile even when no answers are changed.
  --root DIR         Repository root (default: current framework checkout).
  --help             Show this help.

Exit codes: 0 shown/saved; 1 invalid usage/value.`);
  process.exit(0);
}

const source = typeof args.source === 'string' ? args.source : 'client-input';
let questionnaire;
let profile;
try {
  questionnaire = loadQuestionnaire(root);
  profile = loadProfile(root);
} catch (err) {
  fail(err.message);
}

let wrote = false;
const sets = listArg(args.set);
const clears = listArg(args.clear);
const byId = new Map(questionnaire.questions.map((q) => [q.id, q]));

try {
  for (const item of sets) {
    const eq = String(item).indexOf('=');
    if (eq <= 0) throw new Error(`Invalid --set "${item}". Expected ID=VALUE.`);
    const id = String(item).slice(0, eq).trim();
    const value = String(item).slice(eq + 1);
    const question = byId.get(id);
    if (!question) throw new Error(`Unknown question id "${id}".`);
    setAnswer(profile, question, value, { source });
    wrote = true;
  }
  for (const id of clears) {
    if (!byId.has(id)) throw new Error(`Unknown question id "${id}".`);
    clearAnswer(profile, id);
    wrote = true;
  }
  if (args['init-profile'] && !fs.existsSync(profilePath(root))) wrote = true;
  if (wrote) {
    fs.mkdirSync(path.dirname(profilePath(root)), { recursive: true });
    writeJson(profilePath(root), profile);
  }
} catch (err) {
  fail(err.message);
}

const selection = selectQuestions(questionnaire, profile);
const summary = summaryOf(selection);
const result = {
  profilePath: 'client-input/project-profile.json',
  wrote,
  summary,
  next: selection.unanswered,
  answered: selection.answered.map((q) => ({ id: q.id, answer: q.answer })),
};

if (args.json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

if (args.status) {
  console.log(
    `[questionnaire] active=${summary.active} answered=${summary.answered} unanswered=${summary.unanswered} mandatory=${summary.mandatoryUnanswered} critical=${summary.criticalUnanswered}`,
  );
  process.exit(0);
}

const lines = [];
if (wrote) lines.push('پروفایل پروژه به‌روزرسانی شد: `client-input/project-profile.json`', '');
lines.push(
  `پرسش‌های فعال: ${summary.active} — پاسخ‌داده‌شده: ${summary.answered} — بی‌پاسخ: ${summary.unanswered} (الزامی: ${summary.mandatoryUnanswered}، حیاتی: ${summary.criticalUnanswered})`,
  '',
);

if (args.all) {
  lines.push('### پرسش‌های فعال', '');
  const ordered = [];
  for (const q of questionnaire.questions) {
    const entry = selection.active.find((a) => a.id === q.id);
    if (entry) ordered.push(entry);
  }
  for (const q of ordered) {
    const status = q.answered ? `پاسخ: ${Array.isArray(q.answer) ? q.answer.join(', ') : q.answer}` : 'بی‌پاسخ';
    lines.push(`- **${q.id}** (${status}) — ${q.text}`);
  }
  lines.push('', '### پرسش‌های فعالِ بی‌پاسخ', '');
  let toRender = selection.unanswered;
  if (args.section && typeof args.section === 'string') {
    toRender = toRender.filter((q) => q.section === String(args.section));
  }
  lines.push(renderQuestionsMarkdown(toRender, questionnaire));
} else {
  let toRender = selection.unanswered;
  if (args.section && typeof args.section === 'string') {
    toRender = toRender.filter((q) => q.section === String(args.section));
  }
  lines.push(renderQuestionsMarkdown(toRender, questionnaire));
}

console.log(lines.join('\n').replace(/\n{3,}/g, '\n\n'));
