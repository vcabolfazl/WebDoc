import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  ensureDir,
  readJsonIfExists,
  writeJson,
  writeText,
} from '../lib/framework.mjs';
import {
  clearAnswer,
  loadProfile,
  loadQuestionnaire,
  profilePath,
  selectQuestions,
  setAnswer,
} from '../lib/questionnaire.mjs';
import { discoverClientInput, writeAssetIndex } from '../lib/discovery.mjs';
import { scanRepository, scanText } from '../check-secrets.mjs';
import { inspectGit, parseGithubRepo, pushCurrentBranch, safeSync } from '../lib/git-sync.mjs';
import { applyEvent } from '../update-docs.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REAL_ROOT = path.resolve(TESTS_DIR, '..', '..');
const IS_WIN = process.platform === 'win32';

// Built dynamically so this test file itself never contains literal credential patterns.
const SAMPLE_PASS = 'S3cr3t' + 'Value!';
const SAMPLE_KEY = 'AbCd1234' + 'EfGh5678';
const DQ = '"';
function assign(key, sep, value, quote = DQ) {
  return key + ' ' + sep + ' ' + quote + value + quote;
}

function mkTmp(prefix = 'wda-fw-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function cleanTmp(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // best effort cleanup
  }
}

function runNode(scriptRel, args, opts = {}) {
  const res = spawnSync(process.execPath, [path.join(REAL_ROOT, 'scripts', scriptRel), ...args], {
    cwd: opts.cwd || REAL_ROOT,
    encoding: 'utf8',
    timeout: opts.timeout ?? 60000,
    env: { ...process.env, ...(opts.env || {}) },
  });
  return {
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    json() {
      try {
        return JSON.parse(res.stdout);
      } catch {
        throw new Error(`Not JSON output (status=${res.status}): ${(res.stdout + res.stderr).slice(0, 500)}`);
      }
    },
  };
}

function gitCmd(cwd, args) {
  const res = spawnSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    timeout: 30000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: 'echo' },
  });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  }
  return (res.stdout || '').trim();
}

function gitInit(dir, bare = false) {
  ensureDir(dir);
  const args = bare ? ['init', '--bare'] : ['init'];
  gitCmd(dir, args);
  gitCmd(dir, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
  if (!bare) {
    gitCmd(dir, ['config', 'user.name', 'Framework Test']);
    gitCmd(dir, ['config', 'user.email', 'framework-test@example.invalid']);
  }
}

function commitFile(dir, rel, content, message) {
  const file = path.join(dir, rel);
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content, 'utf8');
  gitCmd(dir, ['add', rel]);
  gitCmd(dir, ['commit', '-m', message]);
  return gitCmd(dir, ['rev-parse', 'HEAD']);
}

function createFixture(opts = {}) {
  const mode = opts.mode || 'private-project';
  const root = mkTmp();
  fs.cpSync(path.join(REAL_ROOT, 'templates'), path.join(root, 'templates'), { recursive: true });
  fs.writeFileSync(path.join(root, '.framework-mode'), mode + '\n', 'utf8');
  ensureDir(path.join(root, 'client-input'));
  ensureDir(path.join(root, 'workspace'));
  ensureDir(path.join(root, 'docs'));
  if (mode === 'private-project') {
    fs.copyFileSync(path.join(REAL_ROOT, 'templates/modes/client-input.private.gitignore'), path.join(root, 'client-input/.gitignore'));
    fs.copyFileSync(path.join(REAL_ROOT, 'templates/modes/workspace.private.gitignore'), path.join(root, 'workspace/.gitignore'));
  } else {
    fs.writeFileSync(path.join(root, 'client-input/.gitignore'), '*\n!*/\n!.gitkeep\n!.gitignore\n!README.md\n', 'utf8');
    fs.writeFileSync(path.join(root, 'workspace/.gitignore'), '*\n!*/\n!.gitkeep\n!.gitignore\n!README.md\n', 'utf8');
  }
  // Structural skeleton folders only (no blank templates; onboarding materializes those).
  const dirs = [
    '00-PROJECT-BRIEF',
    '01-BRAND-IDENTITY/logo',
    '01-BRAND-IDENTITY/colors',
    '01-BRAND-IDENTITY/fonts',
    '02-CONTENT/website-copy',
    '02-CONTENT/products',
    '02-CONTENT/services',
    '02-CONTENT/articles',
    '02-CONTENT/documents',
    '03-VISUAL-ASSETS/images',
    '03-VISUAL-ASSETS/videos',
    '03-VISUAL-ASSETS/icons',
    '03-VISUAL-ASSETS/illustrations',
    '03-VISUAL-ASSETS/screenshots',
    '04-DESIGN-REFERENCES/screenshots',
    '04-DESIGN-REFERENCES/inspiration',
    '05-FUNCTIONAL-REQUIREMENTS',
    '06-TECHNICAL-INFORMATION',
    '07-SEO-AND-PERFORMANCE',
    '08-CLIENT-FEEDBACK',
    '09-ADDITIONAL-FILES',
  ];
  for (const d of dirs) {
    ensureDir(path.join(root, 'client-input', d));
  }
  const projDocs = path.join(root, 'docs', mode === 'private-project' ? 'project' : '');
  ensureDir(projDocs);
  for (const name of fs.readdirSync(path.join(REAL_ROOT, 'templates/project-documents'))) {
    if (!name.endsWith('.md')) continue;
    fs.copyFileSync(path.join(REAL_ROOT, 'templates/project-documents', name), path.join(projDocs, name));
  }
  if (opts.git) {
    gitInit(root);
    if (opts.commit) {
      // Commit all existing files so the working tree starts clean.
      gitCmd(root, ['add', '-A']);
      gitCmd(root, ['commit', '-m', 'chore: test fixture']);
    }
  }
  return root;
}

function writeClientFile(root, rel, content) {
  const file = path.join(root, 'client-input', rel);
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content, 'utf8');
  return file;
}

function chooseValue(question, prefs) {
  if (Object.prototype.hasOwnProperty.call(prefs, question.id)) return prefs[question.id];
  if (question.type === 'choice') return question.options[0].value;
  if (question.type === 'multi') return question.options[0].value;
  return 'پاسخ آزمایشی';
}

/** Answer every active unanswered question matching the predicate, handling newly activated questions. */
function answerQuestions(root, predicate, prefs = {}) {
  const questionnaire = loadQuestionnaire(root);
  let profile = loadProfile(root);
  const answeredNow = [];
  for (let guard = 0; guard < 200; guard++) {
    const selection = selectQuestions(questionnaire, profile);
    const target = selection.unanswered.find((q) => predicate(q));
    if (!target) break;
    const full = questionnaire.questions.find((q) => q.id === target.id);
    profile = setAnswer(profile, full, chooseValue(full, prefs), { source: 'test' });
    answeredNow.push(target.id);
  }
  writeJson(profilePath(root), profile);
  return { profile, answeredNow };
}

test('adaptive questionnaire: conditional questions activate only for relevant answers', () => {
  const questionnaire = loadQuestionnaire(REAL_ROOT);
  const byId = new Map(questionnaire.questions.map((q) => [q.id, q]));
  let profile = loadProfile(REAL_ROOT);

  let selection = selectQuestions(questionnaire, profile);
  const initialIds = new Set(selection.active.map((q) => q.id));
  assert.ok(initialIds.has('A1'));
  assert.ok(!initialIds.has('I4'), 'WordPress/Elementor questions must be inactive without stack answers');
  assert.ok(!initialIds.has('I6'), 'Elementor-only questions must be inactive by default');
  assert.ok(!initialIds.has('H4'), 'Cart/checkout questions must be inactive without commerce answers');

  profile = setAnswer(profile, byId.get('A2'), 'ecommerce', { source: 'test' });
  profile = setAnswer(profile, byId.get('H1'), 'cart,checkout', { source: 'test' });
  assert.equal(profile.project.type, 'ecommerce');
  assert.deepEqual(profile.features, ['cart', 'checkout']);
  selection = selectQuestions(questionnaire, profile);
  const commerceIds = new Set(selection.active.map((q) => q.id));
  assert.ok(commerceIds.has('H4'));
  assert.ok(commerceIds.has('H6'));
  assert.ok(commerceIds.has('C7'));
  assert.ok(!commerceIds.has('H5'), 'booking question must stay inactive');
  assert.ok(!commerceIds.has('H7'), 'third-party question must stay inactive');

  profile = setAnswer(profile, byId.get('I1'), 'redesign', { source: 'test' });
  profile = setAnswer(profile, byId.get('I2'), 'wordpress', { source: 'test' });
  assert.equal(profile.stack.cms, 'wordpress');
  assert.equal(profile.stack.pageBuilder, '');
  profile = setAnswer(profile, byId.get('I5b'), 'unknown', { source: 'test' });
  selection = selectQuestions(questionnaire, profile);
  let ids = new Set(selection.active.map((q) => q.id));
  assert.ok(ids.has('I4') && ids.has('I5') && ids.has('I5b') && ids.has('I7'));
  assert.ok(!ids.has('I6'), 'Elementor-only questions require pageBuilder=elementor exactly');

  profile = setAnswer(profile, byId.get('I5b'), 'elementor', { source: 'test' });
  selection = selectQuestions(questionnaire, profile);
  ids = new Set(selection.active.map((q) => q.id));
  assert.equal(profile.stack.pageBuilder, 'elementor');
  assert.ok(ids.has('I6'));
  assert.equal(selection.active.find((q) => q.id === 'I6').answeredBy, 'agent');
  assert.ok(!ids.has('I8'), 'non-WordPress framework questions must be inactive');

  profile = setAnswer(profile, byId.get('I5b'), 'gutenberg', { source: 'test' });
  selection = selectQuestions(questionnaire, profile);
  assert.ok(!new Set(selection.active.map((q) => q.id)).has('I6'));

  profile = setAnswer(profile, byId.get('I2'), 'nextjs', { source: 'test' });
  assert.equal(profile.stack.platform, 'nextjs');
  assert.equal(profile.stack.cms, '');
  assert.equal(profile.stack.framework, 'nextjs');
  assert.equal(profile.stack.pageBuilder, '');
  selection = selectQuestions(questionnaire, profile);
  ids = new Set(selection.active.map((q) => q.id));
  assert.ok(ids.has('I8'));
  assert.ok(!ids.has('I4') && !ids.has('I5') && !ids.has('I5b') && !ids.has('I6'));

  profile = clearAnswer(profile, 'I2');
  assert.equal(profile.stack.framework, '');
  assert.equal(profile.stack.existingSite, true, 'existingSite derives from I1 and is not lost when I2 changes');
  selection = selectQuestions(questionnaire, profile);
  assert.ok(!new Set(selection.active.map((q) => q.id)).has('I8'));
});

test('adaptive questionnaire: invalid answers are rejected and CLI records/clears answers', () => {
  const questionnaire = loadQuestionnaire(REAL_ROOT);
  const byId = new Map(questionnaire.questions.map((q) => [q.id, q]));
  let profile = loadProfile(REAL_ROOT);
  assert.throws(() => setAnswer(profile, byId.get('A2'), 'not-a-real-type'), /Invalid option/);
  assert.throws(() => setAnswer(profile, byId.get('H1'), 'none,search'), /cannot be combined/);

  const root = createFixture({ mode: 'private-project' });
  try {
    let res = runNode('questionnaire.mjs', ['--root', root, '--set', 'A2=corporate', '--set', 'H1=search,filtering', '--json']);
    assert.equal(res.status, 0, res.stderr);
    let data = res.json();
    assert.equal(data.wrote, true);
    const saved = readJsonIfExists(path.join(root, 'client-input', 'project-profile.json'));
    assert.equal(saved.answers.A2, 'corporate');
    assert.deepEqual(saved.answers.H1, ['search', 'filtering']);
    assert.equal(saved.project.type, 'corporate');
    assert.deepEqual(saved.features, ['search', 'filtering']);

    res = runNode('questionnaire.mjs', ['--root', root, '--set', 'A2=bogus', '--json']);
    assert.equal(res.status, 1);
    assert.match(res.stderr, /Invalid option/);

    res = runNode('questionnaire.mjs', ['--root', root, '--clear', 'A2', '--json']);
    assert.equal(res.status, 0, res.stderr);
    const afterClear = readJsonIfExists(path.join(root, 'client-input', 'project-profile.json'));
    assert.equal(afterClear.answers.A2, undefined);
    assert.equal(afterClear.project.type, '');
  } finally {
    cleanTmp(root);
  }
});

test('discovery indexes files without modifying originals and excludes untouched templates from real files', () => {
  const root = createFixture({ mode: 'private-project' });
  try {
    let res = runNode('onboard.mjs', ['--root', root, '--offline', '--json']);
    assert.equal(res.status, 2, 'fresh project with critical unanswered questions is blocked');
    let report = res.json();
    assert.equal(report.readiness, 'BLOCKED');
    assert.equal(report.identity, 'new');
    assert.ok(report.templates.materialized.some((p) => p.endsWith('00-PROJECT-BRIEF/project-brief.md')));
    assert.ok(fs.existsSync(path.join(root, 'client-input', 'project-profile.json')));
    assert.ok(fs.existsSync(path.join(root, 'workspace', 'readiness-report.json')));
    assert.ok(fs.existsSync(path.join(root, 'workspace', 'readiness-report.md')));
    assert.equal(report.clientInput.existingFiles.length, 0);

    const custom = writeClientFile(root, '00-PROJECT-BRIEF/my-brief.md', '# عنوان آزمایشی\n\nThis is the client brief body.\n');
    const before = fs.readFileSync(custom);
    res = runNode('discover.mjs', ['--root', root, '--json']);
    assert.equal(res.status, 0, res.stderr);
    const index = res.json();
    assert.ok(index.totalFiles >= 10, 'blank templates plus the custom brief are indexed');
    const entry = index.files.find((f) => f.path === 'client-input/00-PROJECT-BRIEF/my-brief.md');
    assert.ok(entry);
    assert.equal(entry.category, 'text');
    assert.equal(entry.templateMarker, false);
    assert.match(entry.excerpt, /client brief body/);
    assert.match(entry.title, /عنوان آزمایشی/);
    const tplEntry = index.files.find((f) => f.relativePath === '00-PROJECT-BRIEF/project-brief.md');
    assert.ok(tplEntry && tplEntry.templateMarker === true);
    assert.ok(fs.readFileSync(custom).equals(before), 'original client file must not be modified');
    assert.ok(fs.existsSync(path.join(root, 'workspace', 'asset-index.json')));
    assert.ok(fs.existsSync(path.join(root, 'workspace', 'asset-index.md')));

    res = runNode('onboard.mjs', ['--root', root, '--offline', '--json']);
    report = res.json();
    assert.deepEqual(report.clientInput.existingFiles, ['client-input/00-PROJECT-BRIEF/my-brief.md']);
    assert.equal(report.templates.materialized.length, 0, 'existing files and templates are not overwritten');
  } finally {
    cleanTmp(root);
  }
});

test('onboarding readiness progresses from BLOCKED to READY WITH ASSUMPTIONS to READY', () => {
  const root = createFixture({ mode: 'private-project' });
  try {
    // Answer every critical/mandatory question; optional/conditional remain.
    const prefs = { A2: 'corporate', H1: 'none', I1: 'new', I2: 'static', J7: 'none' };
    answerQuestions(root, (q) => q.critical || q.priority === 'mandatory', prefs);
    let res = runNode('onboard.mjs', ['--root', root, '--offline', '--json']);
    assert.equal(res.status, 0, res.stderr);
    let report = res.json();
    assert.equal(report.readiness, 'READY WITH ASSUMPTIONS', 'non-blocking unanswered questions remain');
    assert.equal(report.questionnaire.summary.criticalUnanswered, 0);
    assert.equal(report.questionnaire.summary.mandatoryUnanswered, 0);
    assert.ok(report.questionnaire.summary.unanswered > 0);
    assert.equal(report.identity, 'continuation');

    // Answer all remaining active questions to reach READY.
    answerQuestions(root, () => true, prefs);
    res = runNode('onboard.mjs', ['--root', root, '--offline', '--json']);
    assert.equal(res.status, 0, res.stderr);
    report = res.json();
    assert.equal(report.questionnaire.summary.unanswered, 0);
    assert.equal(report.readiness, 'READY');
  } finally {
    cleanTmp(root);
  }
});

test('public-master mode blocks real client files and reports the boundary risk', () => {
  const root = createFixture({ mode: 'public-master' });
  try {
    writeClientFile(root, '00-PROJECT-BRIEF/confidential.md', '# Confidential brief\n');
    const res = runNode('onboard.mjs', ['--root', root, '--offline', '--no-write', '--json']);
    assert.equal(res.status, 2);
    const report = res.json();
    assert.equal(report.mode, 'public-master');
    assert.equal(report.readiness, 'BLOCKED');
    assert.ok(report.risks.some((r) => r.code === 'CLIENT_FILES_IN_PUBLIC_MASTER'));
    assert.equal(fs.existsSync(path.join(root, 'workspace', 'readiness-report.json')), false, '--no-write writes nothing');
  } finally {
    cleanTmp(root);
  }
});

test('secret scanner detects token patterns, generic values, and public/private boundary violations', () => {
  const ghToken = 'ghp_' + 'A'.repeat(36);
  assert.ok(scanText(`const token = "${ghToken}";`, 'a.js').some((f) => f.rule === 'github-token'));
  assert.ok(scanText(assign('password', '=', SAMPLE_PASS), 'config.txt').some((f) => f.rule.startsWith('generic-assignment:password')));
  assert.equal(scanText(assign('password', '=', 'placeholder'), 'config.txt').length, 0);
  assert.equal(scanText('password' + ': process.env.DB_PASSWORD', 'config.txt').length, 0);
  assert.equal(scanText('# ' + assign('password', '=', SAMPLE_PASS), 'config.txt').length, 0);

  const root = createFixture({ mode: 'private-project' });
  try {
    writeText(path.join(root, '.env'), '\n');
    writeText(path.join(root, 'config.txt'), assign('password', '=', SAMPLE_PASS) + '\n');
    writeText(path.join(root, 'client-input', '00-PROJECT-BRIEF', 'brief.md'), '# Brief\n\n' + assign('api_key', '=', SAMPLE_KEY) + '\n');
    const report = scanRepository(root);
    assert.equal(report.mode, 'private-project');
    assert.ok(report.findings.some((f) => f.rule === 'forbidden-env-file'));
    assert.ok(report.findings.some((f) => f.rule === 'generic-assignment:api_key'));
    assert.ok(!report.findings.some((f) => f.rule.startsWith('public-master-')), 'private project allows client files');
    assert.ok(report.findings.every((f) => !String(f.preview).includes(SAMPLE_PASS)), 'secret values must never appear in findings');
  } finally {
    cleanTmp(root);
  }

  const pub = createFixture({ mode: 'public-master' });
  try {
    writeClientFile(pub, '00-PROJECT-BRIEF/confidential.md', '# Secret client brief\n');
    const report = scanRepository(pub);
    assert.ok(report.findings.some((f) => f.rule === 'public-master-client-input'));
    assert.ok(report.findings.some((f) => f.rule === 'public-master-generated-output') === false, 'workspace skeleton is allowed');
  } finally {
    cleanTmp(pub);
  }
});

test('git sync: fast-forward only, diverged/dirty protection, and local push', () => {
  const base = mkTmp();
  try {
    const remote = path.join(base, 'remote.git');
    const localA = path.join(base, 'local-a');
    const localB = path.join(base, 'local-b');
    gitInit(remote, true);
    gitInit(localA);
    const firstHash = commitFile(localA, 'file.txt', 'one\n', 'chore: first');
    gitCmd(localA, ['remote', 'add', 'origin', remote]);
    gitCmd(localA, ['push', '-u', 'origin', 'main']);

    let info = inspectGit(localA);
    assert.equal(info.branch, 'main');
    assert.equal(info.hasCommits, true);
    assert.equal(info.primaryRemote.name, 'origin');
    assert.equal(info.remotes[0].github, null);
    let sync = safeSync(localA, { fetch: true, pull: true });
    assert.equal(sync.sync.state, 'up-to-date');
    assert.equal(sync.sync.status, 'SYNCED');
    assert.equal(info.lastCommit.hash.startsWith(firstHash.slice(0, 7)), true);

    gitCmd(base, ['clone', remote, localB]);
    gitCmd(localB, ['config', 'user.name', 'Framework Test']);
    gitCmd(localB, ['config', 'user.email', 'framework-test@example.invalid']);
    const secondHash = commitFile(localB, 'file.txt', 'two\n', 'feat: second');
    gitCmd(localB, ['push', 'origin', 'main']);

    sync = safeSync(localA, { fetch: true, pull: true });
    assert.equal(sync.sync.state, 'pulled');
    assert.equal(sync.sync.status, 'SYNCED');
    assert.equal(gitCmd(localA, ['rev-parse', 'HEAD']), secondHash);
    assert.equal(fs.readFileSync(path.join(localA, 'file.txt'), 'utf8'), 'two\n');

    // Offline and no-remote behaviour
    sync = safeSync(localA, { offline: true });
    assert.equal(sync.sync.state, 'skipped-offline');
    assert.equal(sync.sync.status, 'NOT VERIFIED');
    const noRemote = path.join(base, 'no-remote');
    ensureDir(noRemote);
    sync = safeSync(noRemote, { fetch: true });
    assert.equal(sync.sync.state, 'not-a-git-repo');

    // Diverged histories are blocked and local work/HEAD is untouched.
    const localHash = commitFile(localA, 'local.txt', 'local work\n', 'feat: local work');
    const thirdHash = commitFile(localB, 'remote.txt', 'remote work\n', 'feat: remote work');
    gitCmd(localB, ['push', 'origin', 'main']);
    sync = safeSync(localA, { fetch: true, pull: true });
    assert.equal(sync.sync.state, 'diverged');
    assert.equal(sync.sync.status, 'BLOCKED');
    assert.equal(gitCmd(localA, ['rev-parse', 'HEAD']), localHash);
    assert.ok(fs.existsSync(path.join(localA, 'local.txt')));

    // Dirty tree behind remote is never overwritten.
    gitCmd(localA, ['reset', '--hard', `origin/main`]);
    gitCmd(localB, ['pull', '--ff-only', 'origin', 'main']);
    const fourthHash = commitFile(localB, 'fourth.txt', 'four\n', 'feat: fourth');
    gitCmd(localB, ['push', 'origin', 'main']);
    fs.writeFileSync(path.join(localA, 'dirty.txt'), 'uncommitted\n', 'utf8');
    sync = safeSync(localA, { fetch: true, pull: true });
    assert.equal(sync.sync.state, 'behind-dirty');
    assert.equal(sync.sync.status, 'BLOCKED');
    assert.notEqual(gitCmd(localA, ['rev-parse', 'HEAD']), fourthHash);
    assert.equal(fs.readFileSync(path.join(localA, 'dirty.txt'), 'utf8'), 'uncommitted\n');

    // Clean fast-forward and safe push to the local bare remote.
    gitCmd(localA, ['clean', '-fd']);
    sync = safeSync(localA, { fetch: true, pull: true });
    assert.equal(sync.sync.state, 'pulled');
    const pushedHash = commitFile(localA, 'pushed.txt', 'pushed\n', 'feat: push me');
    const pushed = pushCurrentBranch(localA);
    assert.equal(pushed.ok, true);
    assert.equal(pushed.status, 'PUSHED');
    assert.equal(gitCmd(remote, ['rev-parse', 'refs/heads/main']), pushedHash);

    assert.deepEqual(parseGithubRepo('https://github.com/acme/site.git'), { owner: 'acme', repo: 'site' });
    assert.deepEqual(parseGithubRepo('git@github.com:acme/site.git'), { owner: 'acme', repo: 'site' });
    assert.equal(parseGithubRepo('https://example.com/acme/site.git'), null);
  } finally {
    cleanTmp(base);
  }
});

test('init-project creates an independent private workspace and refuses unsafe targets', () => {
  const tmp = mkTmp();
  try {
    const target = path.join(tmp, 'client-project');
    const res = runNode('init-project.mjs', [
      '--root', REAL_ROOT,
      '--target', target,
      '--slug', 'client-project',
      '--title', 'Sample Client',
      '--offline',
      '--json',
    ]);
    assert.equal(res.status, 0, res.stderr + res.stdout);
    const data = res.json();
    assert.equal(data.mode, 'private-project');
    assert.equal(data.git.committed, true);
    assert.equal(fs.readFileSync(path.join(target, '.framework-mode'), 'utf8').trim(), 'private-project');
    assert.match(fs.readFileSync(path.join(target, 'client-input', '.gitignore'), 'utf8'), /PRIVATE PROJECT MODE/);
    assert.match(fs.readFileSync(path.join(target, 'workspace', '.gitignore'), 'utf8'), /PRIVATE PROJECT MODE/);
    assert.ok(fs.existsSync(path.join(target, 'docs', 'project', 'PROJECT_STATUS.md')));
    assert.ok(fs.existsSync(path.join(target, 'client-input', 'project-profile.json')));
    assert.equal(readJsonIfExists(path.join(target, 'package.json')).name, 'client-project');
    assert.equal(readJsonIfExists(path.join(target, 'client-input', 'project-profile.json')).project.name, 'Sample Client');
    assert.equal(fs.existsSync(path.join(target, 'client-input', '00-PROJECT-BRIEF', 'project-brief.md')), false);
    assert.ok(fs.existsSync(path.join(target, 'client-input', '00-PROJECT-BRIEF', '.gitkeep')));
    for (const report of ['design-audit.json', 'axe-report.json', 'gate-report.json', 'review.json']) {
      assert.equal(fs.existsSync(path.join(target, 'qa', 'reports', report)), false, `${report} must not be copied into a client project`);
    }
    assert.equal(fs.existsSync(path.join(target, 'client-input', 'README.md')), true);
    assert.match(gitCmd(target, ['log', '-1', '--pretty=%s']), /initialize private project/);
    assert.equal(scanRepository(target).ok, true);

    // Onboarding works inside the generated private project.
    const onboard = runNode('onboard.mjs', ['--root', target, '--offline', '--json']);
    assert.equal(onboard.status, 2);
    const report = onboard.json();
    assert.equal(report.mode, 'private-project');
    assert.ok(report.templates.materialized.length > 0);
    assert.equal(report.readiness, 'BLOCKED');

    // Non-empty target is refused.
    const again = runNode('init-project.mjs', ['--root', REAL_ROOT, '--target', target, '--slug', 'x', '--offline', '--json']);
    assert.equal(again.status, 1);
    assert.match(again.stderr, /not empty/);

    // Target inside framework root is refused and not created.
    const inside = path.join(REAL_ROOT, 'workspace', '_forbidden_target');
    const insideRes = runNode('init-project.mjs', ['--root', REAL_ROOT, '--target', inside, '--slug', 'x', '--offline', '--json']);
    assert.equal(insideRes.status, 1);
    assert.equal(fs.existsSync(inside), false);

    // --no-git with --github is safely blocked and exits 2.
    const target2 = path.join(tmp, 'no-git');
    const noGit = runNode('init-project.mjs', [
      '--root', REAL_ROOT, '--target', target2, '--slug', 'no-git', '--offline', '--no-git', '--github', '--json',
    ]);
    assert.equal(noGit.status, 2);
    const noGitData = noGit.json();
    assert.equal(noGitData.github.ok, false);
    assert.equal(noGitData.github.status, 'BLOCKED');
  } finally {
    cleanTmp(tmp);
  }
});

test('init-project commits even when git has no configured identity (fresh CI runner)', () => {
  const tmp = mkTmp();
  try {
    const emptyCfg = path.join(tmp, 'empty.gitconfig');
    fs.writeFileSync(emptyCfg, '', 'utf8');
    const target = path.join(tmp, 'no-identity');
    const res = runNode('init-project.mjs', [
      '--root', REAL_ROOT,
      '--target', target,
      '--slug', 'no-identity',
      '--offline',
      '--json',
    ], {
      env: {
        GIT_CONFIG_GLOBAL: emptyCfg,
        GIT_CONFIG_SYSTEM: emptyCfg,
        GIT_CONFIG_NOSYSTEM: '1',
        HOME: tmp,
        USERPROFILE: tmp,
      },
    });
    assert.equal(res.status, 0, res.stderr + res.stdout);
    const data = res.json();
    assert.equal(data.git.committed, true);
    assert.match(gitCmd(target, ['log', '-1', '--pretty=%an <%ae>']), /Website Design Agent Framework/);
  } finally {
    cleanTmp(tmp);
  }
});

test('update-docs appends and updates CHANGELOG, TASKS, DECISIONS, TEAM_SYNC idempotently', () => {
  const root = createFixture({ mode: 'public-master' });
  try {
    const dry = runNode('update-docs.mjs', ['--root', root, '--type', 'change', '--kind', 'Added', '--summary', 'Dry run item', '--dry-run', '--json']);
    assert.equal(dry.status, 0, dry.stderr);
    assert.equal(dry.json().dryRun, true);
    assert.ok(!fs.readFileSync(path.join(root, 'docs', 'CHANGELOG.md'), 'utf8').includes('Dry run item'));

    const change = runNode('update-docs.mjs', ['--root', root, '--type', 'change', '--kind', 'Added', '--summary', 'Adaptive onboarding scripts']);
    assert.equal(change.status, 0, change.stderr);
    const changelog = fs.readFileSync(path.join(root, 'docs', 'CHANGELOG.md'), 'utf8');
    assert.match(changelog, /## \[Unreleased\][\s\S]*### Added[\s\S]*- Adaptive onboarding scripts/);

    let task = runNode('update-docs.mjs', ['--root', root, '--type', 'task', '--id', 'T-01', '--title', 'Build scripts', '--status', 'IN PROGRESS', '--evidence', 'local tests', '--json']);
    assert.equal(task.status, 0, task.stderr);
    let tasks = fs.readFileSync(path.join(root, 'docs', 'TASKS.md'), 'utf8');
    assert.match(tasks, /\| T-01 \| Build scripts \| `IN PROGRESS` \| local tests \|/);
    assert.ok(!tasks.includes('| — | هنوز کاری ثبت نشده'));
    task = runNode('update-docs.mjs', ['--root', root, '--type', 'task', '--id', 'T-01', '--title', 'Build scripts', '--status', 'DONE', '--evidence', 'tests pass', '--json']);
    assert.equal(task.status, 0, task.stderr);
    tasks = fs.readFileSync(path.join(root, 'docs', 'TASKS.md'), 'utf8');
    assert.equal((tasks.match(/\| T-01 \|/g) || []).length, 1, 'task row is updated, not duplicated');
    assert.match(tasks, /\| T-01 \| Build scripts \| `DONE` \| tests pass \|/);

    const decArgs = [
      '--root', root, '--type', 'decision', '--id', 'ADR-001', '--title', 'Use adaptive intake',
      '--context', 'Projects differ', '--decision', 'Only act on applicable questions',
      '--consequences', 'Fewer irrelevant questions', '--evidence', 'docs/ONBOARDING.md', '--json',
    ];
    const dec1 = runNode('update-docs.mjs', decArgs);
    assert.equal(dec1.status, 0, dec1.stderr);
    const dec2 = runNode('update-docs.mjs', decArgs);
    assert.equal(dec2.status, 1, 'duplicate decision id must fail');
    const decisions = fs.readFileSync(path.join(root, 'docs', 'DECISIONS.md'), 'utf8');
    assert.equal((decisions.match(/### ADR-001/g) || []).length, 1);
    assert.match(decisions, /\| ADR-001 \| Use adaptive intake \|/);

    const session = runNode('update-docs.mjs', ['--root', root, '--type', 'session', '--title', 'Day 1', '--summary', 'Built framework', '--next', 'Add client brief', '--gate', 'NOT VERIFIED', '--json']);
    assert.equal(session.status, 0, session.stderr);
    const sync = fs.readFileSync(path.join(root, 'docs', 'TEAM_SYNC.md'), 'utf8');
    assert.match(sync, /### نشست \d{4}-\d{2}-\d{2} — Day 1/);
    assert.match(sync, /- \*\*قدم بعد:\*\* Add client brief/);

    const badKind = runNode('update-docs.mjs', ['--root', root, '--type', 'change', '--kind', 'Bogus', '--summary', 'x']);
    assert.equal(badKind.status, 1);
  } finally {
    cleanTmp(root);
  }
});

test('update-docs targets docs/project in a private-project repository', () => {
  const root = createFixture({ mode: 'private-project' });
  try {
    const result = applyEvent(root, { type: 'change', kind: 'Security', summary: 'Private sync guard' });
    assert.equal(result.file, 'docs/project/CHANGELOG.md');
    assert.match(fs.readFileSync(path.join(root, 'docs', 'project', 'CHANGELOG.md'), 'utf8'), /- Private sync guard/);
  } finally {
    cleanTmp(root);
  }
});

test('context tool selects task-specific L2 docs and reports missing files honestly', () => {
  const root = createFixture({ mode: 'private-project' });
  try {
    const res = runNode('context.mjs', ['--root', root, '--task', 'elementor', '--json']);
    assert.equal(res.status, 0, res.stderr);
    const data = res.json();
    assert.equal(data.task, 'elementor');
    assert.equal(data.mode, 'private-project');
    assert.ok(data.l2.some((f) => f.path === 'docs/ELEMENTOR_ARCHITECTURE.md' && f.exists === false));
    assert.ok(data.l1.some((f) => f.path === 'docs/project/PROJECT_STATUS.md' && f.exists === true));

    const list = runNode('context.mjs', ['--root', root, '--list', '--json']);
    assert.equal(list.status, 0, list.stderr);
    assert.ok(list.json().tasks.some((t) => t.key === 'qa'));

    const bad = runNode('context.mjs', ['--root', root, '--task', 'does-not-exist']);
    assert.equal(bad.status, 1);
  } finally {
    cleanTmp(root);
  }
});

test('root framework repo has clean secret/boundary scan and no external-skill false claims', () => {
  const report = scanRepository(REAL_ROOT);
  assert.equal(report.findings.length, 0, JSON.stringify(report.findings, null, 2));
  const fake = 'sk-ant-' + 'A'.repeat(24);
  assert.ok(scanText(`x = "${fake}"`).some((f) => f.rule === 'anthropic-key'));
  const pk = '-----BEGIN ' + 'PRIVATE KEY-----';
  assert.ok(scanText(pk).some((f) => f.rule === 'private-key-block'));
});

void IS_WIN;
