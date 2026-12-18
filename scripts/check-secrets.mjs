#!/usr/bin/env node
// Secret and public/private boundary scanner. Never prints raw secret values.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  git,
  parseArgs,
  readFrameworkMode,
  resolveRoot,
  toPosix,
  walkFiles,
} from './lib/framework.mjs';

const TEXT_LIMIT = 2 * 1024 * 1024;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '.framework-cache']);

const CONTENT_PATTERNS = [
  { id: 'private-key-block', severity: 'high', re: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g },
  { id: 'aws-access-key-id', severity: 'high', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: 'github-token', severity: 'high', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g },
  { id: 'anthropic-key', severity: 'high', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { id: 'openai-style-key', severity: 'high', re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/g },
  { id: 'google-api-key', severity: 'high', re: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { id: 'slack-token', severity: 'high', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  { id: 'stripe-secret-key', severity: 'high', re: /\bsk_live_[0-9A-Za-z]{16,}\b/g },
];

const GENERIC_ASSIGNMENT =
  /\b(password|passwd|pwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key)\b\s*[:=]\s*(?:"([^"\r\n]{8,200})"|'([^'\r\n]{8,200})'|([^\s#;,]{8,200}))/gi;

function isPlaceholder(value) {
  const s = String(value || '').trim();
  if (!s) return true;
  if (/^(\*+|x+|X+|\.{3,}|-+|<[^>]+>|\$\{[^}]+\}|\$[A-Z_][A-Z0-9_]*|%[A-Z_]+%|\[[^\]]+\]|\{\{.*\}\})$/.test(s)) return true;
  if (/^(example|placeholder|changeme|change[-_]?me|dummy|fake|sample|redacted|not[-_]?a[-_]?secret|test(?:ing)?|todo|none|null|undefined|true|false)$/i.test(s)) return true;
  if (/^(?:YOUR|REPLACE|CHANGE)[-_A-Z0-9]*$/i.test(s)) return true;
  if (s.includes('process.env') || s.includes('os.environ') || s.includes('import.meta.env')) return true;
  return false;
}

function isCommentLine(line) {
  const t = line.trimStart();
  return t.startsWith('#') || t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('<!--') || t.startsWith('--');
}

export function scanText(text, relPath = '<text>') {
  const findings = [];
  const lines = String(text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of CONTENT_PATTERNS) {
      pattern.re.lastIndex = 0;
      let m;
      while ((m = pattern.re.exec(line))) {
        findings.push({
          file: relPath,
          line: i + 1,
          rule: pattern.id,
          severity: pattern.severity,
          preview: '<redacted>',
        });
      }
    }
    if (!isCommentLine(line)) {
      GENERIC_ASSIGNMENT.lastIndex = 0;
      let m;
      while ((m = GENERIC_ASSIGNMENT.exec(line))) {
        const value = m[2] ?? m[3] ?? m[4] ?? '';
        const key = m[1] || 'secret';
        if (!isPlaceholder(value)) {
          findings.push({
            file: relPath,
            line: i + 1,
            rule: `generic-assignment:${key.toLowerCase()}`,
            severity: 'medium',
            preview: '<redacted>',
          });
        }
      }
    }
  }
  return findings;
}

function listCandidateFiles(root) {
  const probe = git(root, ['rev-parse', '--is-inside-work-tree']);
  if (probe.ok && probe.stdout === 'true') {
    const res = git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
    if (res.ok) {
      return res.stdout
        .split('\0')
        .map((s) => s.trim())
        .filter(Boolean)
        .map(toPosix)
        .sort();
    }
  }
  return walkFiles(root, { skipDirs: SKIP_DIRS });
}

function pathFindings(relPath, mode) {
  const findings = [];
  const posix = toPosix(relPath);
  const base = path.posix.basename(posix).toLowerCase();
  const ext = path.posix.extname(posix).toLowerCase();
  const add = (rule, severity = 'high') => findings.push({ file: posix, line: 0, rule, severity, preview: '<path>' });

  if (/^\.env(\..+)?$/.test(base) && base !== '.env.example') add('forbidden-env-file');
  if (['.npmrc', '.pypirc', '.netrc', 'id_rsa', 'id_ed25519', '.htpasswd'].includes(base)) add('forbidden-credential-file');
  if (['.pem', '.key', '.p12', '.pfx', '.kdbx', '.sqlite', '.db'].includes(ext)) add('forbidden-secret-or-db-extension');
  if (/(^|\/)(node_modules|qa\/node_modules)(\/|$)/.test(posix)) add('tracked-dependencies');
  if (/(^|\/)(_tmp|\.framework-cache)(\/|$)/.test(posix)) add('tracked-scratch-file', 'medium');

  const publicAllowed =
    /^(?:client-input|workspace)\/(?:README\.md|\.gitignore|(?:.*\/)?\.gitkeep)$/.test(posix);
  if (mode === 'public-master') {
    if (posix.startsWith('client-input/') && !publicAllowed) add('public-master-client-input');
    if (posix.startsWith('workspace/') && !publicAllowed) add('public-master-generated-output');
  }
  return findings;
}

function scanFileContent(absFile, relPath) {
  let stat;
  try {
    stat = fs.statSync(absFile);
  } catch {
    return [];
  }
  if (!stat.isFile() || stat.size === 0) return [];
  const ext = path.extname(relPath).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.mp4', '.mov', '.webm', '.pdf', '.zip', '.gz'].includes(ext)) {
    return [];
  }
  const fd = fs.openSync(absFile, 'r');
  const probe = Buffer.alloc(Math.min(8192, stat.size));
  fs.readSync(fd, probe, 0, probe.length, 0);
  fs.closeSync(fd);
  if (probe.includes(0)) return [];
  const size = Math.min(stat.size, TEXT_LIMIT);
  const buf = Buffer.alloc(size);
  const fd2 = fs.openSync(absFile, 'r');
  fs.readSync(fd2, buf, 0, size, 0);
  fs.closeSync(fd2);
  return scanText(buf.toString('utf8'), relPath);
}

export function scanRepository(root) {
  const mode = readFrameworkMode(root);
  const candidates = listCandidateFiles(root);
  const findings = [];
  for (const relPath of candidates) {
    const abs = path.join(root, relPath);
    if (!fs.existsSync(abs)) continue;
    findings.push(...pathFindings(relPath, mode));
    findings.push(...scanFileContent(abs, relPath));
  }
  // Deduplicate identical file/line/rule entries.
  const seen = new Set();
  const unique = [];
  for (const f of findings) {
    const key = `${f.file}:${f.line}:${f.rule}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(f);
  }
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    mode,
    scannedFiles: candidates.length,
    ok: unique.length === 0,
    findings: unique,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const args = parseArgs();
  const root = resolveRoot(args.root);
  if (args.help) {
    console.log(`Usage: node scripts/check-secrets.mjs [--json] [--root DIR]

Scans tracked and untracked non-ignored files (or all files outside git) for:
- credential/secret patterns (private keys, provider tokens, generic secret assignments),
- forbidden credential/database files,
- tracked dependencies or scratch files,
- client-input/workspace files in a public-master repository.

Exit codes: 0 clean; 1 findings; 2 scan error.`);
    process.exit(0);
  }
  try {
    const report = scanRepository(root);
    if (args.json) {
      console.log(JSON.stringify(report, null, 2));
    } else if (report.ok) {
      console.log(`[secrets] OK — scanned ${report.scannedFiles} file(s), 0 findings (mode: ${report.mode}).`);
    } else {
      console.error(`[secrets] ${report.findings.length} finding(s) across ${report.scannedFiles} scanned file(s) (mode: ${report.mode}):`);
      for (const f of report.findings) {
        const where = f.line ? `${f.file}:${f.line}` : f.file;
        console.error(`  - [${f.severity}] ${f.rule} at ${where} ${f.preview}`);
      }
      console.error('Remove or rotate the secret and unstage/untrack forbidden files before committing.');
    }
    process.exit(report.ok ? 0 : 1);
  } catch (err) {
    console.error(`[secrets] scan failed: ${err.message}`);
    process.exit(2);
  }
}
