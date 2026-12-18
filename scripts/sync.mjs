#!/usr/bin/env node
// Safe GitHub/git synchronization CLI. Fetch + fast-forward only; never force-push or discard work.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  git,
  gitCommitArgs,
  parseArgs,
  readFrameworkMode,
  resolveRoot,
  run,
} from './lib/framework.mjs';
import { scanRepository } from './check-secrets.mjs';
import {
  inspectGit,
  pushCurrentBranch,
  safeSync,
  verifyGithubVisibility,
} from './lib/git-sync.mjs';

function output(args, payload, text) {
  if (args.json) console.log(JSON.stringify(payload, null, 2));
  else console.log(text);
}

function gitSafeOutput(info) {
  if (!info.isRepo) return 'not a git repository';
  return [
    `branch: ${info.branch || '(detached)'}`,
    `commits: ${info.hasCommits ? 'yes' : 'none'}${info.lastCommit ? ` (${info.lastCommit.hash} ${info.lastCommit.subject})` : ''}`,
    `remotes: ${info.remotes.length ? info.remotes.map((r) => `${r.name} ${r.url}`).join(', ') : 'none'}`,
    `dirty: ${info.dirty ? `${info.statusLines.length}+ changed path(s)` : 'no'}`,
    `upstream: ${info.upstream || 'none'}`,
    `ahead/behind: ${info.ahead ?? '?'}/${info.behind ?? '?'}`,
  ].join(' | ');
}

async function main() {
  const args = parseArgs();
  const root = resolveRoot(args.root);
  if (args.help) {
    console.log(`Usage:
  node scripts/sync.mjs [--check] [--json]             Inspect local repository state (no network)
  node scripts/sync.mjs --fetch [--json]               Fetch remote, inspect ahead/behind
  node scripts/sync.mjs --auto [--json]                Fetch and fast-forward only when clean/safe
  node scripts/sync.mjs --verify-private [--json]      Verify GitHub repository visibility (never prints secrets)
  node scripts/sync.mjs --commit -m "message" [--skip-tests] [--json]
  node scripts/sync.mjs --push [--json]                Push current branch without force (verifies private visibility first)
  Common: [--root DIR] [--json] [--offline]

Rules:
- No fetch without --fetch/--auto.
- Diverged branches, dirty worktrees, or missing upstream are never overwritten.
- Push never uses force. In a private-project repo with a GitHub remote, publication is refused
  unless repository visibility is verified PRIVATE using GITHUB_TOKEN or authenticated gh.
- Credentials are read only from the environment; never from tracked files.

Exit codes: 0 completed/safe, 1 failure/unsafe, 2 blocked or not verified.`);
    process.exit(0);
  }
  const mode = readFrameworkMode(root);

  // 1) Local inspection only
  if (!args.fetch && !args.auto && !args.pull && !args.commit && !args.push && !args['verify-private']) {
    const info = inspectGit(root);
    output(
      args,
      { action: 'check', root, mode, git: info },
      `[sync:check] mode=${mode} ${gitSafeOutput(info)}`,
    );
    process.exit(0);
  }

  // 2) Fetch-only or auto fast-forward
  if (args.fetch || args.auto || args.pull) {
    const result = safeSync(root, {
      fetch: true,
      pull: Boolean(args.auto || args.pull),
      offline: Boolean(args.offline),
      timeout: 20000,
    });
    const ok = ['up-to-date', 'pulled'].includes(result.sync?.state);
    const exitCode = ok ? 0 : 2;
    output(
      args,
      { action: args.auto || args.pull ? 'auto' : 'fetch', root, mode, ...result },
      `[sync:${result.sync.state}] ${result.sync.status} — ${result.sync.message}`,
    );
    process.exit(exitCode);
  }

  // 3) Visibility verification
  if (args['verify-private']) {
    const result = await verifyGithubVisibility(root);
    let exitCode = 2;
    if (result.verified && result.private) exitCode = 0;
    else if (result.verified && !result.private) exitCode = 1;
    output(
      args,
      { action: 'verify-private', root, mode, result },
      result.verified
        ? `[sync:verify-private] ${result.visibility}${result.unsafe ? ' — UNSAFE for client data' : ' — verified'} (${result.repo}, source: ${result.source})`
        : `[sync:verify-private] NOT VERIFIED — ${result.reason}`,
    );
    process.exit(exitCode);
  }

  // 4) Commit (explicit staging of all non-ignored changes after checks)
  let commitResult = null;
  if (args.commit) {
    const message = typeof args.message === 'string' ? args.message : typeof args.m === 'string' ? args.m : '';
    if (!message) {
      console.error('[sync:commit] Missing commit message: use -m "type(scope): summary".');
      process.exit(1);
    }
    const commit = { attempted: true, tests: null, secrets: null, committed: false };
    const secrets = scanRepository(root);
    commit.secrets = { ok: secrets.ok, findings: secrets.findings.length };
    if (!secrets.ok) {
      output(args, { action: 'commit', root, mode, ok: false, commit, secrets }, `[sync:commit] refused: secret/public-boundary scan found ${secrets.findings.length} issue(s).`);
      process.exit(1);
    }
    if (!args['skip-tests']) {
      const testRes = run(process.execPath, ['--test', 'scripts/tests/framework.test.mjs'], { cwd: root, timeout: 120000 });
      commit.tests = { ok: testRes.ok, output: (testRes.stdout + '\n' + testRes.stderr).trim().slice(-2000) };
      if (!testRes.ok) {
        output(args, { action: 'commit', root, mode, ok: false, commit, error: 'Framework tests failed.' }, '[sync:commit] refused: framework tests failed.');
        process.exit(1);
      }
    } else {
      commit.tests = { skipped: true };
    }
    const addRes = git(root, ['add', '-A']);
    if (!addRes.ok) {
      output(args, { action: 'commit', root, mode, ok: false, commit, error: addRes.stderr }, `[sync:commit] git add failed: ${addRes.stderr}`);
      process.exit(1);
    }
    const stagedRes = git(root, ['diff', '--cached', '--name-only']);
    const staged = stagedRes.ok && stagedRes.stdout ? stagedRes.stdout.split(/\r?\n/).filter(Boolean) : [];
    if (!staged.length) {
      output(args, { action: 'commit', root, mode, ok: true, commit: { ...commit, committed: false, staged: [] } }, '[sync:commit] nothing to commit.');
      commitResult = { ...commit, committed: false, staged: [] };
    } else {
      const commitRes = git(root, gitCommitArgs(root, ['-m', message]));
      if (!commitRes.ok) {
        output(args, { action: 'commit', root, mode, ok: false, commit: { ...commit, staged, error: (commitRes.stderr || commitRes.stdout).slice(0, 1000) }, staged }, `[sync:commit] git commit failed: ${(commitRes.stderr || commitRes.stdout).slice(0, 500)}`);
        process.exit(1);
      }
      const hashRes = git(root, ['rev-parse', '--short', 'HEAD']);
      commitResult = { ...commit, committed: true, hash: hashRes.stdout, staged, stagedCount: staged.length };
      output(args, { action: 'commit', root, mode, ok: true, commit: commitResult }, `[sync:commit] committed ${hashRes.stdout} (${staged.length} file(s)).`);
    }
    if (!args.push) process.exit(0);
  }

  // 5) Push (never force; verify privacy for private-project GitHub remotes first)
  if (args.push) {
    const info = inspectGit(root);
    const preflight = { secrets: null, visibility: null, tests: null };
    if (commitResult?.tests) preflight.tests = commitResult.tests;

    const secrets = scanRepository(root);
    preflight.secrets = { ok: secrets.ok, findings: secrets.findings.length };
    if (!secrets.ok) {
      output(args, { action: 'push', root, mode, ok: false, status: 'FAIL', preflight }, `[sync:push] refused: ${secrets.findings.length} secret/boundary finding(s).`);
      process.exit(1);
    }
    if (!info.isRepo) {
      output(args, { action: 'push', root, mode, ok: false, status: 'NOT VERIFIED', preflight }, '[sync:push] not a git repository.');
      process.exit(2);
    }
    if (!info.primaryRemote) {
      output(args, { action: 'push', root, mode, ok: false, status: 'BLOCKED', preflight }, '[sync:push] blocked: no remote configured.');
      process.exit(2);
    }
    if (info.dirty) {
      output(args, { action: 'push', root, mode, ok: false, status: 'BLOCKED', preflight }, '[sync:push] blocked: uncommitted changes exist. Commit first.');
      process.exit(2);
    }
    if (mode !== 'public-master' && info.primaryRemote.github) {
      const vis = await verifyGithubVisibility(root);
      preflight.visibility = vis;
      if (!vis.verified) {
        output(args, { action: 'push', root, mode, ok: false, status: 'NOT VERIFIED', preflight }, `[sync:push] refused: repository visibility not verified (${vis.reason}). Configure GITHUB_TOKEN or authenticated gh, then retry.`);
        process.exit(2);
      }
      if (!vis.private) {
        output(args, { action: 'push', root, mode, ok: false, status: 'FAIL', preflight }, '[sync:push] refused: target GitHub repository is PUBLIC but this is a private-project repository.');
        process.exit(1);
      }
    }
    const pushed = pushCurrentBranch(root, { timeout: 60000 });
    const exitCode = pushed.ok ? 0 : pushed.status === 'FAIL' ? 1 : 2;
    output(
      args,
      { action: 'push', root, mode, ok: pushed.ok, ...pushed, preflight },
      `[sync:push] ${pushed.status} — ${pushed.message}`,
    );
    process.exit(exitCode);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((err) => {
    console.error(`[sync] unexpected error: ${err.message}`);
    process.exit(1);
  });
}
