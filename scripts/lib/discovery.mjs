// Client input discovery and indexing. Never modifies or moves original client files.
import fs from 'node:fs';
import path from 'node:path';
import {
  SOURCE_ROOT,
  isoNow,
  readFrameworkMode,
  relPosix,
  sha256File,
  toPosix,
  walkFiles,
  writeJson,
  writeText,
} from './framework.mjs';

const GROUP_BY_PREFIX = {
  '00-PROJECT-BRIEF': 'brief',
  '01-BRAND-IDENTITY': 'brand',
  '02-CONTENT': 'content',
  '03-VISUAL-ASSETS': 'visual-assets',
  '04-DESIGN-REFERENCES': 'design-references',
  '05-FUNCTIONAL-REQUIREMENTS': 'functional',
  '06-TECHNICAL-INFORMATION': 'technical',
  '07-SEO-AND-PERFORMANCE': 'seo-performance',
  '08-CLIENT-FEEDBACK': 'feedback',
  '09-ADDITIONAL-FILES': 'additional',
};

const EXT_GROUPS = {
  text: new Set(['.md', '.markdown', '.txt', '.json', '.csv', '.tsv', '.html', '.htm', '.xml', '.yaml', '.yml', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.css', '.scss', '.less', '.php', '.py', '.rb', '.java', '.swift', '.sql', '.env', '.ini', '.toml', '.log']),
  image: new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.bmp', '.tif', '.tiff', '.ico', '.svg']),
  video: new Set(['.mp4', '.mov', '.webm', '.avi', '.mkv', '.m4v']),
  audio: new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac']),
  font: new Set(['.woff', '.woff2', '.ttf', '.otf', '.eot']),
  pdf: new Set(['.pdf']),
  office: new Set(['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.odt', '.ods', '.odp', '.rtf']),
  archive: new Set(['.zip', '.rar', '.7z', '.tar', '.gz']),
  design: new Set(['.fig', '.sketch', '.psd', '.ai', '.xd', '.eps', '.indd']),
  data: new Set(['.sqlite', '.db', '.sql']),
};

const IGNORED_INPUT_FILES = new Set([
  'README.md',
  '.gitignore',
  '.gitkeep',
  'project-profile.json',
]);

export function classifyFile(relPath) {
  const posix = toPosix(relPath);
  const ext = path.extname(posix).toLowerCase();
  const prefix = posix.split('/')[0];
  const group = GROUP_BY_PREFIX[prefix] || 'uncategorized';
  let category = 'other';
  for (const [name, set] of Object.entries(EXT_GROUPS)) {
    if (set.has(ext)) {
      category = name;
      break;
    }
  }
  if (group === 'visual-assets' && category === 'other') category = 'visual';
  if (group === 'design-references' && category === 'other') category = 'reference';
  const extractable = category === 'text';
  return {
    ext,
    group,
    category,
    extractable,
    isSvg: ext === '.svg',
    needsManualExtraction: ['pdf', 'office', 'archive', 'design', 'data'].includes(category),
  };
}

function imageDimensions(file, ext) {
  try {
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(32);
    const bytes = fs.readSync(fd, buf, 0, 32, 0);
    fs.closeSync(fd);
    if (ext === '.png' && bytes >= 24 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    if (ext === '.gif' && bytes >= 10 && buf.slice(0, 3).toString('ascii') === 'GIF') {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
  } catch {
    // ignore unreadable header
  }
  return null;
}

function extractTextInfo(text) {
  const clean = String(text || '');
  const headings = [];
  for (const line of clean.split(/\r?\n/)) {
    const match = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) {
      headings.push(match[1].trim());
      if (headings.length >= 25) break;
    }
  }
  const noComments = clean.replace(/<!--[\s\S]*?-->/g, ' ');
  const stripped = noComments
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/gm, ' ')
    .replace(/^\s*>\s?/gm, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`~\[\]()>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const title =
    headings[0] ||
    clean
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('<!--')) ||
    '';
  const words = stripped ? stripped.split(/\s+/).length : 0;
  return {
    title: title.slice(0, 120),
    headings,
    excerpt: stripped.slice(0, 320),
    wordCount: words,
    templateMarker: /<!--\s*framework:template\s*-->/.test(clean),
  };
}

export function discoverClientInput(root = SOURCE_ROOT) {
  const inputDir = path.join(root, 'client-input');
  const mode = readFrameworkMode(root);
  const generatedAt = isoNow();
  const warnings = [];
  const files = [];
  if (!fs.existsSync(inputDir)) {
    return {
      schemaVersion: 1,
      generatedAt,
      mode,
      inputDir: 'client-input',
      totalFiles: 0,
      totalBytes: 0,
      byGroup: {},
      byCategory: {},
      files: [],
      warnings: ['پوشهٔ client-input وجود ندارد.'],
      assetIndexPath: null,
      markdownPath: null,
    };
  }
  const all = walkFiles(inputDir);
  for (const relPath of all) {
    const parts = relPath.split('/');
    if (parts.some((p) => p === '.git')) continue;
    if (parts.length === 1 && IGNORED_INPUT_FILES.has(relPath)) continue;
    if (parts.some((p) => p.startsWith('.') && p !== '.gitkeep')) continue;
    const abs = path.join(inputDir, relPath);
    let stat;
    try {
      stat = fs.statSync(abs);
      if (!stat.isFile()) continue;
    } catch {
      continue;
    }
    const kind = classifyFile(relPath);
    const entry = {
      path: `client-input/${relPath}`,
      relativePath: relPath,
      group: kind.group,
      category: kind.category,
      extension: kind.ext,
      sizeBytes: stat.size,
      sizeKB: Math.round((stat.size / 1024) * 10) / 10,
      modifiedAt: stat.mtime.toISOString(),
      sha256: stat.size <= 50 * 1024 * 1024 ? sha256File(abs) : null,
      extractable: kind.extractable,
      needsManualExtraction: kind.needsManualExtraction,
      truncated: false,
      title: '',
      headings: [],
      excerpt: '',
      wordCount: 0,
      templateMarker: false,
      dimensions: null,
    };
    if (kind.category === 'image') entry.dimensions = imageDimensions(abs, kind.ext);
    if (kind.extractable) {
      const maxBytes = 200 * 1024;
      const buf = fs.readFileSync(abs);
      const slice = buf.length > maxBytes ? buf.subarray(0, maxBytes) : buf;
      if (slice.includes(0)) {
        entry.extractable = false;
        entry.needsManualExtraction = true;
        warnings.push(`${entry.path}: محتوای دودویی/ناشناخته؛ استخراج خودکار ممکن نیست.`);
      } else {
        entry.truncated = buf.length > maxBytes;
        Object.assign(entry, extractTextInfo(slice.toString('utf8')));
        if (entry.truncated) warnings.push(`${entry.path}: برای فهرست‌سازی فقط بخش ابتدایی متن خوانده شد.`);
      }
    } else if (kind.needsManualExtraction) {
      warnings.push(`${entry.path}: استخراج خودکار ندارد؛ محتوای آن باید دستی بررسی شود.`);
    }
    if (stat.size > 50 * 1024 * 1024) {
      warnings.push(`${entry.path}: فایل بزرگ‌تر از ۵۰ مگابایت؛ هش محاسبه نشد.`);
    }
    files.push(entry);
  }
  const byGroup = {};
  const byCategory = {};
  let totalBytes = 0;
  for (const f of files) {
    totalBytes += f.sizeBytes;
    byGroup[f.group] = (byGroup[f.group] || 0) + 1;
    byCategory[f.category] = (byCategory[f.category] || 0) + 1;
  }
  return {
    schemaVersion: 1,
    generatedAt,
    mode,
    inputDir: 'client-input',
    totalFiles: files.length,
    totalBytes,
    byGroup,
    byCategory,
    files,
    warnings,
  };
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function renderExcerpt(entry) {
  if (entry.excerpt) return entry.excerpt.slice(0, 180).replace(/\|/g, '\\|');
  if (entry.dimensions) return `${entry.dimensions.width}×${entry.dimensions.height}px`;
  if (entry.needsManualExtraction) return 'نیازمند بررسی دستی';
  return '—';
}

export function renderAssetIndexMarkdown(report) {
  const lines = [
    '# فهرست خودکار ورودی‌های مشتری',
    '',
    `> تولیدشده در ${report.generatedAt} | حالت مخزن: \`${report.mode}\` | فایل‌ها: ${report.totalFiles} | حجم کل: ${kb(report.totalBytes)}`,
    '',
  ];
  if (!report.totalFiles) {
    lines.push('_هنوز فایلی در `client-input/` ثبت نشده است._', '');
  } else {
    lines.push('## شمارش بر اساس دسته', '', '| دسته | تعداد |', '| --- | --- |');
    for (const [group, count] of Object.entries(report.byGroup).sort()) {
      lines.push(`| ${group} | ${count} |`);
    }
    lines.push('', '## فایل‌ها', '', '| فایل | دسته | حجم | عنوان/خلاصه | پرچم |', '| --- | --- | --- | --- | --- |');
    for (const f of report.files) {
      const flags = [];
      if (f.templateMarker) flags.push('نشانگر قالب');
      if (f.needsManualExtraction) flags.push('بررسی دستی');
      if (f.truncated) flags.push('متن ناقص');
      lines.push(
        `| \`${f.path}\` | ${f.category} | ${kb(f.sizeBytes)} | ${renderExcerpt(f)} | ${flags.join('، ') || '—'} |`,
      );
    }
    lines.push('');
  }
  if (report.warnings?.length) {
    lines.push('## هشدارها', '');
    for (const w of report.warnings) lines.push(`- ${w}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function writeAssetIndex(root = SOURCE_ROOT, report, outDir) {
  const dir = outDir ? path.resolve(outDir) : path.join(root, 'workspace');
  const jsonPath = path.join(dir, 'asset-index.json');
  const mdPath = path.join(dir, 'asset-index.md');
  writeJson(jsonPath, report);
  writeText(mdPath, renderAssetIndexMarkdown(report));
  return {
    assetIndexPath: relPosix(root, jsonPath),
    markdownPath: relPosix(root, mdPath),
  };
}
