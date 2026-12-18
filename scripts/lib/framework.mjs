// Shared utilities for the Website Design Agent Framework scripts.
// Uses only Node.js built-ins so the framework runs on any platform with Node >= 18 and git.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SOURCE_ROOT = path.resolve(HERE, '..', '..');
export const MODES = ['public-master', 'private-project'];

/** Resolve the repository root from --root, FRAMEWORK_ROOT, or this script's repository. */
export function resolveRoot(explicit) {
  const value = explicit || process.env.FRAMEWORK_ROOT || SOURCE_ROOT;
  return path.resolve(String(value));
}

export function toPosix(p) {
  return String(p).split(path.sep).join('/');
}

export function relPosix(root, abs) {
  return toPosix(path.relative(root, abs));
}

export function readFrameworkMode(root = SOURCE_ROOT) {
  try {
    const mode = fs.readFileSync(path.join(root, '.framework-mode'), 'utf8').trim();
    return MODES.includes(mode) ? mode : 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Minimal argv parser: --key value | --key=value | --flag | positionals. Repeated flags become arrays. */
export function parseArgs(argv = process.argv.slice(2)) {
  const args = { _: [] };
  const set = (key, value) => {
    if (Object.prototype.hasOwnProperty.call(args, key)) {
      if (Array.isArray(args[key])) args[key].push(value);
      else args[key] = [args[key], value];
    } else {
      args[key] = value;
    }
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      args._.push(arg);
      continue;
    }
    const body = arg.slice(2);
    if (!body) continue;
    const eq = body.indexOf('=');
    if (eq !== -1) {
      set(body.slice(0, eq), body.slice(eq + 1));
      continue;
    }
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      set(body, next);
      i++;
    } else {
      set(body, true);
    }
  }
  return args;
}

export function listArg(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function readJsonIfExists(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw err;
  }
}

export function readJson(file, fallback) {
  if (!fs.existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`File not found: ${file}`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeJson(file, data) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return file;
}

export function writeText(file, text) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, text, 'utf8');
  return file;
}

export function isoDate(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function isoNow() {
  return new Date().toISOString();
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function safeReadText(file, maxBytes = 200 * 1024) {
  const buf = fs.readFileSync(file);
  const slice = buf.length > maxBytes ? buf.subarray(0, maxBytes) : buf;
  if (slice.includes(0)) return { binary: true, text: '' };
  return { binary: false, text: slice.toString('utf8'), truncated: buf.length > maxBytes };
}

const DEFAULT_SKIP_DIRS = new Set(['.git', 'node_modules', '_tmp', 'cache', '.framework-cache']);

/** Recursively list files under dir (posix relative paths), skipping dependency/VCS/scratch folders. */
export function walkFiles(dir, opts = {}) {
  const skip = opts.skipDirs || DEFAULT_SKIP_DIRS;
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const visit = (current) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) visit(path.join(current, entry.name));
      } else if (entry.isFile()) {
        out.push(toPosix(path.relative(dir, path.join(current, entry.name))));
      }
    }
  };
  visit(dir);
  return out.sort();
}

export function copyFileIfMissing(src, dst) {
  if (fs.existsSync(dst)) return false;
  ensureDir(path.dirname(dst));
  fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL);
  return true;
}

export function run(cmd, args = [], opts = {}) {
  const timeout = opts.timeout ?? 20000;
  const res = spawnSync(cmd, args, {
    cwd: opts.cwd,
    encoding: 'utf8',
    timeout,
    windowsHide: true,
    env: {
      ...process.env,
      ...(opts.env || {}),
      GIT_TERMINAL_PROMPT: opts.env?.GIT_TERMINAL_PROMPT ?? '0',
      GIT_ASKPASS: opts.env?.GIT_ASKPASS ?? 'echo',
    },
  });
  return {
    ok: !res.error && res.status === 0,
    status: res.status === null ? -1 : res.status,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
    error: res.error ? res.error.message : null,
  };
}

export function git(root, args = [], opts = {}) {
  return run('git', ['-C', root, ...args], opts);
}

/**
 * Build git commit args that fall back to a framework identity when the repo (and global config)
 * has no user.name/user.email — e.g. fresh CI runners or a brand-new `git init` directory.
 */
export function gitCommitArgs(root, args = []) {
  const name = git(root, ['config', 'user.name']);
  const email = git(root, ['config', 'user.email']);
  const hasIdentity = Boolean(name.ok && name.stdout && email.ok && email.stdout);
  if (hasIdentity) return ['commit', ...args];
  return [
    '-c', 'user.name=Website Design Agent Framework',
    '-c', 'user.email=framework@localhost',
    'commit', ...args,
  ];
}

/** Find an executable by name on PATH (cross-platform), without spawning a shell. */
export function findExecutable(name) {
  if (!name) return null;
  if (name.includes('/') || name.includes('\\') || /^[A-Za-z]:/.test(name)) {
    return fs.existsSync(name) ? name : null;
  }
  const pathVar = process.env.PATH || '';
  const exts =
    process.platform === 'win32'
      ? (process.env.PATHEXT || '.EXE;.CMD;.BAT;.COM').split(';').filter(Boolean)
      : [''];
  for (const dir of pathVar.split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const candidate = path.join(dir, name + ext);
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // ignore unreadable PATH entries
      }
    }
  }
  return null;
}

export function cleanVersionLine(output) {
  return String(output || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean) || '';
}

/** Remove credentials from URLs before printing or recording remotes. */
export function sanitizeUrl(url) {
  if (!url) return url;
  let out = String(url);
  out = out.replace(/\/\/[^/@\s]+@/g, '//');
  out = out.replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]+/g, '$1<redacted>');
  return out;
}

export function escapeCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' <br> ')
    .replace(/\|/g, '\\|')
    .trim();
}

/** Active documentation directory: project docs in a private project, framework docs otherwise. */
export function activeDocsDir(root, mode = readFrameworkMode(root), scope) {
  if (scope === 'framework') return path.join(root, 'docs');
  if (scope === 'project') return path.join(root, 'docs', 'project');
  if (mode === 'private-project' && fs.existsSync(path.join(root, 'docs', 'project'))) {
    return path.join(root, 'docs', 'project');
  }
  return path.join(root, 'docs');
}
