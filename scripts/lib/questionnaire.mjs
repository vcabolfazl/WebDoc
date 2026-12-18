// Adaptive questionnaire engine: conditions, derived profile fields, selection and answer recording.
import fs from 'node:fs';
import path from 'node:path';
import {
  SOURCE_ROOT,
  escapeCell,
  readJsonIfExists,
  writeJson,
} from './framework.mjs';

export const PROFILE_REL = 'client-input/project-profile.json';
export const QUESTIONNAIRE_REL = 'templates/client-intake/questionnaire.json';

const PRIORITY_ORDER = { mandatory: 0, conditional: 1, optional: 2 };
const PRIORITY_LABEL = { mandatory: 'الزامی', conditional: 'شرطی', optional: 'اختیاری' };

export function profilePath(root = SOURCE_ROOT) {
  return path.join(root, 'client-input', 'project-profile.json');
}

export function questionnairePath(root = SOURCE_ROOT) {
  return path.join(root, QUESTIONNAIRE_REL);
}

export function loadQuestionnaire(root = SOURCE_ROOT) {
  const file = questionnairePath(root);
  const data = readJsonIfExists(file);
  if (!data || !Array.isArray(data.questions)) {
    throw new Error(`Questionnaire not found or invalid: ${file}`);
  }
  return data;
}

function baseProfile(root) {
  const tpl = readJsonIfExists(path.join(root, 'templates/client-intake/project-profile.template.json'));
  if (tpl) return tpl;
  return {
    schemaVersion: 1,
    project: { name: '', type: '', industry: '', summary: '', languages: [], direction: '', status: '' },
    stack: { existingSite: null, cms: '', pageBuilder: '', framework: '', hosting: '', accessMethod: '' },
    features: [],
    brand: { hasExistingIdentity: null, hasGuidelines: null },
    knowledge: {
      clientFacts: [],
      confirmedRequirements: [],
      researchFindings: [],
      agentRecommendations: [],
      assumptions: [],
      unresolvedQuestions: [],
    },
    answers: {},
    answersMeta: {},
  };
}

function mergeDefaults(defaults, value) {
  if (Array.isArray(defaults)) return Array.isArray(value) ? value : defaults.slice();
  if (defaults && typeof defaults === 'object') {
    const out = { ...defaults };
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) {
        out[k] = k in defaults ? mergeDefaults(defaults[k], v) : v;
      }
    }
    return out;
  }
  return value === undefined ? defaults : value;
}

export function normalizeProfile(profile, root = SOURCE_ROOT) {
  return deriveProfile(mergeDefaults(baseProfile(root), profile || {}));
}

export function loadProfile(root = SOURCE_ROOT) {
  const raw = readJsonIfExists(profilePath(root));
  return normalizeProfile(raw, root);
}

export function answerValue(profile, id) {
  const value = profile?.answers?.[id];
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value.length ? value : null;
  if (typeof value === 'string' && !value.trim()) return null;
  return value;
}

function resetDerivedFor(profile, id) {
  if (id === 'A2') profile.project.type = '';
  if (id === 'F1') profile.brand.hasExistingIdentity = null;
  if (id === 'I1') profile.stack.existingSite = null;
  if (id === 'I2') {
    profile.stack.platform = '';
    profile.stack.cms = '';
    profile.stack.framework = '';
  }
  if (id === 'I2' || id === 'I5b') profile.stack.pageBuilder = '';
  if (id === 'H1') profile.features = [];
}

/** Recompute convenience fields from answers without deleting manually gathered stack facts. */
export function deriveProfile(profile) {
  const p = profile;
  p.project ||= {};
  p.stack ||= {};
  p.brand ||= {};
  p.knowledge ||= {};
  p.answers ||= {};
  p.answersMeta ||= {};
  p.features = Array.isArray(p.features) ? p.features : [];
  for (const key of [
    'clientFacts',
    'confirmedRequirements',
    'researchFindings',
    'agentRecommendations',
    'assumptions',
    'unresolvedQuestions',
  ]) {
    if (!Array.isArray(p.knowledge[key])) p.knowledge[key] = [];
  }
  const a = p.answers;
  if (answerValue(p, 'A2')) p.project.type = answerValue(p, 'A2');
  if (answerValue(p, 'F1')) {
    const f1 = answerValue(p, 'F1');
    p.brand.hasExistingIdentity = f1 === 'existing' || f1 === 'partial' ? true : f1 === 'none' ? false : null;
  }
  if (answerValue(p, 'I1')) {
    const v = answerValue(p, 'I1');
    p.stack.existingSite = v === 'redesign' || v === 'existing_site_update' ? true : v === 'new' ? false : null;
  }
  if (answerValue(p, 'I2')) {
    const v = answerValue(p, 'I2');
    p.stack.platform = v;
    p.stack.cms = '';
    p.stack.framework = '';
    p.stack.pageBuilder = '';
    if (v === 'wordpress') {
      p.stack.cms = 'wordpress';
    } else if (v === 'shopify' || v === 'webflow') {
      p.stack.cms = v;
    } else if (['nextjs', 'laravel', 'django'].includes(v)) {
      p.stack.framework = v;
    }
  }
  if (answerValue(p, 'I5b')) {
    const v = answerValue(p, 'I5b');
    p.stack.pageBuilder = p.stack.cms === 'wordpress' && v !== 'unknown' ? v : '';
  }
  if (answerValue(p, 'H1')) {
    const h1 = answerValue(p, 'H1');
    const values = Array.isArray(h1) ? h1 : String(h1).split(/[,،]/).map((s) => s.trim()).filter(Boolean);
    p.features = [...new Set(values.filter((v) => v !== 'none'))];
  }
  return p;
}

function getField(ctx, field) {
  if (!field) return undefined;
  return String(field)
    .split('.')
    .reduce((obj, key) => (obj === undefined || obj === null ? undefined : obj[key]), ctx);
}

export function buildContext(profile) {
  const p = deriveProfile(JSON.parse(JSON.stringify(profile || {})));
  return {
    project: p.project || {},
    stack: p.stack || {},
    features: Array.isArray(p.features) ? p.features : [],
    brand: p.brand || {},
    answers: p.answers || {},
    knowledge: p.knowledge || {},
  };
}

function isNonEmpty(value) {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

export function evalCondition(cond, ctx) {
  if (!cond || typeof cond !== 'object') return false;
  const value = getField(ctx, cond.field);
  switch (cond.op) {
    case 'eq':
      return value === cond.value;
    case 'ne':
      return value !== cond.value;
    case 'in':
      if (Array.isArray(value)) return value.some((v) => [].concat(cond.value).includes(v));
      return [].concat(cond.value).includes(value);
    case 'not_in':
      if (Array.isArray(value)) return !value.some((v) => [].concat(cond.value).includes(v));
      return ![].concat(cond.value).includes(value);
    case 'includes':
      if (Array.isArray(value)) return value.includes(cond.value);
      if (typeof value === 'string') return value.includes(String(cond.value));
      return false;
    case 'truthy':
      return isNonEmpty(value);
    case 'falsy':
      return !isNonEmpty(value);
    case 'exists':
      return value !== undefined && value !== null;
    default:
      return false;
  }
}

export function isQuestionActive(question, ctx) {
  if (Array.isArray(question.when) && question.when.length) {
    if (!question.when.every((cond) => evalCondition(cond, ctx))) return false;
  }
  if (Array.isArray(question.whenAny) && question.whenAny.length) {
    if (!question.whenAny.some((cond) => evalCondition(cond, ctx))) return false;
  }
  return true;
}

export function selectQuestions(questionnaire, profile) {
  const ctx = buildContext(profile);
  const active = [];
  const inactive = [];
  for (const q of questionnaire.questions) {
    const entry = {
      id: q.id,
      section: q.section,
      sectionTitle: questionnaire.sections?.[q.section] || q.section,
      priority: q.priority || 'optional',
      critical: Boolean(q.critical),
      answeredBy: q.answeredBy || 'client',
      text: q.text,
      help: q.help || '',
      type: q.type || 'text',
      options: q.options || [],
      active: isQuestionActive(q, ctx),
      answered: answerValue(profile, q.id) !== null,
      answer: answerValue(profile, q.id),
    };
    if (entry.active) active.push(entry);
    else inactive.push(entry);
  }
  const unanswered = active.filter((q) => !q.answered);
  const sorted = [...unanswered].sort((a, b) => {
    const pa = PRIORITY_ORDER[a.priority] ?? 9;
    const pb = PRIORITY_ORDER[b.priority] ?? 9;
    if (pa !== pb) return pa - pb;
    if (a.critical !== b.critical) return a.critical ? -1 : 1;
    return questionnaire.questions.findIndex((x) => x.id === a.id) - questionnaire.questions.findIndex((x) => x.id === b.id);
  });
  return { context: ctx, active, inactive, answered: active.filter((q) => q.answered), unanswered: sorted };
}

export function summaryOf(selection) {
  const active = selection.active;
  return {
    active: active.length,
    answered: selection.answered.length,
    unanswered: selection.unanswered.length,
    mandatoryUnanswered: selection.unanswered.filter((q) => q.priority === 'mandatory').length,
    criticalUnanswered: selection.unanswered.filter((q) => q.critical).length,
    conditionalUnanswered: selection.unanswered.filter((q) => q.priority === 'conditional').length,
    optionalUnanswered: selection.unanswered.filter((q) => q.priority === 'optional').length,
  };
}

export function groupBySection(questions, questionnaire) {
  const order = Object.keys(questionnaire.sections || {});
  const groups = new Map();
  for (const q of questions) {
    if (!groups.has(q.section)) groups.set(q.section, []);
    groups.get(q.section).push(q);
  }
  return [...groups.entries()]
    .sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    })
    .map(([section, items]) => ({
      section,
      title: items[0].sectionTitle || section,
      items,
    }));
}

export function formatOption(option) {
  return option.label && option.label !== option.value ? `\`${option.value}\` (${option.label})` : `\`${option.value}\``;
}

export function renderQuestionsMarkdown(questions, questionnaire, opts = {}) {
  if (!questions.length) return opts.emptyText || '_هیچ پرسش فعالِ بی‌پاسخی وجود ندارد._\n';
  const lines = [];
  for (const group of groupBySection(questions, questionnaire)) {
    lines.push(`### ${group.section}) ${group.title}`, '');
    for (const q of group.items) {
      const flags = [PRIORITY_LABEL[q.priority] || q.priority];
      if (q.critical) flags.push('حیاتی');
      if (q.answeredBy !== 'client') flags.push('قابل کشف توسط عامل');
      lines.push(`- **${q.id}** [${flags.join('، ')}] — ${q.text}`);
      if (q.type === 'choice' && q.options.length) {
        lines.push(`  گزینه‌ها: ${q.options.map(formatOption).join('، ')}`);
      } else if (q.type === 'multi' && q.options.length) {
        lines.push(`  گزینه‌ها (چندتایی؛ با کاما جدا کنید): ${q.options.map(formatOption).join('، ')}`);
      }
      if (q.help) lines.push(`  راهنما: ${q.help}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function coerceAnswer(question, raw) {
  if (raw === undefined || raw === null) return null;
  const text = Array.isArray(raw) ? raw.join(',') : String(raw).trim();
  if (!text) return null;
  const options = question.options || [];
  const resolveOption = (token) => {
    const t = token.trim();
    if (!t) return null;
    const exact = options.find((o) => o.value === t || o.label === t);
    if (exact) return exact.value;
    const lower = t.toLowerCase();
    const insensitive = options.find((o) => o.value.toLowerCase() === lower || o.label.toLowerCase() === lower);
    if (insensitive) return insensitive.value;
    throw new Error(
      `Invalid option "${t}" for ${question.id}. Valid values: ${options.map((o) => o.value).join(', ')}`,
    );
  };
  if (question.type === 'multi') {
    const tokens = (Array.isArray(raw) ? raw.flatMap((v) => String(v).split(/[,،]/)) : text.split(/[,،]/))
      .map((s) => s.trim())
      .filter(Boolean);
    const values = [...new Set(tokens.map(resolveOption).filter(Boolean))];
    if (values.includes('none') && values.length > 1) {
      throw new Error(`Option "none" cannot be combined with other values for ${question.id}.`);
    }
    return values;
  }
  if (question.type === 'choice') return resolveOption(text);
  return text;
}

export function setAnswer(profile, question, value, meta = {}) {
  const q = { ...question };
  const clean = value === null ? null : coerceAnswer(q, value);
  if (clean === null) {
    delete profile.answers[q.id];
    delete profile.answersMeta[q.id];
    resetDerivedFor(profile, q.id);
  } else {
    profile.answers[q.id] = clean;
    profile.answersMeta[q.id] = {
      source: meta.source || 'client-input',
      recordedAt: meta.recordedAt || new Date().toISOString(),
    };
  }
  return deriveProfile(profile);
}

export function clearAnswer(profile, id) {
  delete profile.answers[id];
  delete profile.answersMeta[id];
  resetDerivedFor(profile, id);
  return deriveProfile(profile);
}

export function renderQuestionCell(q) {
  return escapeCell(q.text);
}
