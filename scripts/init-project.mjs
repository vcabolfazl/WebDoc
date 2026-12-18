#!/usr/bin/env node
// Initialize a new independent PRIVATE project workspace from the public framework template.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ensureDir,
  findExecutable,
  git,
  gitCommitArgs,
  parseArgs,
  readFrameworkMode,
  readJsonIfExists,
  relPosix,
  resolveRoot,
  run,
  writeJson,
  writeText,
} from './lib/framework.mjs';
import { inspectGit, safeSync, verifyGithubVisibility } from './lib/git-sync.mjs';
import { scanRepository } from './check-secrets.mjs';

const CLIENT_DIRS = [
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

function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function normalizeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeFsPath(p) {
  let s = String(p);
  if (s.startsWith('\\\\?\\UNC\\')) return '\\\\' + s.slice(8);
  if (s.startsWith('\\\\?\\')) return s.slice(4);
  return s;
}

function copyFilter(root) {
  return (src) => {
    const rel = relPosix(root, normalizeFsPath(src));
    if (!rel || rel === '.') return true;
    const posix = rel;
    const base = path.posix.basename(posix);
    let stat;
    try {
      stat = fs.statSync(src);
    } catch {
      return false;
    }
    if (stat.isDirectory()) {
      if (posix === '.git' || posix.endsWith('/.git')) return false;
      if (base === 'node_modules' || base === '.framework-cache') return false;
      if (posix === 'docs/project') return false;
      if (posix === 'qa/reports/screenshots' || posix === 'qa/reports/_tmp') return false;
      return true;
    }
    if (posix.startsWith('.git/')) return false;
    if (posix === '.env' || (/^\.env\./.test(base) && base !== '.env.example')) return false;
    if (/\.(local|key|pem|p12|pfx|kdbx|sqlite|db|sql|log)$/i.test(base)) return false;
    if (posix === '.framework-mode') return false;
    if (posix.startsWith('qa/reports/')) return base === '.gitkeep';
    if (posix.startsWith('client-input/')) {
      return base === 'README.md' || base === '.gitignore' || base === '.gitkeep';
    }
    if (posix.startsWith('workspace/')) {
      return base === 'README.md' || base === '.gitignore' || base === '.gitkeep';
    }
    return true;
  };
}

function setupLocalProject(root, target, slug, title) {
  fs.cpSync(root, target, { recursive: true, filter: copyFilter(root) });
  writeText(path.join(target, '.framework-mode'), 'private-project\n');

  const clientDir = path.join(target, 'client-input');
  ensureDir(clientDir);
  for (const dir of CLIENT_DIRS) {
    const full = path.join(clientDir, dir);
    ensureDir(full);
    const keep = path.join(full, '.gitkeep');
    if (!fs.existsSync(keep)) writeText(keep, '');
  }
  const privateClientIgnore = path.join(root, 'templates/modes/client-input.private.gitignore');
  const privateWorkspaceIgnore = path.join(root, 'templates/modes/workspace.private.gitignore');
  fs.writeFileSync(path.join(clientDir, '.gitignore'), fs.readFileSync(privateClientIgnore, 'utf8'));
  fs.writeFileSync(path.join(target, 'workspace', '.gitignore'), fs.readFileSync(privateWorkspaceIgnore, 'utf8'));
  ensureDir(path.join(target, 'workspace'));

  const reportsDir = path.join(target, 'qa', 'reports');
  ensureDir(reportsDir);
  if (!fs.existsSync(path.join(reportsDir, '.gitkeep'))) writeText(path.join(reportsDir, '.gitkeep'), '');

  const docsProject = path.join(target, 'docs', 'project');
  ensureDir(docsProject);
  const templateDocs = path.join(root, 'templates', 'project-documents');
  for (const name of fs.readdirSync(templateDocs)) {
    if (!name.endsWith('.md')) continue;
    fs.copyFileSync(path.join(templateDocs, name), path.join(docsProject, name));
  }

  const pkgPath = path.join(target, 'package.json');
  const pkg = readJsonIfExists(pkgPath) || {};
  pkg.name = slug;
  pkg.version = '0.1.0';
  pkg.private = true;
  pkg.description = 'Private website project initialized from the reusable website design agent framework.';
  writeJson(pkgPath, pkg);

  if (title) {
    const profilePath = path.join(clientDir, 'project-profile.json');
    if (!fs.existsSync(profilePath)) {
      const tplPath = path.join(target, 'templates/client-intake/project-profile.template.json');
      const profile = readJsonIfExists(tplPath) || {};
      profile.project ||= {};
      profile.project.name = title;
      writeJson(profilePath, profile);
    }
  }
}

async function setupGithub(target, slug, opts) {
  const ghPath = findExecutable('gh');
  const base = { requested: true, ok: false, status: 'NOT VERIFIED', owner: null, repo: null, verifiedPrivate: false, pushed: false, pushVerified: false };
  if (!ghPath) {
    return { ...base, reason: 'gh CLI نصب نیست؛ مخزن خصوصی GitHub ساخته/تأیید نشد. مخزن محلی آماده است و هیچ داده‌ای آپلود نشد.' };
  }
  const gitInfo = inspectGit(target);
  if (!gitInfo.isRepo || !gitInfo.hasCommits) {
    return { ...base, reason: 'کامیت اولیهٔ محلی وجود ندارد؛ برای push امن ابتدا git init/commit را کامل کنید.' };
  }
  if (gitInfo.dirty) {
    return { ...base, reason: 'تغییرات ثبت‌نشده در پروژه هست؛ پیش از ساخت مخزن راه دور commit کنید.' };
  }
  let owner = typeof opts.owner === 'string' ? opts.owner : '';
  if (!owner) {
    const who = run(ghPath, ['api', 'user', '--jq', '.login'], { timeout: 15000 });
    if (!who.ok) return { ...base, reason: `تعیین مالک GitHub ناموفق بود: ${(who.stderr || who.error || '').slice(0, 240)}` };
    owner = who.stdout.trim();
  }
  const repoName = typeof opts['repo-name'] === 'string' ? opts['repo-name'] : slug;
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repoName)) {
    return { ...base, reason: 'نام مالک یا مخزن نامعتبر است.' };
  }
  const fullName = `${owner}/${repoName}`;
  const exists = run(ghPath, ['repo', 'view', fullName, '--json', 'visibility,isPrivate'], { timeout: 15000 });
  if (exists.ok) {
    return { ...base, owner, repo: repoName, status: 'BLOCKED', reason: `مخزن ${fullName} از قبل وجود دارد؛ برای جلوگیری از انتشار ناخواسته متوقف شد.` };
  }
  const created = run(
    ghPath,
    ['repo', 'create', fullName, '--private', '--description', 'Private website project initialized from the website design agent framework'],
    { timeout: 60000 },
  );
  if (!created.ok) {
    return { ...base, owner, repo: repoName, reason: `ساخت مخزن خصوصی ناموفق بود: ${(created.stderr || created.error || created.stdout || '').slice(0, 300)}` };
  }
  // Add remote and verify visibility BEFORE any push.
  const remoteUrl = `https://github.com/${fullName}.git`;
  const addRemote = git(target, ['remote', 'add', 'origin', remoteUrl]);
  if (!addRemote.ok) {
    return { ...base, owner, repo: repoName, reason: `مخزن ساخته شد اما افزودن remote ناموفق بود: ${(addRemote.stderr || '').slice(0, 200)}` };
  }
  const visibility = await verifyGithubVisibility(target, { timeout: 15000 });
  if (!visibility.verified || !visibility.private) {
    return {
      ...base,
      owner,
      repo: repoName,
      visibility,
      status: visibility.verified ? 'FAIL' : 'NOT VERIFIED',
      reason: visibility.verified
        ? 'هشدار: مخزن ساخته‌شده عمومی است؛ هیچ‌چیز push نشد. آن را حذف یا خصوصی کنید.'
        : `visibility مخزن خصوصی تأیید نشد (${visibility.reason})؛ هیچ‌چیز push نشد.`,
    };
  }
  const push = git(target, ['push', '-u', 'origin', 'main'], { timeout: 60000 });
  if (!push.ok) {
    return {
      ...base,
      owner,
      repo: repoName,
      verifiedPrivate: true,
      visibility,
      reason: `push اولیه ناموفق بود: ${(push.stderr || push.stdout || push.error || '').slice(0, 300)}`,
    };
  }
  const localHash = git(target, ['rev-parse', 'HEAD']);
  const remoteRef = git(target, ['ls-remote', 'origin', 'refs/heads/main'], { timeout: 30000 });
  const remoteHash = remoteRef.ok ? remoteRef.stdout.split(/\s+/)[0] : '';
  const pushVerified = Boolean(localHash.ok && remoteHash && localHash.stdout === remoteHash);
  return {
    ...base,
    owner,
    repo: repoName,
    verifiedPrivate: true,
    visibility,
    pushed: true,
    pushVerified,
    ok: pushVerified,
    status: pushVerified ? 'SYNCED' : 'NOT VERIFIED',
    reason: pushVerified ? 'مخزن خصوصی ساخته، تأیید و شاخهٔ main push شد.' : 'push انجام شد اما تطابق commit راه دور تأیید نشد.',
  };
}

async function main() {
  const args = parseArgs();
  const root = resolveRoot(args.root);
  if (args.help) {
    console.log(`Usage: node scripts/init-project.mjs --target <empty-or-new-dir> [options]

Creates a new independent private-project workspace from this public framework checkout:
- copies generic framework files, excludes node_modules/.git/QA reports/real client content,
- sets .framework-mode=private-project and switches client-input/workspace privacy rules,
- creates docs/project/* project documents and package metadata,
- initializes git (branch main) and an initial local commit when possible,
- optionally creates a PRIVATE GitHub repository after verifying visibility before push.

Options:
  --target DIR        Destination directory (new or empty; outside this repository)
  --slug NAME         Package/project slug (default: sanitized directory name)
  --title TEXT        Optional initial project title (stored in project-profile.json)
  --no-git            Skip git init/commit (cannot be combined with --github)
  --github            Create a PRIVATE GitHub repo using authenticated gh, verify privacy, then push
  --owner NAME        GitHub owner/org for --github (default: authenticated gh user)
  --repo-name NAME    GitHub repository name for --github (default: slug)
  --offline           Skip fetching latest changes from the framework remote
  --root DIR          Framework checkout root
  --json              Machine-readable output

Exit codes: 0 local project ready (no GitHub requested or GitHub complete);
1 invalid target/error; 2 local ready but requested GitHub step is blocked or not verified.`);
    process.exit(0);
  }
  const targetArg = typeof args.target === 'string' ? args.target : '';
  if (!targetArg) {
    console.error('[init-project] Missing --target DIR.');
    process.exit(1);
  }
  const target = path.resolve(process.cwd(), targetArg);
  const slug = normalizeSlug(typeof args.slug === 'string' ? args.slug : path.basename(target));
  if (!slug) {
    console.error('[init-project] Could not derive a valid slug; pass --slug (lowercase letters, digits, . _ -).');
    process.exit(1);
  }
  if (isInside(target, root) || target === root) {
    console.error('[init-project] Target must be outside the framework repository.');
    process.exit(1);
  }
  if (fs.existsSync(target)) {
    const entries = fs.readdirSync(target);
    if (entries.length > 0) {
      console.error(`[init-project] Target exists and is not empty: ${target}`);
      process.exit(1);
    }
  }
  const mode = readFrameworkMode(root);
  const warnings = [];
  if (mode !== 'public-master' && mode !== 'private-project') {
    warnings.push('.framework-mode missing or invalid in source; proceeding from source tree as framework template.');
  }

  // Start from the latest safe fast-forward of the framework template when a remote exists.
  let masterSync = { skipped: true, reason: 'offline' };
  if (!args.offline) {
    try {
      const sync = safeSync(root, { fetch: true, pull: true, offline: false, timeout: 20000 });
      masterSync = { state: sync.sync.state, status: sync.sync.status, message: sync.sync.message };
      if (!['up-to-date', 'pulled', 'no-remote'].includes(sync.sync.state)) {
        warnings.push(`Master sync: ${sync.sync.state} — ${sync.sync.message}`);
      }
    } catch (err) {
      masterSync = { state: 'error', status: 'NOT VERIFIED', message: String(err.message || err) };
      warnings.push(`Master sync failed: ${err.message}`);
    }
  }

  try {
    fs.mkdirSync(target, { recursive: true });
    setupLocalProject(root, target, slug, typeof args.title === 'string' ? args.title : '');
  } catch (err) {
    console.error(`[init-project] Copy/setup failed: ${err.message}`);
    process.exit(1);
  }

  const result = {
    action: 'init-project',
    target,
    slug,
    mode: 'private-project',
    masterSync,
    warnings,
    git: { initialized: false, committed: false, hash: null },
    github: { requested: Boolean(args.github), ok: false, status: 'NOT_REQUESTED' },
  };

  if (!args['no-git']) {
    let init = git(target, ['init', '-b', 'main']);
    if (!init.ok) {
      git(target, ['init']);
      git(target, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
      init = git(target, ['rev-parse', '--is-inside-work-tree']);
    }
    result.git.initialized = init.ok;
    if (init.ok) {
      const add = git(target, ['add', '-A']);
      if (!add.ok) warnings.push(`git add failed: ${add.stderr}`);
      const beforeCommit = scanRepository(target);
      if (!beforeCommit.ok) {
        warnings.push(`Secret scan blocked initial commit: ${beforeCommit.findings.length} finding(s). Nothing committed.`);
      } else {
        const commit = git(target, gitCommitArgs(target, ['-m', 'chore: initialize private project from framework template']));
        if (commit.ok) {
          result.git.committed = true;
          result.git.hash = git(target, ['rev-parse', '--short', 'HEAD']).stdout;
        } else {
          warnings.push(`Initial commit failed (check git user.name/user.email): ${(commit.stderr || commit.stdout).slice(0, 300)}`);
        }
      }
    } else {
      warnings.push('git init failed; project files were written but not versioned.');
    }
  } else {
    result.git.skipped = true;
  }

  if (args.github) {
    if (args['no-git']) {
      result.github = { requested: true, ok: false, status: 'BLOCKED', reason: '--github cannot be combined with --no-git.' };
    } else {
      try {
        result.github = await setupGithub(target, slug, args);
      } catch (err) {
        result.github = { requested: true, ok: false, status: 'NOT VERIFIED', reason: `Unexpected error: ${err.message}` };
      }
    }
  }

  const exitCode = args.github && !result.github.ok ? (result.github.status === 'FAIL' ? 1 : 2) : 0;
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`[init-project] local private project ready: ${target} (mode=private-project, slug=${slug})`);
    console.log(`  master sync: ${masterSync.state || 'skipped'} — ${masterSync.status || 'n/a'}`);
    console.log(`  git: ${result.git.initialized ? (result.git.committed ? `initial commit ${result.git.hash}` : 'initialized, not committed') : 'not initialized'}`);
    if (args.github) {
      console.log(`  github: ${result.github.status} — ${result.github.reason || ''}`);
    } else {
      console.log('  github: not requested (no remote created/pushed).');
    }
    for (const w of warnings) console.log(`  warning: ${w}`);
    console.log('  next: cd to the project, add client files under client-input/, then run node scripts/onboard.mjs');
  }
  process.exit(exitCode);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((err) => {
    console.error(`[init-project] unexpected error: ${err.message}`);
    process.exit(1);
  });
}
