#!/usr/bin/env node
// Token-efficient context selector: prints the L1+L2 context for the current task and a compact state summary.
import fs from 'node:fs';
import path from 'node:path';
import {
  parseArgs,
  readFrameworkMode,
  readJsonIfExists,
  resolveRoot,
  toPosix,
} from './lib/framework.mjs';
import { inspectGit } from './lib/git-sync.mjs';

const TASK_MAP = {
  intake: {
    title: 'کشف نیازمندی‌ها و ورودی مشتری',
    docs: ['docs/ONBOARDING.md', 'docs/CLIENT_INPUT.md', 'templates/client-intake/README.md'],
    commands: ['node scripts/onboard.mjs', 'node scripts/questionnaire.mjs', 'node scripts/discover.mjs'],
  },
  design: {
    title: 'طراحی تجربه/رابط و تصمیم‌های بصری',
    docs: ['docs/WORKFLOW.md', 'docs/DESIGN_SYSTEM.md', 'docs/DESIGN_QA.md'],
    commands: ['node scripts/context.mjs --task design', 'node qa/scripts/design-system-audit.mjs'],
  },
  elementor: {
    title: 'پیاده‌سازی المنتور (فقط پروژه‌های دارای المنتور فعال)',
    docs: ['docs/ELEMENTOR_ARCHITECTURE.md', 'docs/WORKFLOW.md'],
    commands: ['node qa/scripts/elementor-structural-diff.mjs --help'],
  },
  qa: {
    title: 'بازبینی و گیت‌های کیفیت',
    docs: ['docs/DESIGN_QA.md', 'docs/WORKFLOW.md'],
    commands: [
      'node qa/scripts/design-audit.mjs',
      'node qa/scripts/design-system-audit.mjs',
      'node qa/scripts/axe-audit.mjs',
      'node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs',
      'node qa/scripts/gate.mjs',
    ],
  },
  review: {
    title: 'بازبینی مستقل و ثبت شواهد',
    docs: ['docs/DESIGN_QA.md', 'docs/TEAM_RULES.md', 'qa/review.template.json'],
    commands: ['node qa/scripts/gate.mjs', 'node qa/scripts/screenshot.mjs'],
  },
  sync: {
    title: 'همگام‌سازی امن GitHub و مرز عمومی/خصوصی',
    docs: ['docs/GITHUB_SYNC.md', 'SECURITY.md'],
    commands: ['node scripts/sync.mjs', 'node scripts/check-secrets.mjs', 'node scripts/sync.mjs --auto'],
  },
  dev: {
    title: 'توسعهٔ زیرساخت چارچوب و ابزارها',
    docs: ['CONTRIBUTING.md', 'SECURITY.md', 'scripts/README.md', 'docs/WORKFLOW.md'],
    commands: ['npm test', 'node --test scripts/tests/framework.test.mjs'],
  },
  handoff: {
    title: 'تحویل نشست و به‌روزرسانی مستندات',
    docs: ['docs/HANDOFF.md', 'docs/TEAM_SYNC.md', 'docs/DECISIONS.md'],
    commands: [
      'node scripts/update-docs.mjs --type session --summary "…" --next "…"',
      'node scripts/onboard.mjs --offline',
    ],
  },
};

const TASK_ALIASES = {
  onboard: 'intake',
  onboarding: 'intake',
  client: 'intake',
  github: 'sync',
  git: 'sync',
  element: 'elementor',
  testing: 'qa',
  handoff: 'handoff',
};

const LEVEL3 = [
  'docs/DECISIONS.md',
  'docs/CHANGELOG.md',
  'docs/ROADMAP.md',
  'docs/SKILLS.md',
  'qa/reports/*.json',
  'workspace/readiness-report.json',
  'workspace/asset-index.json',
];

function taskInfo(taskArg) {
  const key = TASK_ALIASES[String(taskArg || '').toLowerCase()] || String(taskArg || '').toLowerCase();
  return { key, info: TASK_MAP[key] || null };
}

function fileInfo(root, rel) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return { path: rel, exists: false, bytes: null };
  try {
    const stat = fs.statSync(abs);
    return { path: rel, exists: true, bytes: stat.isFile() ? stat.size : null, directory: stat.isDirectory() };
  } catch {
    return { path: rel, exists: false, bytes: null };
  }
}

function readReadinessSummary(root) {
  const file = path.join(root, 'workspace', 'readiness-report.json');
  const report = readJsonIfExists(file);
  if (!report) return { exists: false };
  return {
    exists: true,
    generatedAt: report.generatedAt,
    readiness: report.readiness,
    identity: report.identity,
    unanswered: report.questionnaire?.summary?.unanswered ?? null,
    criticalUnanswered: report.questionnaire?.summary?.criticalUnanswered ?? null,
    mandatoryUnanswered: report.questionnaire?.summary?.mandatoryUnanswered ?? null,
    nextQuestionIds: (report.questionnaire?.nextQuestions || []).map((q) => q.id),
    sync: report.sync?.status || null,
  };
}

function stateSummary(root, mode) {
  const git = inspectGit(root);
  const projectMode = mode === 'private-project';
  return {
    git: {
      isRepo: git.isRepo,
      branch: git.branch || null,
      hasCommits: Boolean(git.hasCommits),
      dirty: Boolean(git.dirty),
      remotes: (git.remotes || []).map((r) => ({ name: r.name, url: r.url })),
      ahead: git.ahead ?? null,
      behind: git.behind ?? null,
    },
    readiness: readReadinessSummary(root),
    projectDocsPresent: fs.existsSync(path.join(root, 'docs', 'project', 'PROJECT_STATUS.md')),
    usesProjectDocs: projectMode && fs.existsSync(path.join(root, 'docs', 'project')),
    modeFile: toPosix('.framework-mode'),
  };
}

const args = parseArgs();
const root = resolveRoot(args.root);
if (args.help) {
  console.log(`Usage: node scripts/context.mjs --task <task> [--json] [--root DIR]
       node scripts/context.mjs --list [--json]

Progressive context loading: always read L1, read only the requested task's L2 files,
and open L3 detailed/historical files only when needed.
Tasks: ${Object.keys(TASK_MAP).join(', ')} (aliases: onboard, github, client, testing)
Exit codes: 0 shown; 1 unknown task.`);
  process.exit(0);
}

if (args.list) {
  const tasks = Object.entries(TASK_MAP).map(([key, value]) => ({
    key,
    title: value.title,
    l2: [...value.docs],
  }));
  if (args.json) {
    console.log(JSON.stringify({ mode: readFrameworkMode(root), l1: ['AGENTS.md', 'docs/START.md', 'docs/CONTEXT_INDEX.md'], tasks, l3: LEVEL3 }, null, 2));
  } else {
    for (const t of tasks) console.log(`- ${t.key}: ${t.title} → ${t.l2.join(', ')}`);
  }
  process.exit(0);
}

const requested = typeof args.task === 'string' ? args.task : 'intake';
const { key, info } = taskInfo(requested);
if (!info) {
  console.error(`[context] Unknown task "${requested}". Use --list to see available tasks.`);
  process.exit(1);
}

const mode = readFrameworkMode(root);
const projectDocs = mode === 'private-project' && fs.existsSync(path.join(root, 'docs', 'project'));
const l1 = [
  { path: 'AGENTS.md', reason: 'قواعد سخت و حلقهٔ کاری' },
  { path: 'docs/CONTEXT_INDEX.md', reason: 'نقشهٔ بارگذاری تدریجی و توکن' },
  ...(projectDocs
    ? [
        { path: 'docs/project/PROJECT_STATUS.md', reason: 'وضعیت واقعی پروژه' },
        { path: 'docs/project/HANDOFF.md', reason: 'تحویل نشست' },
      ]
    : [{ path: 'docs/START.md', reason: 'شروع سریع چارچوب' }]),
];
const l2 = info.docs.map((rel) => {
  const target = projectDocs && (rel === 'docs/HANDOFF.md' || rel === 'docs/TEAM_SYNC.md' || rel === 'docs/DECISIONS.md')
    ? path.join('docs', 'project', path.basename(rel))
    : rel;
  return fileInfo(root, target);
});

const result = {
  task: key,
  title: info.title,
  mode,
  l1: l1.map((item) => ({ ...item, ...fileInfo(root, item.path) })),
  l2,
  l3: LEVEL3,
  commands: info.commands,
  state: stateSummary(root, mode),
  tokenPolicy: 'L1 همیشه کوتاه؛ L2 فقط اسناد همین وظیفه؛ L3 (تصمیم‌ها/تاریخچه/گزارش‌های کامل) فقط در صورت نیاز.',
};

if (args.json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

console.log(`[context] task=${result.task} (${result.title}) | mode=${mode}`);
console.log('L1 (always):');
for (const f of result.l1) console.log(`  ${f.exists ? '✓' : '—'} ${f.path} — ${f.reason}`);
console.log('L2 (this task only):');
for (const f of result.l2) console.log(`  ${f.exists ? '✓' : '—'} ${f.path}${f.bytes !== null ? ` (${f.bytes} B)` : ''}`);
console.log('L3 (open only if needed): ' + LEVEL3.join(' · '));
console.log('Commands: ' + info.commands.join(' | '));
const s = result.state;
console.log(
  `State: git=${s.git.isRepo ? `${s.git.branch || 'detached'}${s.git.hasCommits ? '' : ' (no commits)'}${s.git.dirty ? ' dirty' : ''}` : 'none'} remotes=${s.git.remotes.length} readiness=${s.readiness.exists ? `${s.readiness.readiness} (${s.readiness.generatedAt})` : 'no report yet'}`,
);
if (s.readiness.exists && s.readiness.nextQuestionIds?.length) {
  console.log(`Next question ids: ${s.readiness.nextQuestionIds.join(', ')}`);
}
