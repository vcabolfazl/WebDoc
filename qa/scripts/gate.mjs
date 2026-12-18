#!/usr/bin/env node
// Evidence-based final gate: combines automated reports + the human/reviewer record (review.json)
// into PASS / FAIL / NOT VERIFIED. Never invents evidence: missing evidence => NOT VERIFIED.
// Usage: node qa/scripts/gate.mjs [--reports qa/reports] [--review qa/reports/review.json]
//          [--remediation qa/remediation-map.json] [--out qa/reports/gate-report.json]
// Exit codes: 0 = PASS, 1 = FAIL, 2 = NOT VERIFIED
import path from 'node:path';
import { ROOT, parseArgs, nowIso, readJsonIfExists, writeJson } from './_shared.mjs';

const args = parseArgs();
const reportsDir = String(args.reports || 'qa/reports').replace(/\\/g, '/').replace(/\/+$/, '');
const reviewFile = args.review || `${reportsDir}/review.json`;
const remediationFile = args.remediation || 'qa/remediation-map.json';
const out = args.out || `${reportsDir}/gate-report.json`;

const FILES = {
  design: `${reportsDir}/design-audit.json`,
  tokens: `${reportsDir}/design-system-audit.json`,
  runtime: `${reportsDir}/runtime-audit.json`,
  axe: `${reportsDir}/axe-report.json`,
  screenshots: `${reportsDir}/screenshot-report.json`,
  review: reviewFile,
};

const WEIGHTS = {
  artDirection: { max: 20, label: 'کارگردانی هنری و خلاقیت' },
  visualDesign: { max: 20, label: 'طراحی بصری و ترکیببندی' },
  uiTypography: { max: 15, label: 'رابط کاربری و تایپوگرافی' },
  uxUsability: { max: 15, label: 'تجربه و کاربردپذیری' },
  motion: { max: 10, label: 'حرکت و جزئیات بصری' },
  responsive: { max: 10, label: 'طراحی واکنشگرا' },
  technical: { max: 10, label: 'کیفیت فنی و کارایی' },
};
const THRESHOLD = 85;

const data = {};
const evidence = {};
for (const [key, file] of Object.entries(FILES)) {
  const value = readJsonIfExists(file);
  data[key] = value;
  evidence[key] = {
    file,
    status: value ? 'present' : 'missing',
    generatedAt: value?.generatedAt || value?.reviewedAt || null,
    target: value?.target || value?.source?.html || null,
  };
}
const remediation = readJsonIfExists(remediationFile);

const gate = {
  A: { title: 'کارکرد (Functionality)', status: 'pass', reasons: [], basis: [] },
  B: { title: 'دسترسپذیری (Accessibility)', status: 'pass', reasons: [], basis: [] },
  C: { title: 'رفتار واکنشگرا (Responsive)', status: 'pass', reasons: [], basis: [] },
  D: { title: 'یکپارچگی فنی (Technical Integrity)', status: 'pass', reasons: [], basis: [] },
  E: { title: 'ویرایشپذیری المنتور (Elementor Editability)', status: 'pass', reasons: [], basis: [] },
  F: { title: 'کارایی (Performance)', status: 'pass', reasons: [], basis: [] },
};

const review = data.review;
const kind = typeof review?.kind === 'string' && review.kind.trim() ? review.kind.trim().toLowerCase() : 'unknown';
const missing = Object.entries(evidence).filter(([, e]) => e.status === 'missing').map(([k]) => k);
const autoMissing = ['design', 'tokens', 'runtime', 'axe', 'screenshots'].filter((k) => evidence[k].status === 'missing');

function fail(g, reason) {
  g.reasons.push(reason);
  g.status = 'fail';
}
function notVerified(g, reason) {
  if (g.status === 'fail') return;
  g.reasons.push(reason);
  g.status = 'not_verified';
}
function passNote(g, reason) {
  g.basis.push(reason);
}

/* ---------------- Automated evidence ---------------- */
const runtimeFailed = [];
if (data.runtime?.viewports) {
  for (const vp of data.runtime.viewports) {
    for (const c of vp.checks || []) {
      if (!c.pass && c.severity !== 'warn') runtimeFailed.push({ viewport: vp.viewport, ...c });
    }
  }
}
const failedWithCode = (codes) => runtimeFailed.filter((c) => codes.includes(c.code));
const fmtChecks = (list) => list.map((c) => `${c.viewport}:${c.id} (${c.code}) — ${c.detail}`).join(' | ');

// Gate A — Functionality
if (evidence.runtime.status === 'missing') notVerified(gate.A, 'گزارش runtime-audit موجود نیست.');
else {
  const fnFails = failedWithCode(['RT-anchor-missing', 'RT-image-broken', 'RT-scenario']);
  const generalErrors = failedWithCode(['RT-page-error']);
  if (fnFails.length) fail(gate.A, `بررسیهای کارکردی ناموفق: ${fmtChecks(fnFails)}`);
  if (generalErrors.length) fail(gate.A, `خطای اجرای صفحه میتواند کارکرد را مختل کند: ${fmtChecks(generalErrors)}`);
  if (!fnFails.length && !generalErrors.length) passNote(gate.A, 'بررسیهای خودکار کارکرد (لنگرها، تصاویر، سناریوی تعامل) موفق بودند.');
}
if (evidence.review.status === 'missing') notVerified(gate.A, 'رکورد بازبینی (review.json) موجود نیست؛ گیت دستی A تأیید نشده.');
else if (!review?.scenarioRan) notVerified(gate.A, 'در review.json تأیید نشده که سناریوی کارکردی/فرمها اجرا شده است.');
else passNote(gate.A, 'بازبین اجرای جریانهای اصلی (ناوبری، تبها، فرم) را تأیید کرده است.');

// Gate B — Accessibility
let axeIncompleteNote = '';
if (evidence.axe.status === 'missing') notVerified(gate.B, 'گزارش axe-report.json موجود نیست.');
else {
  const s = data.axe.summary || {};
  if ((s.seriousOrCritical || 0) > 0) fail(gate.B, `axe: ${s.byImpact?.critical || 0} critical و ${s.byImpact?.serious || 0} serious نقض (${data.axe.violations?.map((v) => v.id).join(', ')})`);
  else passNote(gate.B, `axe (${data.axe.axeVersion}): بدون نقض critical/serious؛ ${s.byImpact?.moderate || 0} moderate و ${s.byImpact?.minor || 0} minor.`);
  if ((s.byImpact?.moderate || 0) + (s.byImpact?.minor || 0) > 0) gate.B.reasons.push('نقضهای moderate/minor باید رفع یا با دلیل ثبت شوند.');
  if ((s.incompleteRules || 0) > 0) {
    const ids = [...new Set((data.axe.viewports || []).flatMap((v) => (v.incompleteDetails || []).map((d) => d.id)))];
    axeIncompleteNote = `axe incomplete rules: ${s.incompleteRules}${ids.length ? ` (${ids.join(', ')})` : ''}`;
    passNote(gate.B, `${axeIncompleteNote}؛ این موارد فقط با تأیید دستی کنتراست در review.json پوشش داده میشوند.`);
  }
}
if (evidence.runtime.status === 'missing') notVerified(gate.B, 'گزارش runtime-audit موجود نیست؛ اندازهٔ هدفهای لمسی تأیید نشد.');
else {
  const sizeFails = failedWithCode(['RT-target-size']);
  if (sizeFails.length) fail(gate.B, `اندازهٔ هدفهای لمسی: ${fmtChecks(sizeFails)}`);
  else passNote(gate.B, 'اندازهٔ همهٔ هدفهای لمسی بررسیشده ≥ ۲۴×۲۴ پیکسل است.');
}
if (evidence.design.status === 'missing') notVerified(gate.B, 'گزارش design-audit.json موجود نیست.');
else if (data.design.summary?.errors > 0) {
  const acc = (data.design.checks || []).filter((c) => !c.pass && c.severity === 'error' && c.group === 'accessibility');
  if (acc.length) fail(gate.B, `design-audit (دسترسپذیری): ${acc.map((c) => c.id).join(', ')}`);
}
if (evidence.review.status === 'missing') notVerified(gate.B, `بازبینی دستی دسترسپذیری (کیبورد، فوکوس، کنتراست) ثبت نشده${axeIncompleteNote ? `؛ ${axeIncompleteNote} بدون تأیید دستی باقی میماند` : ''}.`);
else if (!review?.manualChecks?.keyboard || !review?.manualChecks?.focusVisible || !review?.manualChecks?.contrast) {
  notVerified(gate.B, `چکهای دستی کیبورد/فوکوس/کنتراست در review.json کامل نیست${axeIncompleteNote ? `؛ ${axeIncompleteNote} پوشش داده نشده است` : ''}.`);
} else passNote(gate.B, `چکهای دستی کیبورد، نمایانبودن فوکوس و کنتراست تأیید شدهاند${axeIncompleteNote ? ` و ${axeIncompleteNote} را پوشش میدهند` : ''}.`);

// Gate C — Responsive
if (evidence.runtime.status === 'missing') notVerified(gate.C, 'گزارش runtime-audit موجود نیست.');
else {
  const of = failedWithCode(['RT-overflow-horizontal']);
  if (of.length) fail(gate.C, `سرریز افقی: ${fmtChecks(of)}`);
  else passNote(gate.C, 'بدون سرریز افقی در همهٔ عرضهای آزمایششده.');
}
if (evidence.screenshots.status === 'missing') notVerified(gate.C, 'گزارش screenshot-report.json موجود نیست.');
else {
  const widths = new Set((data.screenshots.shots || []).map((s) => s.width));
  const need = [1440, 768, 390];
  const absent = need.filter((w) => !widths.has(w));
  const overflowing = (data.screenshots.shots || []).filter((s) => s.horizontalOverflow).map((s) => s.width);
  if (overflowing.length) fail(gate.C, `اسکرینشاتها سرریز افقی نشان میدهند در عرضهای: ${overflowing.join(', ')}`);
  if (absent.length) notVerified(gate.C, `اسکرینشات برای عرضهای ${absent.join(', ')} موجود نیست.`);
  if (!overflowing.length && !absent.length) passNote(gate.C, 'اسکرینشاتهای ۱۴۴۰، ۷۶۸ و ۳۹۰ بدون سرریز ثبت شدهاند.');
}
if (evidence.review.status === 'missing') notVerified(gate.C, 'بازبینی چشمی واکنشگرایی ثبت نشده.');
else if (!review?.manualChecks?.responsive) notVerified(gate.C, 'چک دستی واکنشگرایی در review.json ثبت نشده.');
else passNote(gate.C, 'بازبینی چشمی چیدمان در سه عرض تأیید شده است.');

// Gate D — Technical integrity
const handledRuntimeCodes = new Set([
  'RT-anchor-missing', 'RT-image-broken', 'RT-scenario', 'RT-page-error',
  'RT-overflow-horizontal', 'RT-target-size',
  'RT-console-error', 'RT-request-failed', 'RT-duplicate-id', 'RT-font-failed',
  'RT-perf-lcp', 'RT-perf-cls',
]);
const unknownRuntimeFails = runtimeFailed.filter((c) => !handledRuntimeCodes.has(c.code));
if (evidence.runtime.status === 'missing') notVerified(gate.D, 'گزارش runtime-audit موجود نیست.');
else {
  const dFails = failedWithCode(['RT-console-error', 'RT-page-error', 'RT-request-failed', 'RT-duplicate-id', 'RT-font-failed']);
  if (dFails.length) fail(gate.D, `خطاهای فنی زمان اجرا: ${fmtChecks(dFails)}`);
  else if (unknownRuntimeFails.length) fail(gate.D, `بررسی زمان اجرا با کد پوششدادهنشده ناموفق است: ${fmtChecks(unknownRuntimeFails)}`);
  else passNote(gate.D, 'بدون خطای کنسول/صفحه، درخواست ناموفق، شناسهٔ تکراری، فونت ناموفق یا بررسی زمان اجرای پوششدادهنشده.');
}
if (evidence.design.status === 'missing') notVerified(gate.D, 'گزارش design-audit.json موجود نیست.');
else if (data.design.summary?.errors > 0) {
  fail(gate.D, `design-audit: ${data.design.summary.errors} خطا — ${(data.design.checks || []).filter((c) => !c.pass && c.severity === 'error').map((c) => c.id).join(', ')}`);
} else passNote(gate.D, `design-audit: هر ${data.design.summary?.total || 0} بررسی ساختاری موفق (${data.design.summary?.warnings || 0} هشدار).`);
if (evidence.tokens.status === 'missing') notVerified(gate.D, 'گزارش design-system-audit.json موجود نیست.');
else if (data.tokens.summary?.errors > 0) {
  fail(gate.D, `design-system-audit: ${data.tokens.summary.errors} خطا — ${Object.keys(data.tokens.summary.byCode || {}).join(', ')}`);
} else passNote(gate.D, `design-system-audit: ${data.tokens.tokens?.defined || 0} توکن تعریفشده، بدون مقدار خام ممنوع.`);
if (evidence.review.status === 'missing') notVerified(gate.D, 'بازبینی فنی/داراییها ثبت نشده.');
else if (!review?.manualChecks?.technicalIntegrity) notVerified(gate.D, 'تأیید دستی یکپارچگی فنی/داراییها در review.json ثبت نشده.');
else passNote(gate.D, 'بازبین یکپارچگی فنی و سالمبودن داراییها را تأیید کرده است.');

// Gate E — Elementor editability
if (kind === 'prototype') {
  gate.E.status = 'na';
  gate.E.reasons.push('دامنه: پیشنمونهٔ محلی (prototype) — هنوز سند المنتوری برای تأیید ویرایشپذیری وجود ندارد؛ این گیت برای صفحهٔ المنتور الزامی است.');
} else if (kind === 'unknown') {
  gate.E.status = 'not_verified';
  gate.E.reasons.push('نوع هدف (kind) در review.json مشخص نشده است؛ Gate E فقط برای پیشنمونه na است و برای صفحهٔ المنتور به شاهد ویرایشپذیری نیاز دارد.');
} else if (evidence.review.status === 'missing') {
  gate.E.status = 'not_verified';
  gate.E.reasons.push('رکورد بازبینی المنتور موجود نیست.');
} else {
  const e = normalizeManual(review.manualGates?.E, review.editability);
  if (e.status === 'fail') fail(gate.E, `بازبین ویرایشپذیری المنتور را رد کرده است: ${e.note || 'بدون توضیح'}`);
  else if (e.status === 'pass' && e.evidence) passNote(gate.E, `شاهد ویرایشپذیری: ${e.evidence}`);
  else if (e.status === 'pass') notVerified(gate.E, 'گیت E بدون شاهد مشخص (شاهد ویرایش کنترلهای المنتور) تأیید نشده است.');
  else notVerified(gate.E, 'ویرایشپذیری المنتور در سایت واقعی تأیید نشده است.');
}

// Gate F — Performance
if (evidence.runtime.status === 'missing') notVerified(gate.F, 'گزارش runtime-audit موجود نیست.');
else {
  const pFails = failedWithCode(['RT-perf-lcp', 'RT-perf-cls']);
  if (pFails.length) fail(gate.F, `آستانههای کارایی آزمایشگاهی: ${fmtChecks(pFails)}`);
  else passNote(gate.F, `LCP آزمایشگاهی حداکثر ${data.runtime.summary?.performance?.lcpMsMax ?? '?'}ms و CLS حداکثر ${data.runtime.summary?.performance?.clsMax ?? '?'} (هدف: ≤2500ms و ≤0.1).`);
}
if (evidence.design.status === 'missing') notVerified(gate.F, 'بودجهٔ حجم design-audit موجود نیست.');
else {
  const budgetFails = (data.design.checks || []).filter((c) => c.id.startsWith('budget-') && !c.pass);
  if (budgetFails.length) fail(gate.F, `عبور از بودجهٔ حجم: ${budgetFails.map((c) => c.id).join(', ')}`);
  else passNote(gate.F, 'بودجهٔ حجم فایلها رعایت شده است.');
}
const fieldCwv = evaluateFieldCwv(review?.fieldCwv);
if (evidence.review.status === 'missing') notVerified(gate.F, 'رکورد بازبینی کارایی موجود نیست.');
else {
  const f = normalizeManual(review.manualGates?.F, review.performanceNote);
  if (f.status === 'fail') fail(gate.F, `بازبین مشکل کارایی معرفی کرده است: ${f.note || 'بدون توضیح'}`);
  else if (kind === 'prototype') {
    if (f.status === 'pass') passNote(gate.F, 'بازبین تأیید کرده که مشکل کارایی قابلاجتناب معرفی نشده است.');
    else notVerified(gate.F, 'تأیید دستی نبود مشکل کارایی در review.json ثبت نشده است.');
    gate.F.basis.push(`CWV میدانی: ${fieldCwv.status} — ${fieldCwv.reason}`);
  } else if (fieldCwv.status !== 'pass') {
    notVerified(gate.F, `برای صفحهٔ المنتور، دادهٔ میدانی CWV معتبر نیست: ${fieldCwv.reason}`);
  } else if (f.status === 'pass') passNote(gate.F, `${fieldCwv.reason}؛ بازبین مشکل کارایی قابلاجتناب گزارش نکرده است.`);
  else notVerified(gate.F, 'تأیید دستی نبود مشکل کارایی در review.json ثبت نشده است.');
}

/* ---------------- Score ---------------- */
const score = { total: null, max: 100, threshold: THRESHOLD, quality: null, valid: false, byCategory: {}, errors: [] };
if (!review) {
  score.errors.push('review.json موجود نیست.');
} else {
  const s = review.scores || {};
  let total = 0;
  for (const [key, meta] of Object.entries(WEIGHTS)) {
    const raw = s[key];
    const num = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    score.byCategory[key] = { label: meta.label, score: num, max: meta.max };
    if (num === null) score.errors.push(`امتیاز «${meta.label}» (${key}) ثبت نشده است.`);
    else if (num < 0 || num > meta.max) score.errors.push(`امتیاز «${meta.label}» (${key}) باید بین ۰ تا ${meta.max} باشد (مقدار: ${num}).`);
    else total += num;
  }
  if (score.errors.length === 0) {
    score.valid = true;
    score.total = Math.round(total * 10) / 10;
    score.quality = score.total < 60 ? 'Poor' : score.total < 75 ? 'Average' : score.total < 85 ? 'Good' : score.total < 93 ? 'Professional' : score.total < 98 ? 'Excellent' : 'Exceptional';
  }
}

/* ---------------- Remediation coverage ---------------- */
function collectFailureCodes() {
  const codes = new Set();
  for (const c of data.design?.checks || []) if (!c.pass) codes.add(c.code);
  for (const f of data.tokens?.findings || []) codes.add(f.code);
  for (const c of data.runtime?.viewports?.flatMap((v) => v.checks || []) || []) if (!c.pass) codes.add(c.code);
  for (const v of data.axe?.violations || []) codes.add('AXE-' + v.id);
  return [...codes].sort();
}
const remediationCodes = remediation?.codes || {};
const failureCodes = collectFailureCodes();
const unmapped = failureCodes.filter((c) => !remediationCodes[c]);
const mapped = failureCodes.filter((c) => remediationCodes[c]);

/* ---------------- Decision ---------------- */
const reasons = [];
let decision = 'PASS';

const gateFails = Object.entries(gate).filter(([, g]) => g.status === 'fail').map(([k]) => k);
const gateNV = Object.entries(gate).filter(([, g]) => g.status === 'not_verified').map(([k]) => k);

if (gateFails.length) {
  decision = 'FAIL';
  reasons.push(`گیتهای ناموفق: ${gateFails.join(', ')}`);
}
if (score.valid && score.total < THRESHOLD) {
  decision = 'FAIL';
  reasons.push(`امتیاز نهایی ${score.total} کمتر از حداقل ${THRESHOLD} است.`);
}
if (decision !== 'FAIL') {
  const blockers = [];
  if (missing.length) blockers.push(`شواهد ناموجود: ${missing.join(', ')}`);
  if (!review) blockers.push('review.json موجود نیست');
  if (review && !score.valid) blockers.push(`امتیازدهی نامعتبر: ${score.errors.join(' ')}`);
  if (gateNV.length) blockers.push(`گیتهای تأییدنشده: ${gateNV.join(', ')}`);
  if (unmapped.length) blockers.push(`کدهای بدون راهکار اصلاح در remediation-map: ${unmapped.join(', ')}`);
  if (blockers.length) {
    decision = 'NOT VERIFIED';
    reasons.push(...blockers);
  }
}
if (decision === 'PASS') reasons.push('همهٔ گیتها تأیید شدند و امتیاز نهایی به حداقل لازم رسید.');

const report = {
  tool: 'gate',
  generatedAt: nowIso(),
  target: review?.target || data.design?.source?.html || null,
  kind,
  decision,
  reasons,
  score,
  gates: gate,
  fieldCwv,
  evidence,
  remediation: { file: remediationFile, mappedCount: mapped.length, unmapped, codesChecked: failureCodes },
  inputs: Object.fromEntries(Object.entries(evidence).map(([k, v]) => [k, { file: v.file, status: v.status, target: v.target }])),
  notes: review?.notes || null,
};
writeJson(out, report);

console.log(`\n=== GATE: ${decision} ===`);
console.log(`target: ${report.target || '(unknown)'} | kind: ${kind}`);
if (score.valid) console.log(`score: ${score.total}/100 (${score.quality}) — threshold ${THRESHOLD}`);
for (const [k, g] of Object.entries(gate)) {
  console.log(`Gate ${k} [${g.status.toUpperCase()}] ${g.title}`);
  for (const r of g.reasons) console.log(`    ! ${r}`);
}
if (unmapped.length) console.log(`remediation map missing codes: ${unmapped.join(', ')}`);
for (const r of reasons) console.log(`  → ${r}`);
console.log(`report -> ${out}\n`);
process.exitCode = decision === 'PASS' ? 0 : decision === 'FAIL' ? 1 : 2;

/* ---------------- helpers ---------------- */
function normalizeManual(entry, extraNote) {
  if (entry == null) return { status: 'missing', note: '' };
  const status = String(typeof entry === 'string' ? entry : entry.status || '').toLowerCase().replace(/-/g, '_');
  const note = String((typeof entry === 'object' && (entry.note || entry.evidence)) || extraNote || '');
  let normalized = ['pass', 'fail', 'not_verified', 'na'].includes(status) ? status : 'missing';
  if (normalized === 'na') normalized = 'not_verified';
  return { status: normalized, note, evidence: typeof entry === 'object' ? entry.evidence || '' : '' };
}

function evaluateFieldCwv(field) {
  if (!field) {
    return { status: 'not_verified', reason: 'دادهٔ میدانی Core Web Vitals ثبت نشده است (اندازهگیری آزمایشگاهی جای دادهٔ میدانی را نمیگیرد).', devices: null };
  }
  if (typeof field !== 'object') return { status: 'not_verified', reason: 'قالب دادهٔ میدانی نامعتبر است.', devices: null };
  const limits = { lcpMs: 2500, inpMs: 200, cls: 0.1 };
  const devices = {};
  let any = false;
  let anyFail = false;
  let anyMissing = false;
  for (const device of ['mobile', 'desktop']) {
    const d = field[device];
    if (!d || typeof d !== 'object') continue;
    any = true;
    const checks = {};
    for (const [k, lim] of Object.entries(limits)) {
      if (typeof d[k] === 'number') {
        checks[k] = { value: d[k], limit: lim, pass: d[k] <= lim };
        if (!checks[k].pass) anyFail = true;
      } else {
        checks[k] = { value: null, limit: lim, pass: null };
        anyMissing = true;
      }
    }
    devices[device] = checks;
  }
  if (!any) return { status: 'not_verified', reason: 'دادهٔ میدانی برای موبایل یا دسکتاپ ثبت نشده است.', devices: null };
  const source = field.source ? ` (منبع: ${field.source})` : '';
  if (anyFail) return { status: 'fail', reason: `دادهٔ میدانی از آستانهها عبور کرده است${source}.`, devices };
  if (anyMissing) return { status: 'not_verified', reason: `دادهٔ میدانی ناقص است${source}.`, devices };
  return { status: 'pass', reason: `دادهٔ میدانی CWV در محدودهٔ خوب است${source}.`, devices };
}
