// Startup discovery/readiness helpers for the adaptive onboarding workflow.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  SOURCE_ROOT,
  copyFileIfMissing,
  ensureDir,
  findExecutable,
  isoNow,
  readFrameworkMode,
  readJsonIfExists,
  relPosix,
  run,
  walkFiles,
  writeJson,
  writeText,
} from './framework.mjs';
import { discoverClientInput } from './discovery.mjs';
import { inspectGit, safeSync } from './git-sync.mjs';
import { scanRepository } from '../check-secrets.mjs';
import {
  loadProfile,
  loadQuestionnaire,
  selectQuestions,
  summaryOf,
} from './questionnaire.mjs';

const TEMPLATE_SKIP = new Set([
  'README.md',
  'questionnaire.json',
  'project-profile.template.json',
]);

const TOOL_SPECS = [
  { name: 'git', args: ['--version'] },
  { name: 'npm', args: ['--version'] },
  { name: 'python', args: ['--version'] },
  { name: 'php', args: ['--version'] },
  { name: 'composer', args: ['--version'] },
  { name: 'wp', args: ['--version'] },
  { name: 'docker', args: ['--version'] },
  { name: 'gh', args: ['--version'] },
];

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
  process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

export function findChrome() {
  const fromEnv = process.env.CHROME_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore invalid candidate
    }
  }
  for (const name of ['chrome', 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const found = findExecutable(name);
    if (found) return found;
  }
  return null;
}

function firstVersionLine(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean) || '';
}

/** Detect only tools that actually exist; never installs/downloads anything. */
export function gatherEnvironment() {
  const tools = [];
  for (const spec of TOOL_SPECS) {
    const bin = findExecutable(spec.name);
    if (!bin) {
      tools.push({ name: spec.name, available: false, version: null });
      continue;
    }
    const res = run(bin, spec.args, { timeout: 8000 });
    tools.push({
      name: spec.name,
      available: true,
      version: firstVersionLine(res.stdout || res.stderr).slice(0, 160) || null,
    });
  }
  const chrome = findChrome();
  tools.push({ name: 'chrome', available: Boolean(chrome), version: chrome ? 'installed (local, not downloaded)' : null });
  return {
    platform: process.platform,
    arch: process.arch,
    osRelease: os.release(),
    node: process.version,
    tools,
  };
}

export function gatherQaState(root) {
  const scriptsDir = path.join(root, 'qa', 'scripts');
  const scripts = fs.existsSync(scriptsDir)
    ? fs.readdirSync(scriptsDir).filter((f) => f.endsWith('.mjs')).sort()
    : [];
  const reportsDir = path.join(root, 'qa', 'reports');
  const reports = fs.existsSync(reportsDir)
    ? fs.readdirSync(reportsDir).filter((f) => f.endsWith('.json')).sort()
    : [];
  return {
    toolkitScripts: scripts.length,
    reports,
    dependenciesInstalled: fs.existsSync(path.join(root, 'qa', 'node_modules', 'axe-core')) &&
      fs.existsSync(path.join(root, 'qa', 'node_modules', 'playwright-core')),
  };
}

export function listLocalSkills(root) {
  const dir = path.join(root, 'skills');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.name !== 'README.md' && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
}

/** Copy blank intake templates into client-input without ever overwriting existing files. */
export function materializeIntakeTemplates(root = SOURCE_ROOT) {
  const sourceDir = path.join(root, 'templates', 'client-intake');
  const targetDir = path.join(root, 'client-input');
  const materialized = [];
  const skippedExisting = [];
  if (!fs.existsSync(sourceDir)) return { materialized, skippedExisting };

  for (const rel of walkFiles(sourceDir)) {
    const parts = rel.split('/');
    if (parts.length === 1 && TEMPLATE_SKIP.has(rel)) continue;
    if (parts.length === 1) continue; // README/questionnaire/profile template at root
    if (parts[parts.length - 1] === '.gitkeep') continue;
    if (parts.some((p) => p.startsWith('_'))) continue;
    const src = path.join(sourceDir, rel);
    const dst = path.join(targetDir, rel);
    if (fs.existsSync(dst)) {
      skippedExisting.push(relPosix(root, dst));
      continue;
    }
    const copied = copyFileIfMissing(src, dst);
    if (copied) materialized.push(relPosix(root, dst));
  }

  const profileFile = path.join(targetDir, 'project-profile.json');
  if (!fs.existsSync(profileFile)) {
    const tpl = readJsonIfExists(path.join(sourceDir, 'project-profile.template.json'));
    if (tpl) {
      writeJson(profileFile, tpl);
      materialized.push(relPosix(root, profileFile));
    }
  } else {
    skippedExisting.push(relPosix(root, profileFile));
  }
  return { materialized, skippedExisting };
}

/** Existing client materials = files that differ from blank templates or have no template counterpart. */
export function existingClientFiles(root, discovery) {
  const templateDir = path.join(root, 'templates', 'client-intake');
  const result = [];
  for (const f of discovery.files) {
    if (f.relativePath === 'project-profile.json') continue;
    if (f.relativePath.split('/').some((p) => p.startsWith('.'))) continue;
    const templateFile = path.join(templateDir, f.relativePath);
    let isUntouchedTemplate = false;
    if (fs.existsSync(templateFile)) {
      try {
        const src = fs.readFileSync(templateFile);
        const dst = fs.readFileSync(path.join(root, f.path));
        isUntouchedTemplate = src.equals(dst);
      } catch {
        isUntouchedTemplate = false;
      }
    }
    if (!isUntouchedTemplate) result.push(f.path);
  }
  return result;
}

function sectionPriority(section) {
  if (section.critical > 0) return 'blocked';
  if (section.mandatory > 0) return 'missing-mandatory';
  if (section.unanswered > 0) return 'partial';
  if (section.active === 0) return 'not-applicable';
  return 'complete';
}

export function auditSections(selection, questionnaire) {
  const sections = [];
  for (const code of Object.keys(questionnaire.sections || {})) {
    const active = selection.active.filter((q) => q.section === code);
    if (!active.length) {
      sections.push({
        section: code,
        title: questionnaire.sections[code],
        active: 0,
        answered: 0,
        unanswered: 0,
        mandatory: 0,
        critical: 0,
        status: 'not-applicable',
      });
      continue;
    }
    const unanswered = active.filter((q) => !q.answered);
    const entry = {
      section: code,
      title: questionnaire.sections[code],
      active: active.length,
      answered: active.length - unanswered.length,
      unanswered: unanswered.length,
      mandatory: unanswered.filter((q) => q.priority === 'mandatory').length,
      critical: unanswered.filter((q) => q.critical).length,
    };
    entry.status = sectionPriority(entry);
    sections.push(entry);
  }
  return sections;
}

const ACTIVE_STATUSES = new Set(['OPEN', 'IN PROGRESS', 'BLOCKED', 'NOT VERIFIED']);

export function parseTasks(root, mode) {
  const candidates = [
    mode === 'private-project' ? path.join(root, 'docs', 'project', 'TASKS.md') : null,
    path.join(root, 'docs', 'TASKS.md'),
  ].filter(Boolean);
  const source = candidates.find((file) => fs.existsSync(file));
  if (!source) return { source: null, active: [], total: 0 };
  const lines = fs.readFileSync(source, 'utf8').split(/\r?\n/);
  const tasks = [];
  for (const line of lines) {
    if (!/^\|\s*[A-Za-z]+-\d+\s*\|/.test(line)) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    const id = cells[0];
    const statusCell = cells.find((c) => /^`?(DONE|OPEN|IN PROGRESS|BLOCKED|NOT VERIFIED)`?$/i.test(c));
    const status = statusCell ? statusCell.replace(/`/g, '').toUpperCase() : 'UNKNOWN';
    const evidence = cells[cells.length - 1] || '';
    const title = cells[1] || '';
    tasks.push({ id, title, status, evidence: evidence.slice(0, 240) });
  }
  return {
    source: relPosix(root, source),
    total: tasks.length,
    active: tasks.filter((t) => ACTIVE_STATUSES.has(t.status)),
  };
}

function questionView(q) {
  return {
    id: q.id,
    section: q.section,
    priority: q.priority,
    critical: q.critical,
    answeredBy: q.answeredBy,
    text: q.text,
    type: q.type,
    options: q.options?.map((o) => ({ value: o.value, label: o.label })),
  };
}

function publishableQuestion(q) {
  // Do not dump large option lists into human reports; the CLI shows them on demand.
  return {
    id: q.id,
    section: q.section,
    priority: q.priority,
    critical: q.critical,
    answeredBy: q.answeredBy,
    text: q.text,
  };
}

export function buildReadiness(root, opts = {}) {
  const mode = readFrameworkMode(root);
  const generatedAt = isoNow();
  const templates = opts.noTemplates
    ? { materialized: [], skippedExisting: [] }
    : materializeIntakeTemplates(root);
  const profile = loadProfile(root);
  const questionnaire = loadQuestionnaire(root);
  const selection = selectQuestions(questionnaire, profile);
  const summary = summaryOf(selection);
  const sections = auditSections(selection, questionnaire);
  const discovery = discoverClientInput(root);
  const existing = existingClientFiles(root, discovery);
  const git = inspectGit(root);
  let sync;
  if (opts.offline) {
    sync = { state: 'skipped-offline', status: 'NOT VERIFIED', fetched: false, pulled: false, message: 'حالت آفلاین فعال است؛ همگام‌سازی GitHub بررسی نشد.' };
  } else {
    sync = safeSync(root, { fetch: true, pull: true, offline: false, timeout: 20000 }).sync;
  }
  const environment = gatherEnvironment();
  const qa = gatherQaState(root);
  const localSkills = listLocalSkills(root);
  const tasks = parseTasks(root, mode);
  const secretScan = scanRepository(root);

  const unanswered = selection.unanswered;
  const critical = unanswered.filter((q) => q.critical);
  const mandatory = unanswered.filter((q) => q.priority === 'mandatory' && !q.critical);
  const conditionalClient = unanswered.filter((q) => !q.critical && q.priority === 'conditional' && q.answeredBy !== 'agent');
  const optionalClient = unanswered.filter((q) => !q.critical && q.priority === 'optional');
  const agentDiscoverable = unanswered.filter((q) => q.answeredBy === 'agent');
  const blocking = critical.length > 0 || mandatory.length > 0;
  const assumptions = profile.knowledge?.assumptions || [];
  let readiness = 'READY';
  if (blocking) readiness = 'BLOCKED';
  else if (unanswered.length > 0 || assumptions.length > 0) readiness = 'READY WITH ASSUMPTIONS';
  if (mode === 'public-master' && existing.length > 0) readiness = 'BLOCKED';

  const identity =
    git.isRepo && (git.hasCommits || summary.answered > 0 || existing.length > 0)
      ? 'continuation'
      : summary.answered > 0 || existing.length > 0
        ? 'continuation'
        : 'new';

  const risks = [];
  const dependencies = [];
  if (mode === 'public-master') {
    risks.push({
      severity: 'info',
      code: 'PUBLIC_MASTER_MODE',
      message: 'این مخزن عمومی چارچوب است؛ داده‌های واقعی مشتری را اینجا نگه ندارید. برای هر پروژهٔ مشتری با scripts/init-project.mjs یک مخزن خصوصی جدا بسازید.',
    });
    if (existing.length > 0) {
      risks.push({
        severity: 'high',
        code: 'CLIENT_FILES_IN_PUBLIC_MASTER',
        message: `${existing.length} فایل ورودی مشتری در چک‌اوت public-master دیده شد؛ این فایل‌ها git-ignore هستند اما باید به مخزن خصوصی پروژه منتقل شوند و هرگز force-add نشوند.`,
      });
    }
  }
  if (secretScan.findings.length > 0) {
    risks.push({
      severity: 'high',
      code: 'SECRET_SCAN_FINDINGS',
      message: `${secretScan.findings.length} یافتهٔ حساس/مرزی در اسکن امنیتی وجود دارد؛ پیش از commit یا push باید رفع شود.`,
    });
  }
  if (!git.isRepo) {
    dependencies.push({ code: 'GIT_INIT', message: 'پوشهٔ جاری مخزن git نیست؛ همگام‌سازی و کنترل نسخه ممکن نیست.' });
  } else if (!git.primaryRemote) {
    dependencies.push({
      code: 'GIT_REMOTE',
      message: 'هیچ remote تنظیم نشده؛ همگام‌سازی GitHub ممکن نیست و وضعیت آن NOT VERIFIED است.',
    });
  } else if (sync.status !== 'SYNCED') {
    dependencies.push({ code: 'GIT_SYNC', message: `همگام‌سازی GitHub: ${sync.status} — ${sync.message}` });
  }
  const toolAvailable = (name) => environment.tools.find((t) => t.name === name)?.available;
  if (profile.stack?.cms === 'wordpress') {
    if (!toolAvailable('php') || !toolAvailable('wp')) {
      dependencies.push({
        code: 'WORDPRESS_TOOLING',
        message: 'پشتهٔ وردپرس انتخاب/کشف شده اما PHP یا WP-CLI در این محیط موجود نیست؛ پیاده‌سازی/آزمون محلی محدود است.',
      });
    }
    if (!profile.stack?.accessMethod) {
      dependencies.push({
        code: 'WORDPRESS_ACCESS',
        message: 'روش دسترسی امن به سایت وردپرس/المنتور ثبت نشده؛ برای تأیید ویرایش‌پذیری روی سایت واقعی لازم است.',
      });
    }
  }
  if (profile.stack?.pageBuilder === 'elementor' && toolAvailable('php') === false) {
    dependencies.push({
      code: 'ELEMENTOR_ENV',
      message: 'قوانین المنتور فقط برای پروژه‌های دارای المنتور فعال‌اند؛ محیط محلی وردپرس/المنتور آماده نیست.',
    });
  }
  const chromeAvailable = toolAvailable('chrome');
  if (!chromeAvailable && qa.toolkitScripts > 0) {
    dependencies.push({
      code: 'CHROME_MISSING',
      message: 'مرورگر محلی برای اجرای QA بصری پیدا نشد؛ دانلود خودکار مجاز نیست؛ CHROME_PATH را تنظیم کنید.',
    });
  }
  if (!fs.existsSync(path.join(root, 'LICENSE'))) {
    dependencies.push({
      code: 'LICENSE_UNDECIDED',
      message: 'فایل مجوز نرم‌افزاری وجود ندارد؛ انتخاب مجوز تصمیم مالک است و نباید حدس زده شود.',
    });
  }
  if (localSkills.length === 0) {
    dependencies.push({
      code: 'NO_LOCAL_SKILLS',
      message: 'هیچ Skill محلی نصب/تأیید نشده؛ مهارت‌های بیرونی فقط پس از نصب و راستی‌آزمایی قابل ادعا هستند.',
    });
  }
  for (const note of assumptions) {
    risks.push({ severity: 'assumption', code: 'RECORDED_ASSUMPTION', message: String(note) });
  }

  const report = {
    schemaVersion: 1,
    generatedAt,
    mode,
    readiness,
    exitCode: readiness === 'BLOCKED' ? 2 : 0,
    identity,
    templates,
    project: {
      name: profile.project?.name || '',
      type: profile.project?.type || '',
      languages: profile.project?.languages || [],
      direction: profile.project?.direction || '',
      stack: profile.stack || {},
      brand: profile.brand || {},
      features: profile.features || [],
      answersCount: Object.keys(profile.answers || {}).length,
    },
    questionnaire: {
      summary,
      critical: critical.map(publishableQuestion),
      mandatory: mandatory.map(publishableQuestion),
      conditionalClient: conditionalClient.map(publishableQuestion),
      optionalClientCount: optionalClient.length,
      optionalClient: optionalClient.slice(0, 12).map(publishableQuestion),
      agentDiscoverable: agentDiscoverable.map(publishableQuestion),
      nextQuestions: [...critical, ...mandatory, ...conditionalClient].map(questionView),
    },
    sectionAudit: sections,
    clientInput: {
      totalFiles: discovery.totalFiles,
      totalBytes: discovery.totalBytes,
      existingFiles: existing,
      byGroup: discovery.byGroup,
      warnings: discovery.warnings,
      assetIndex: {
        json: 'workspace/asset-index.json',
        markdown: 'workspace/asset-index.md',
        upToDate: fs.existsSync(path.join(root, 'workspace', 'asset-index.json')),
      },
    },
    git: {
      isRepo: git.isRepo,
      branch: git.branch || null,
      hasCommits: Boolean(git.hasCommits),
      dirty: Boolean(git.dirty),
      remotes: git.remotes || [],
      upstream: git.upstream || null,
      ahead: git.ahead ?? null,
      behind: git.behind ?? null,
      lastCommit: git.lastCommit || null,
    },
    sync,
    environment,
    qa,
    localSkills,
    tasks,
    knowledge: profile.knowledge || {},
    risks,
    dependencies,
    nextSteps: [
      'پاسخ پرسش‌های حیاتی/الزامی بی‌پاسخ را با `node scripts/questionnaire.mjs --set ID=VALUE` ثبت کنید (یا مشتری فایل‌ها را در client-input بگذارد).',
      'پس از افزودن فایل‌ها: `node scripts/discover.mjs` و سپس `node scripts/onboard.mjs` را دوباره اجرا کنید.',
      'برای همگام‌سازی امن GitHub: `node scripts/sync.mjs --auto --json` (نیازمند remote و دسترسی تأییدشده).',
    ],
  };
  return report;
}

export function writeReadinessReport(root, report) {
  const dir = path.join(root, 'workspace');
  ensureDir(dir);
  const jsonPath = path.join(dir, 'readiness-report.json');
  const mdPath = path.join(dir, 'readiness-report.md');
  writeJson(jsonPath, report);
  writeText(mdPath, renderReadinessMarkdown(report));
  return {
    json: relPosix(root, jsonPath),
    markdown: relPosix(root, mdPath),
  };
}

function yesNo(value) {
  return value ? 'بله' : 'خیر';
}

function toolLine(tools) {
  return tools
    .map((t) => `${t.name}:${t.available ? '✓' : '—'}`)
    .join(' · ');
}

function questionLine(q) {
  return `- **${q.id}** [${q.priority === 'mandatory' ? 'الزامی' : q.priority === 'conditional' ? 'شرطی' : 'اختیاری'}${q.critical ? '، حیاتی' : ''}] — ${q.text}`;
}

export function renderReadinessMarkdown(report) {
  const lines = [];
  lines.push('# گزارش آمادگی و کشف پروژه', '');
  lines.push(
    `> تولید: ${report.generatedAt} | حالت مخزن: \`${report.mode}\` | نوع نشست: \`${report.identity}\` | آمادگی: **${report.readiness}**`,
    '',
  );
  lines.push('## خلاصهٔ اجرایی', '');
  lines.push(`- آمادگی شروع: **${report.readiness}**${report.exitCode === 2 ? ' (مسدود تا پاسخ پرسش‌های حیاتی/الزامی)' : ''}`);
  lines.push(
    `- پرسش‌های فعال: ${report.questionnaire.summary.active} | پاسخ‌داده‌شده: ${report.questionnaire.summary.answered} | بی‌پاسخ: ${report.questionnaire.summary.unanswered} (حیاتی: ${report.questionnaire.summary.criticalUnanswered}، الزامی: ${report.questionnaire.summary.mandatoryUnanswered})`,
  );
  lines.push(`- ورودی‌های مشتری: ${report.clientInput.totalFiles} فایل (${report.clientInput.existingFiles.length} غیرقالب)`);
  lines.push(`- Git: ${report.git.isRepo ? `شاخهٔ \`${report.git.branch || '(detached)'}\`، commit=${yesNo(report.git.hasCommits)}، تغییرات محلی=${yesNo(report.git.dirty)}` : 'مخزن نیست'}`);
  lines.push(`- همگام‌سازی GitHub: **${report.sync.status}** (${report.sync.state}) — ${report.sync.message}`);
  lines.push('');

  lines.push('## ۱) قالب‌ها و ورودی‌های مشتری', '');
  if (report.templates.materialized.length) {
    lines.push(`قالب‌های خالی ساخته‌شده (بدون بازنویسی): ${report.templates.materialized.map((p) => `\`${p}\``).join('، ')}`);
  } else {
    lines.push('قالب خالی جدیدی ساخته نشد؛ فایل‌های موجود دست‌نخورده ماندند.');
  }
  if (report.clientInput.existingFiles.length) {
    lines.push('', 'فایل‌های واقعی/تغییریافتهٔ مشتری:', '');
    for (const f of report.clientInput.existingFiles.slice(0, 40)) lines.push(`- \`${f}\``);
    if (report.clientInput.existingFiles.length > 40) lines.push(`- … و ${report.clientInput.existingFiles.length - 40} فایل دیگر`);
  } else {
    lines.push('', 'هنوز فایل واقعی مشتری ثبت نشده؛ فقط قالب‌های خالی/ساختار پوشه وجود دارد.');
  }
  if (report.clientInput.warnings.length) {
    lines.push('', 'هشدارهای فهرست‌سازی:');
    for (const w of report.clientInput.warnings.slice(0, 20)) lines.push(`- ${w}`);
  }
  lines.push('');

  lines.push('## ۲) اطلاعات ناقص و پرسش‌های بعدی', '');
  if (!report.questionnaire.nextQuestions.length) {
    lines.push('هیچ پرسش حیاتی، الزامی یا شرطیِ بی‌پاسخی برای مشتری وجود ندارد.');
  } else {
    lines.push('فقط پرسش‌های زیر نیاز به پاسخ مشتری دارند (اختیاری‌ها فعلاً پرسیده نمی‌شوند):', '');
    for (const q of report.questionnaire.critical) lines.push(questionLine(q));
    for (const q of report.questionnaire.mandatory) lines.push(questionLine(q));
    for (const q of report.questionnaire.conditionalClient) lines.push(questionLine(q));
    lines.push('', `پرسش‌های اختیاری بی‌پاسخ (فعلاً کنار گذاشته شده): ${report.questionnaire.optionalClientCount}`);
  }
  if (report.questionnaire.agentDiscoverable.length) {
    lines.push('', 'قابل کشف توسط عامل (از سایت/محیط، نه پرسش از مشتری):', '');
    for (const q of report.questionnaire.agentDiscoverable) lines.push(`- ${q.id} — ${q.text}`);
  }
  lines.push('');

  lines.push('## ۳) وضعیت بخش‌های پرسش‌نامه', '', '| بخش | عنوان | فعال | پاسخ | بی‌پاسخ | حیاتی | وضعیت |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const s of report.sectionAudit) {
    lines.push(`| ${s.section} | ${s.title} | ${s.active} | ${s.answered} | ${s.unanswered} | ${s.critical} | \`${s.status}\` |`);
  }
  lines.push('');

  lines.push('## ۴) محیط تأییدشده و ابزارها', '');
  lines.push(`- سیستم: ${report.environment.platform}/${report.environment.arch} — Node ${report.environment.node}`);
  lines.push(`- ابزارها: ${toolLine(report.environment.tools)}`);
  lines.push(`- QA toolkit: ${report.qa.toolkitScripts} اسکریپت، وابستگی‌ها=${yesNo(report.qa.dependenciesInstalled)}، گزارش‌ها: ${report.qa.reports.length ? report.qa.reports.map((r) => `\`${r}\``).join('، ') : 'هیچ'}`);
  lines.push(`- Skillهای محلی تأییدشده: ${report.localSkills.length ? report.localSkills.join('، ') : 'هیچ (مهارت بیرونی فقط پس از نصب واقعی قابل ادعاست)'}`);
  lines.push('');

  lines.push('## ۵) وضعیت GitHub و کارهای فعال', '');
  lines.push(`- Remoteها: ${report.git.remotes.length ? report.git.remotes.map((r) => `\`${r.name}\` → \`${r.url}\``).join('، ') : 'هیچ'}`);
  lines.push(`- آخرین commit: ${report.git.lastCommit ? `\`${report.git.lastCommit.hash}\` ${report.git.lastCommit.subject}` : 'هیچ'}`);
  if (report.tasks.source) {
    lines.push(`- کارهای فعال (${report.tasks.source}): ${report.tasks.active.length}`);
    for (const t of report.tasks.active.slice(0, 15)) lines.push(`  - \`${t.id}\` [${t.status}] ${t.title}`);
  } else {
    lines.push('- سند کارهای پروژه پیدا نشد.');
  }
  lines.push('');

  lines.push('## ۶) ریسک‌ها، فرض‌ها و وابستگی‌ها', '');
  if (!report.risks.length && !report.dependencies.length) lines.push('موردی ثبت نشده است.');
  for (const risk of report.risks) lines.push(`- ریسک [${risk.severity}] \`${risk.code}\`: ${risk.message}`);
  for (const dep of report.dependencies) lines.push(`- وابستگی \`${dep.code}\`: ${dep.message}`);
  if (report.knowledge?.assumptions?.length) {
    lines.push('', 'فرض‌های ثبت‌شده:', '');
    for (const a of report.knowledge.assumptions) lines.push(`- ${a}`);
  }
  if (report.knowledge?.unresolvedQuestions?.length) {
    lines.push('', 'پرسش‌های حل‌نشدهٔ ثبت‌شده:', '');
    for (const a of report.knowledge.unresolvedQuestions) lines.push(`- ${a}`);
  }
  lines.push('');

  lines.push('## ۷) قدم‌های بعدی', '');
  for (const step of report.nextSteps) lines.push(`1. ${step}`);
  lines.push('');
  return lines.join('\n');
}
