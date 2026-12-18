// Shared helpers for the WebDoc QA toolkit.
// No external side effects: every tool spins up its own tiny static server for local files.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');
export const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');
export const DEFAULT_TARGET = 'prototype/index.html';

export const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
  { name: 'tablet', width: 768, height: 1024, isMobile: false, hasTouch: true },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
];

export function selectViewports(list) {
  if (!list) return VIEWPORTS;
  const wanted = String(list)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const selected = wanted.map((w) => {
    const byName = VIEWPORTS.find((v) => v.name === w);
    if (byName) return byName;
    const width = Number(w);
    if (Number.isFinite(width) && width > 0) {
      return {
        name: width >= 1200 ? 'desktop' : width >= 700 ? 'tablet' : 'mobile',
        width,
        height: width >= 1200 ? 900 : width >= 700 ? 1024 : 844,
        isMobile: width < 700,
        hasTouch: width < 1024,
      };
    }
    throw new Error(`Unknown viewport "${w}". Use desktop, tablet, mobile, or a pixel width.`);
  });
  return selected;
}

/** Minimal argv parser: --key value | --key=value | --flag */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    let key;
    let value;
    if (eq !== -1) {
      key = arg.slice(2, eq);
      value = arg.slice(eq + 1);
    } else {
      key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        value = next;
        i++;
      } else {
        value = true;
      }
    }
    out[key] = value;
  }
  return out;
}

export function nowIso() {
  return new Date().toISOString();
}

export function writeJson(file, data) {
  const abs = path.resolve(ROOT, file);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return abs;
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(path.resolve(ROOT, file), 'utf8'));
}

export function readJsonIfExists(file) {
  const abs = path.resolve(ROOT, file);
  if (!fs.existsSync(abs)) return null;
  try {
    return JSON.parse(fs.readFileSync(abs, 'utf8'));
  } catch {
    return null;
  }
}

export function rel(abs) {
  return path.relative(ROOT, abs).split(path.sep).join('/');
}

export function fmtKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

/** Serve a directory on an ephemeral 127.0.0.1 port (read-only GET/HEAD). */
export async function startStaticServer(rootDir) {
  const base = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' });
        res.end('Method Not Allowed');
        return;
      }
      const url = new URL(req.url, 'http://127.0.0.1');
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';
      const abs = path.resolve(base, '.' + pathname);
      if (!abs.startsWith(base + path.sep) && abs !== base) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      let stat;
      try {
        stat = fs.statSync(abs);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      const file = stat.isDirectory() ? path.join(abs, 'index.html') : abs;
      fs.readFile(file, (err, buf) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'Content-Length': buf.length,
          'Cache-Control': 'no-store',
        });
        if (req.method === 'HEAD') res.end();
        else res.end(buf);
      });
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal error: ' + err.message);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

/**
 * Resolve a CLI target (URL or path relative to repo root) to a loadable URL.
 * Local files are served over HTTP so fonts/modules behave exactly like production.
 */
export async function openTarget(targetArg) {
  const target = targetArg || DEFAULT_TARGET;
  if (/^https?:\/\//i.test(target)) {
    return { target, url: target, kind: 'url', close: async () => {} };
  }
  let abs = path.resolve(ROOT, target);
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html');
  if (!fs.existsSync(abs)) throw new Error(`Target not found: ${abs}`);
  const insideRoot = !path.relative(ROOT, abs).startsWith('..');
  const serveDir = insideRoot ? ROOT : path.dirname(abs);
  const relPath = path.relative(serveDir, abs).split(path.sep).map(encodeURIComponent).join('/');
  const srv = await startStaticServer(serveDir);
  return {
    target,
    url: `${srv.baseUrl}/${relPath}`,
    kind: 'file',
    absPath: abs,
    close: srv.close,
  };
}

const CHROME_CANDIDATES = {
  win32: [
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft/Edge/Application/msedge.exe'),
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft/Edge/Application/msedge.exe'),
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
};

export function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = (CHROME_CANDIDATES[process.platform] || []).filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    'No Chrome/Edge executable found. Install Chrome or set CHROME_PATH to a Chromium-based browser.',
  );
}

export async function launchBrowser() {
  const { chromium } = await import('playwright-core');
  const executablePath = findChrome();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb'],
  });
  const version = browser.version();
  return { browser, executablePath, version };
}

export async function newPage(browser, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: viewport.isMobile,
    hasTouch: viewport.hasTouch,
    deviceScaleFactor: 1,
    locale: 'fa-IR',
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  return { context, page };
}

export async function settlePage(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await page.waitForTimeout(350);
}

export function exitForFailedChecks(failed) {
  process.exitCode = failed > 0 ? 1 : 0;
}

export { pathToFileURL };
