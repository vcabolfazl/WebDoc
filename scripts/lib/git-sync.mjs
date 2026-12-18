// Safe git inspection, fast-forward-only synchronization, and GitHub privacy verification.
import {
  findExecutable,
  git,
  run,
  sanitizeUrl,
} from './framework.mjs';

export function parseGithubRepo(url) {
  const clean = String(url || '').trim();
  const patterns = [
    /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+?)(?:\.git)?\/?$/i,
    /^git@github\.com:([^/\s]+)\/([^/\s#?]+?)(?:\.git)?$/i,
    /^ssh:\/\/git@github\.com\/([^/\s]+)\/([^/\s#?]+?)(?:\.git)?$/i,
  ];
  for (const re of patterns) {
    const m = re.exec(clean);
    if (m) return { owner: m[1], repo: m[2].replace(/\.git$/i, '') };
  }
  return null;
}

export function inspectGit(root) {
  const probe = git(root, ['rev-parse', '--is-inside-work-tree']);
  if (!probe.ok || probe.stdout !== 'true') {
    return { isRepo: false };
  }
  const branchRes = git(root, ['symbolic-ref', '--short', '-q', 'HEAD']);
  const branch = branchRes.ok ? branchRes.stdout : null;
  const headRes = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']);
  const hasCommits = headRes.ok;
  const remoteRes = git(root, ['remote']);
  const remoteNames = remoteRes.ok && remoteRes.stdout ? remoteRes.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  const remotes = remoteNames.map((name) => {
    const urlRes = git(root, ['remote', 'get-url', name]);
    const rawUrl = urlRes.ok ? urlRes.stdout : '';
    return { name, url: sanitizeUrl(rawUrl), github: parseGithubRepo(rawUrl) };
  });
  const statusRes = git(root, ['status', '--porcelain=v1', '--untracked-files=normal']);
  const statusLines = statusRes.ok && statusRes.stdout ? statusRes.stdout.split(/\r?\n/).filter(Boolean) : [];
  let lastCommit = null;
  if (hasCommits) {
    const logRes = git(root, ['log', '-1', '--format=%h%x09%s%x09%cI']);
    if (logRes.ok) {
      const [hash, subject, date] = logRes.stdout.split('\t');
      lastCommit = { hash, subject, date };
    }
  }
  let upstream = null;
  if (branch) {
    const upstreamRes = git(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
    if (upstreamRes.ok) upstream = upstreamRes.stdout;
  }
  let ahead = null;
  let behind = null;
  if (upstream) {
    const count = compareCounts(root, 'HEAD', '@{u}');
    if (count) ({ ahead, behind } = count);
  }
  return {
    isRepo: true,
    branch,
    detached: !branch,
    hasCommits,
    remotes,
    primaryRemote: remotes.find((r) => r.name === 'origin') || remotes[0] || null,
    dirty: statusLines.length > 0,
    statusLines: statusLines.slice(0, 50),
    upstream,
    ahead,
    behind,
    lastCommit,
  };
}

function compareCounts(root, left, right) {
  const res = git(root, ['rev-list', '--left-right', '--count', `${left}...${right}`]);
  if (!res.ok) return null;
  const [a, b] = res.stdout.split(/\s+/).map((n) => Number(n));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { ahead: a, behind: b };
}

function remoteBranchExists(root, remote, branch) {
  if (!remote || !branch) return false;
  const res = git(root, ['show-ref', '--verify', '--quiet', `refs/remotes/${remote}/${branch}`]);
  return res.ok;
}

function cleanError(text) {
  return sanitizeUrl(String(text || '').split(/\r?\n/).filter(Boolean).slice(-3).join(' | ')).slice(0, 500);
}

/**
 * Inspect and optionally fetch + fast-forward only. Never merges divergent histories,
 * never discards uncommitted work, never force-pushes.
 */
export function safeSync(root, opts = {}) {
  const fetch = opts.fetch !== false;
  const pull = opts.pull !== false;
  const timeout = opts.timeout ?? 20000;
  const before = inspectGit(root);
  if (!before.isRepo) {
    return {
      before,
      after: before,
      sync: { state: 'not-a-git-repo', status: 'NOT VERIFIED', fetched: false, pulled: false, message: 'پوشهٔ جاری یک مخزن git نیست.' },
    };
  }
  if (!before.primaryRemote) {
    return {
      before,
      after: before,
      sync: {
        state: 'no-remote',
        status: 'BLOCKED',
        fetched: false,
        pulled: false,
        message: 'هیچ remote تنظیمی وجود ندارد؛ همگام‌سازی GitHub ممکن نیست.',
      },
    };
  }
  const remoteName = before.primaryRemote.name;
  if (!fetch) {
    return {
      before,
      after: before,
      sync: {
        state: 'not-fetched',
        status: 'NOT VERIFIED',
        fetched: false,
        pulled: false,
        message: 'بدون دریافت تغییرات remote، وضعیت همگام‌سازی تأییدنشده است.',
      },
    };
  }
  if (opts.offline) {
    return {
      before,
      after: before,
      sync: {
        state: 'skipped-offline',
        status: 'NOT VERIFIED',
        fetched: false,
        pulled: false,
        message: 'حالت آفلاین فعال است؛ همگام‌سازی بررسی نشد.',
      },
    };
  }
  const fetchRes = git(root, ['fetch', '--prune', '--no-tags', remoteName], { timeout });
  if (!fetchRes.ok) {
    return {
      before,
      after: inspectGit(root),
      remote: remoteName,
      sync: {
        state: 'fetch-failed',
        status: 'NOT VERIFIED',
        fetched: false,
        pulled: false,
        message: `دریافت از remote ناموفق بود: ${cleanError(fetchRes.stderr || fetchRes.error || 'unknown error')}`,
      },
    };
  }
  let after = inspectGit(root);
  let compareRef = after.upstream;
  if (!compareRef && after.branch && remoteBranchExists(root, remoteName, after.branch)) {
    compareRef = `${remoteName}/${after.branch}`;
  }
  if (!compareRef) {
    return {
      before,
      after,
      remote: remoteName,
      sync: {
        state: 'no-remote-branch',
        status: 'NOT VERIFIED',
        fetched: true,
        pulled: false,
        message: 'شاخهٔ محلی شاخهٔ متناظر روی remote ندارد؛ وضعیت عقب/جلو قابل تعیین نیست.',
      },
    };
  }
  let counts = compareCounts(root, 'HEAD', compareRef);
  if (!counts) {
    return {
      before,
      after,
      remote: remoteName,
      compareRef,
      sync: { state: 'compare-failed', status: 'NOT VERIFIED', fetched: true, pulled: false, message: 'مقایسهٔ شاخهٔ محلی با remote ناموفق بود.' },
    };
  }
  after = { ...after, comparedRef: compareRef, ahead: counts.ahead, behind: counts.behind };
  const { ahead, behind } = counts;

  if (ahead > 0 && behind > 0) {
    return {
      before,
      after,
      remote: remoteName,
      compareRef,
      sync: {
        state: 'diverged',
        status: 'BLOCKED',
        fetched: true,
        pulled: false,
        message: `شاخه‌های محلی و remote واگرا شده‌اند (${ahead} جلو، ${behind} عقب)؛ حل دستی لازم است و ادغام خودکار انجام نشد.`,
      },
    };
  }
  if (behind > 0 && (after.dirty || !pull)) {
    return {
      before,
      after,
      remote: remoteName,
      compareRef,
      sync: {
        state: after.dirty ? 'behind-dirty' : 'behind',
        status: after.dirty ? 'BLOCKED' : 'NOT VERIFIED',
        fetched: true,
        pulled: false,
        message: after.dirty
          ? 'شاخهٔ محلی از remote عقب است اما تغییرات ثبت‌نشده دارد؛ برای جلوگیری از بازنویسی، همگام‌سازی متوقف شد.'
          : 'شاخهٔ محلی از remote عقب است؛ اجرای مجدد با --pull برای fast-forward لازم است.',
      },
    };
  }
  if (behind > 0 && ahead === 0 && pull && !after.dirty) {
    const mergeRes = git(root, ['merge', '--ff-only', compareRef], { timeout });
    if (!mergeRes.ok) {
      return {
        before,
        after: inspectGit(root),
        remote: remoteName,
        compareRef,
        sync: {
          state: 'pull-failed',
          status: 'BLOCKED',
          fetched: true,
          pulled: false,
          message: `fast-forward ناموفق بود: ${cleanError(mergeRes.stderr || mergeRes.stdout || mergeRes.error)}`,
        },
      };
    }
    const finalState = inspectGit(root);
    return {
      before,
      after: finalState,
      remote: remoteName,
      compareRef,
      sync: {
        state: 'pulled',
        status: 'SYNCED',
        fetched: true,
        pulled: true,
        message: `تغییرات remote با fast-forward دریافت شد (${behind} commit).`,
      },
    };
  }
  if (ahead > 0) {
    return {
      before,
      after,
      remote: remoteName,
      compareRef,
      sync: {
        state: 'ahead',
        status: 'LOCAL_AHEAD',
        fetched: true,
        pulled: false,
        message: `${ahead} commit محلی Ahead است و هنوز به remote push نشده است.`,
      },
    };
  }
  return {
    before,
    after,
    remote: remoteName,
    compareRef,
    sync: {
      state: 'up-to-date',
      status: 'SYNCED',
      fetched: true,
      pulled: false,
      message: after.dirty
        ? 'شاخهٔ محلی با remote همگام است ولی تغییرات ثبت‌نشدهٔ محلی وجود دارد.'
        : 'شاخهٔ محلی با remote همگام است.',
    },
  };
}

export async function verifyGithubVisibility(root, opts = {}) {
  const repoInfo = inspectGit(root);
  if (!repoInfo.isRepo) {
    return { verified: false, private: null, visibility: null, reason: 'پوشهٔ جاری مخزن git نیست.' };
  }
  const remote =
    repoInfo.remotes.find((r) => r.name === opts.remote) ||
    repoInfo.primaryRemote;
  if (!remote) {
    return { verified: false, private: null, visibility: null, reason: 'هیچ remote تنظیمی وجود ندارد.' };
  }
  if (!remote.github) {
    return {
      verified: false,
      private: null,
      visibility: null,
      remote: remote.name,
      url: remote.url,
      reason: 'نشانی remote یک مخزن GitHub قابل‌تشخیص نیست.',
    };
  }
  const { owner, repo } = remote.github;
  const base = { remote: remote.name, repo: `${owner}/${repo}`, source: null, url: `https://github.com/${owner}/${repo}` };

  if (process.env.GITHUB_TOKEN) {
    try {
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
          'User-Agent': 'website-design-agent-framework',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        signal: AbortSignal.timeout(opts.timeout ?? 15000),
      });
      if (!res.ok) {
        return {
          ...base,
          source: 'GITHUB_TOKEN',
          verified: false,
          private: null,
          visibility: null,
          reason: `GitHub API پاسخ ${res.status} داد؛ دسترسی یا نام مخزن قابل‌تأیید نیست.`,
        };
      }
      const data = await res.json();
      const isPrivate = data.private === true || data.visibility === 'private';
      const visibility = String(data.visibility || (isPrivate ? 'private' : 'public')).toUpperCase();
      return {
        ...base,
        source: 'GITHUB_TOKEN',
        verified: true,
        private: isPrivate,
        visibility,
        unsafe: !isPrivate,
        reason: isPrivate ? 'مخزن خصوصی است (تأیید با GitHub API).' : 'هشدار: مخزن عمومی است.',
      };
    } catch (err) {
      return {
        ...base,
        source: 'GITHUB_TOKEN',
        verified: false,
        private: null,
        visibility: null,
        reason: `تماس با GitHub API ناموفق بود: ${String(err.message || err).slice(0, 200)}`,
      };
    }
  }

  const ghPath = findExecutable('gh');
  if (!ghPath) {
    return {
      ...base,
      source: null,
      verified: false,
      private: null,
      visibility: null,
      reason: 'نه GITHUB_TOKEN در محیط است و نه gh نصب است؛visibility مخزن قابل تأیید نیست.',
    };
  }
  const ghRes = run(ghPath, ['api', `repos/${owner}/${repo}`], { timeout: opts.timeout ?? 15000 });
  if (!ghRes.ok) {
    return {
      ...base,
      source: 'gh',
      verified: false,
      private: null,
      visibility: null,
      reason: `gh نتوانست اطلاعات مخزن را بگیرد: ${cleanError(ghRes.stderr || ghRes.error)}`,
    };
  }
  try {
    const data = JSON.parse(ghRes.stdout);
    const isPrivate = data.private === true || data.visibility === 'private';
    const visibility = String(data.visibility || (isPrivate ? 'private' : 'public')).toUpperCase();
    return {
      ...base,
      source: 'gh',
      verified: true,
      private: isPrivate,
      visibility,
      unsafe: !isPrivate,
      reason: isPrivate ? 'مخزن خصوصی است (تأیید با gh).' : 'هشدار: مخزن عمومی است.',
    };
  } catch {
    return { ...base, source: 'gh', verified: false, private: null, visibility: null, reason: 'پاسخ gh قابل‌تجزیه نبود.' };
  }
}

export function pushCurrentBranch(root, opts = {}) {
  const info = inspectGit(root);
  if (!info.isRepo) return { ok: false, status: 'NOT VERIFIED', message: 'مخزن git نیست.' };
  if (!info.primaryRemote) return { ok: false, status: 'BLOCKED', message: 'هیچ remote تنظیمی وجود ندارد.' };
  if (!info.branch) return { ok: false, status: 'NOT VERIFIED', message: 'HEAD جدا (detached) است؛ شاخهٔ مقصد مشخص نیست.' };
  if (info.dirty && !opts.allowDirty) {
    return { ok: false, status: 'BLOCKED', message: 'تغییرات ثبت‌نشده وجود دارد؛ ابتدا commit یا stash کنید.' };
  }
  const remote = opts.remote || info.primaryRemote.name;
  const res = git(root, ['push', '--porcelain', '-u', remote, info.branch], { timeout: opts.timeout ?? 60000 });
  if (!res.ok) {
    return {
      ok: false,
      status: 'FAIL',
      remote,
      branch: info.branch,
      message: `push ناموفق بود: ${cleanError(res.stderr || res.stdout || res.error)}`,
    };
  }
  return {
    ok: true,
    status: 'PUSHED',
    remote,
    branch: info.branch,
    message: `شاخهٔ \`${info.branch}\` به \`${remote}\` push شد.`,
    output: cleanError(res.stdout || res.stderr),
  };
}
