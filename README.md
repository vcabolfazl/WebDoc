<div align="center">

# Website Design Agent Framework

**A reusable, evidence-based operating framework that turns any AI coding agent into a disciplined website design team — from client discovery and art direction, to a local HTML/CSS prototype, to a native, editable WordPress + Elementor build, to accessibility, performance and editability QA.**

[![CI](https://github.com/vcabolfazl/WebDoc/actions/workflows/ci.yml/badge.svg)](https://github.com/vcabolfazl/WebDoc/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Version](https://img.shields.io/badge/version-0.2.1-1b4f7a)](#)
[![WCAG](https://img.shields.io/badge/WCAG-2.2%20AA-0a7d4f)](#optional-qa-toolkit)
[![AI agents](https://img.shields.io/badge/works%20with-Claude%20Code%20%7C%20Codex%20%7C%20Cursor%20%7C%20any%20agent-6f42c1)](#works-with-any-ai-coding-agent)

[English](#what-is-this) · [فارسی](#فارسی)

</div>

---

## What is this?

**Website Design Agent Framework** is a public, reusable **AI website design agent** kit: a set of mandatory agent rules (`AGENTS.md`), adaptive client-onboarding CLIs, project templates, documentation, and an optional evidence-based QA toolkit that lets an AI coding agent run a real website project end to end — without hardcoding any client, language, direction or tech stack.

It is built for **AI-assisted web design and WordPress/Elementor engineering**: the agent collects a client brief through an adaptive questionnaire, builds a local HTML/CSS/JS prototype with a token-based design system, then translates the approved design into **native, editable Elementor widgets** (Atomic Elements, Loop Grid, Theme Builder, Dynamic Tags) instead of pasted HTML — and finally proves the result with real browser tests, axe accessibility audits, Core Web Vitals lab measurements and a weighted design score.

> This repository is the **public master template**. It contains **no real client data**. Every real project is created as an independent **private** repository from this template.

## Why use it

Most AI website prompts produce generic layouts, hardcoded styles, no QA and no handoff. This framework fixes that by giving the agent:

- **A constitution, not a prompt** — `AGENTS.md` defines hard rules: evidence over claims, no fake “passed” statuses, no client data in the public repo, no secrets, no external CDNs.
- **Adaptive onboarding** — an 84-question bank with 27 conditional questions that only asks what the current project actually needs (Elementor questions appear only when WordPress + Elementor is chosen).
- **Token-efficient context loading** — an L1/L2/L3 context index (`docs/CONTEXT_INDEX.md` + `scripts/context.mjs`) so the agent reads only the documents relevant to the current task.
- **A real design system** — raw colors, fonts, spacing, radii, shadows, motion and layers live only in one token file; every token must be used and every use must be defined (audited automatically).
- **Evidence-based QA gates (A–F)** — Functionality, Accessibility (WCAG 2.2 AA), Responsive, Technical integrity, Elementor editability and Performance — with an honest `PASS / FAIL / NOT VERIFIED` verdict from `gate.mjs`.
- **Safe GitHub sync** — fast-forward only, never force-push, and private-project pushes require verified **PRIVATE** repository visibility.
- **A clear handoff protocol** — `PROJECT_STATUS`, `TASKS`, `DECISIONS` (ADRs), `CHANGELOG`, `TEAM_SYNC` and `HANDOFF` keep multiple agents and sessions in sync through Git instead of chat memory.

## Who is it for

- Web designers and agencies using **Claude Code, Codex, Cursor, Gemini CLI, Windsurf** or any agent that reads `AGENTS.md`.
- WordPress / **Elementor** developers who want AI to produce native, client-editable pages — not one giant HTML widget.
- Freelancers who need a repeatable **client intake → prototype → build → QA → handoff** pipeline.
- Teams that care about **accessibility (WCAG 2.2 AA)**, **Core Web Vitals**, RTL/Persian typography and honest reporting.

## Features

| Area | What you get |
| --- | --- |
| Agent rules | `AGENTS.md` — non-negotiable rules, session workflow, Definition of Done |
| Onboarding | `scripts/onboard.mjs` — adaptive readiness report: `READY` / `READY WITH ASSUMPTIONS` / `BLOCKED` |
| Questionnaire | `scripts/questionnaire.mjs` — 84 questions, 27 conditional, answers stored in `client-input/project-profile.json` |
| Client input | `client-input/` — one clear home for briefs, brand assets, content, references, feedback |
| Discovery | `scripts/discover.mjs` — indexes every client file without modifying originals |
| Context budget | `scripts/context.mjs` — progressive L1/L2/L3 loading per task (`intake`, `design`, `elementor`, `qa`, `review`, `sync`, `dev`, `handoff`) |
| Project factory | `scripts/init-project.mjs` — creates an independent `private-project` repo (local + optional PRIVATE GitHub) |
| Safe sync | `scripts/sync.mjs` — fetch/fast-forward, visibility check, commit, push without force |
| Secret & boundary scan | `scripts/check-secrets.mjs` — blocks credentials and client data in the public master |
| Docs events | `scripts/update-docs.mjs` — appends structured entries to CHANGELOG / TASKS / DECISIONS / TEAM_SYNC |
| Reference design lab | `prototype/` — Persian/RTL design-system lab with 73 tokens and a local font (QA fixture, not a default) |
| QA toolkit | `qa/` — 7 tools: design audit, token audit, axe, screenshots, runtime + scenario, Elementor structural diff, final gate |
| Elementor architecture | `docs/ELEMENTOR_ARCHITECTURE.md` — native widgets, Atomic Elements, Loop Grid, section-by-section saving, structural diff after each save |
| Templates & examples | `templates/` (client intake, project docs, modes, QA reports) and `examples/sample-project/` (fictional) |
| CI | `.github/workflows/ci.yml` — secret scan, framework tests, syntax checks, reference QA on Ubuntu |

## How it works

```mermaid
flowchart LR
    A[Client brief & assets<br/>client-input/] --> B[onboard.mjs<br/>readiness report]
    B --> C[questionnaire.mjs<br/>adaptive Q&A]
    C --> D[Art direction &<br/>design tokens]
    D --> E[Local HTML/CSS/JS<br/>prototype]
    E --> F[QA gates A–F<br/>gate.mjs]
    F -->|approved| G[Native WordPress +<br/>Elementor build]
    G --> H[Section-by-section save<br/>+ structural diff]
    H --> I[Full-page QA,<br/>field CWV, handoff]
```

1. **Discover** — `onboard.mjs` inspects the repo, client files, environment, tools and Git state; it asks only the blocking questions.
2. **Design** — the agent builds a local prototype with a token-based design system and real content.
3. **Verify** — automated audits plus a real browser review produce `qa/reports/*.json` and a `review.json`; `gate.mjs` gives the final verdict.
4. **Translate** — the approved prototype becomes native Elementor structure (containers, widgets, Loop Grid, dynamic tags), saved and diffed section by section.
5. **Deliver** — documentation, decisions, evidence and a handoff are committed and (for private projects) pushed to a verified PRIVATE GitHub repository.

## Quick start

**Requirements:** Node.js ≥ 18 and `git`. The framework scripts use **only Node built-ins** — no `npm install` needed.

```bash
git clone https://github.com/vcabolfazl/WebDoc.git
cd WebDoc

# 1) Inspect rules, environment, readiness (offline)
node scripts/onboard.mjs --offline --json

# 2) Pick the context for the current task (L1/L2/L3)
node scripts/context.mjs --list
node scripts/context.mjs --task intake

# 3) Run framework tests and the secret/boundary scan
node --test scripts/tests/framework.test.mjs
node scripts/check-secrets.mjs
```

Open `prototype/index.html` in a browser (or `python -m http.server 8000 --directory prototype`) to see the reference design-system lab.

## Start a new client project

Every real project is an **independent private repository** created from this public master:

```bash
# Target must be new or empty and outside this repository
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --title "My Client Project" --offline
cd ../my-client-project
node scripts/onboard.mjs --offline --json
```

The new project gets `.framework-mode = private-project`, `docs/project/*` documents, private-mode `.gitignore` rules for `client-input/` and `workspace/`, `package.json` at `0.1.0`, branch `main` and an initial local commit.

Then:

1. Put the client's brief, brand assets, content and references under `client-input/` (originals are never overwritten).
2. Run `node scripts/discover.mjs` and `node scripts/onboard.mjs --offline --json`.
3. Answer the blocking questions with `node scripts/questionnaire.mjs --set ID=VALUE` until readiness is `READY` or `READY WITH ASSUMPTIONS`.
4. Start designing: `node scripts/context.mjs --task design` and follow `docs/WORKFLOW.md`.

### Publish the private project to GitHub

```bash
# Option A: create the PRIVATE repo with gh (authenticated) or GITHUB_TOKEN
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --github --offline

# Option B: add a remote manually, then verify privacy BEFORE pushing
git remote add origin https://github.com/<owner>/<repo>.git
node scripts/sync.mjs --verify-private --json
node scripts/sync.mjs --push --json
```

`sync.mjs --push` refuses to publish a `private-project` repository unless GitHub visibility is verified **PRIVATE**. It never force-pushes.

## Everyday workflow for an AI agent

```bash
node scripts/check-secrets.mjs
node --test scripts/tests/framework.test.mjs
node scripts/sync.mjs --auto --json          # fetch + fast-forward only when clean
node scripts/sync.mjs --commit -m "docs: ..."
node scripts/sync.mjs --push --json
```

- Start every session from L1: `AGENTS.md` → `docs/CONTEXT_INDEX.md` → `docs/START.md` (or `docs/project/*` in a private project).
- Read only the L2 files for the current task; open L3 (`DECISIONS`, `CHANGELOG`, reports) only when needed.
- Never edit `qa/reports/*.json` by hand — only `qa/reports/review.json` is a manual reviewer record.
- Update the docs in the same session as the change, and commit with Conventional Commits.

## Optional QA toolkit

The QA toolkit is optional and scoped to `qa/`. It uses **Playwright-core with the Chrome/Chromium already installed** (no browser download) and **axe-core** locally.

```bash
cd qa && npm install && cd ..

node qa/scripts/design-audit.mjs
node qa/scripts/design-system-audit.mjs
node qa/scripts/axe-audit.mjs
node qa/scripts/screenshot.mjs
node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
node qa/scripts/elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed
node qa/scripts/gate.mjs
```

| Tool | Purpose |
| --- | --- |
| `design-audit.mjs` | Measurable structural/visual rules (semantics, links, buttons, forms, inline styles, sizes) |
| `design-system-audit.mjs` | Token consistency: every token used, every use defined, no raw visual values |
| `axe-audit.mjs` | Automated accessibility (WCAG 2.0/2.1/2.2 A/AA + best-practice) at 1440 / 768 / 390 px |
| `screenshot.mjs` | Full-page screenshots and horizontal-overflow checks at 1440 / 768 / 390 px |
| `runtime-audit.mjs` | Real browser behavior, console errors, LCP/CLS lab metrics, touch targets, interaction scenario |
| `elementor-structural-diff.mjs` | Compares Elementor exports before/after a save; flags removed elements, type changes, duplicate IDs |
| `gate.mjs` | Final evidence-based verdict `PASS / FAIL / NOT VERIFIED` with a weighted score (target ≥ 85/100) and gates A–F |

**Scoring (100):** Art direction 20 · Visual design 20 · UI & typography 15 · UX 15 · Motion 10 · Responsive 10 · Technical 10.

**Gates:** A Functionality · B Accessibility · C Responsive · D Technical integrity · E Elementor editability · F Performance (field Core Web Vitals required for non-prototype targets).

## Repository structure

```text
AGENTS.md                  Hard rules for every AI agent (read first)
README.md                  This file
CONTRIBUTING.md            Change, test and commit rules
SECURITY.md                Security, data privacy, public/private boundary
.framework-mode            public-master | private-project
docs/                      Operating docs (L1/L2/L3 — map in docs/CONTEXT_INDEX.md)
  START.md                 Session start checklist
  CONTEXT_INDEX.md         Progressive context loading map
  ONBOARDING.md            Adaptive onboarding, readiness, questionnaire
  CLIENT_INPUT.md          Client input policy and public/private boundary
  GITHUB_SYNC.md           Safe GitHub sync and private repo creation
  WORKFLOW.md              Discovery → delivery workflow
  PROJECT_STATUS.md        Real status, evidence, blockers
  TASKS.md                 Task board
  DECISIONS.md             Architecture decision records (ADRs)
  CHANGELOG.md             Change history
  ROADMAP.md               Phases and exit criteria
  TEAM_RULES.md            Roles, decision rights
  TEAM_SYNC.md             Status vocabulary and session log
  HANDOFF.md               Session handoff protocol
  SKILLS.md                Skill status and in-repo alternatives
  DESIGN_QA.md             Evidence-based QA rubric and tools
  DESIGN_SYSTEM.md         Reference design system (Persian/RTL)
  ELEMENTOR_ARCHITECTURE.md Native Elementor strategy (Elementor projects only)
scripts/                   CLI tools + lib/ + tests/ (see scripts/README.md)
templates/                 client-intake, project-documents, modes, qa-reports
examples/sample-project/   Fictional sample project
skills/                    Place for verified local skills
prototype/                 Reference design lab & QA fixture (Persian/RTL)
qa/                        Optional QA toolkit + scenario + fixtures + reports
client-input/              Only home for client files (skeleton only in public-master)
workspace/                 Generated outputs (skeleton only in public-master)
.github/workflows/ci.yml   CI: secret scan, framework tests, reference QA
```

## Documentation map

| You want to… | Read |
| --- | --- |
| Understand the rules an agent must follow | `AGENTS.md` |
| Know what to read for the current task | `docs/CONTEXT_INDEX.md` |
| Onboard a new client | `docs/ONBOARDING.md`, `docs/CLIENT_INPUT.md` |
| Run the design → build workflow | `docs/WORKFLOW.md`, `docs/DESIGN_SYSTEM.md` |
| Audit quality and run gates | `docs/DESIGN_QA.md` |
| Build natively in Elementor | `docs/ELEMENTOR_ARCHITECTURE.md` |
| Sync with GitHub safely | `docs/GITHUB_SYNC.md`, `SECURITY.md` |
| Continue a previous session | `docs/HANDOFF.md`, `docs/PROJECT_STATUS.md` |
| See what is proven and what is not | `docs/PROJECT_STATUS.md`, `qa/reports/` |

## Works with any AI coding agent

The framework is platform-independent. It relies on the `AGENTS.md` convention (supported by Codex, Cursor, and many other agents) and plain Node.js CLIs, so it works with **Claude Code, Codex, Cursor, Gemini CLI, Windsurf** or any agent that can read files and run shell commands. No paid platform is required. If a capability (browser automation, skills, GitHub CLI) is missing, the framework reports the limitation and uses a realistic fallback instead of pretending.

## Current status & verified evidence

The reference prototype (`prototype/index.html`, `kind: "prototype"`) was measured on 2026-12-18 in Chrome 158 on Windows:

| Check | Result |
| --- | --- |
| Framework tests | 12/12 pass (`node --test scripts/tests/framework.test.mjs`) |
| Secret / boundary scan | 0 findings (`node scripts/check-secrets.mjs`) |
| Design audit | 44/44 checks pass, 0 errors, 0 warnings |
| Design tokens | 73 defined = 73 used, 0 errors, 0 warnings |
| axe-core (WCAG 2.0/2.1/2.2 A/AA) | 0 violations at 1440 / 768 / 390 px |
| Screenshots | no horizontal overflow at 1440 / 768 / 390 px |
| Runtime scenario | 67/67 checks pass; lab LCP ≤ 664 ms; CLS 0 |
| Final gate | `PASS` — 89/100 (`Professional`), gates A/B/C/D/F pass, E n/a (prototype) |

**Not verified / limitations (honest):**

- **Field Core Web Vitals** are not recorded (`fieldCwv: null`); lab numbers are not field data.
- **Live WordPress/Elementor** discovery, native build and Gate E (editability) are not verified here — no live site was connected. The Elementor diff was tested on a simulated fixture only.
- **Screen-reader testing** (NVDA/VoiceOver) and **Firefox/Safari/Edge** are not done yet.
- **External design skills** are not installed or claimed.
- **License:** no license has been chosen yet (`package.json` → `UNLICENSED`). Until the owner decides, all rights are reserved.

Full details: [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) and [`qa/reports/`](qa/reports/).

## Contributing & security

- Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before changing the framework.
- Never commit credentials, `.env` files, database dumps or real client data. Run `node scripts/check-secrets.mjs` before every commit.
- Report security issues privately as described in [`SECURITY.md`](SECURITY.md).

## License

No license has been selected yet (`UNLICENSED`). A license will be added only by explicit decision of the repository owner.

---

<a id="فارسی"></a>

## فارسی

**چارچوب عامل طراحی سایت (Website Design Agent Framework)** یک کیت عمومی و قابل‌استفادهٔ مجدد برای **ایجنت‌های هوش مصنوعی طراحی وب** است: قواعد سخت عامل (`AGENTS.md`)، ابزارهای آنبوردینگ تطبیقی مشتری، قالب‌های پروژه، مستندات عملیاتی و یک جعبه‌ابزار اختیاری QA شواهد‌محور. هدف این است که هر پروژهٔ جدید — با هر زبان، جهت نوشتار، پشتهٔ فنی و صنعت — بدون تغییر در هستهٔ چارچوب شروع شود.

این مخزن **قالب عمومی (public master)** است و **هیچ دادهٔ واقعی مشتری ندارد**. هر پروژهٔ واقعی با `scripts/init-project.mjs` به یک مخزن مستقل **PRIVATE** تبدیل می‌شود.

### این چارچوب چه می‌کند؟

1. **آنبوردینگ تطبیقی (`onboard.mjs`):** قالب‌های خالی را بدون بازنویسی در `client-input/` می‌سازد، ورودی‌های مشتری را ایندکس می‌کند، محیط/ابزارها/Skillها و وضعیت git/GitHub را می‌سنجد، ریسک/وابستگی/فرض‌ها را گزارش می‌کند و فقط پرسش‌های حیاتی/الزامیِ بی‌پاسخ را گروه‌بندی می‌کند. خروجی آمادگی: `READY` / `READY WITH ASSUMPTIONS` / `BLOCKED`.
2. **پرسش‌نامهٔ تطبیقی (`questionnaire.mjs`):** بانک ۸۴ پرسشی با ۲۷ پرسش شرطی؛ پرسش‌ها بر اساس پاسخ‌های همان پروژه فعال می‌شوند (مثلاً پرسش‌های المنتور فقط وقتی CMS وردپرس و صفحه‌ساز المنتور انتخاب شده باشد).
3. **مرز عمومی/خصوصی:** `client-input/` تنها خانهٔ فایل‌های خاص پروژه است. `public-master` هیچ دادهٔ واقعی مشتری ندارد؛ هر پروژهٔ واقعی با `init-project.mjs` یک مخزن مستقل **PRIVATE** از چارچوب می‌گیرد.
4. **بارگذاری تدریجی زمینه (`context.mjs`):** در هر نشست فقط L1 + فایل‌های L2 همان وظیفه خوانده می‌شوند؛ L3 در صورت نیاز. این کار مصرف توکن را کم می‌کند بدون تضعیف قواعد سخت، QA یا امنیت.
5. **همگام‌سازی امن GitHub (`sync.mjs`):** fetch/fast-forward فقط در حالت پاک و غیرواگرا؛ push هرگز `--force` ندارد و برای پروژهٔ خصوصی فقط پس از تأیید PRIVATE بودن مخزن GitHub انجام می‌شود. نبود شرط = `BLOCKED`/`NOT VERIFIED`.
6. **جعبه‌ابزار اختیاری QA شواهد‌محور (`qa/`):** design audit، توکن‌ها، axe، اسکرین‌شات، runtime + سناریو، diff ساختاری المنتور (فقط پروژه‌های المنتور) و گیت نهایی `gate.mjs`.
7. **قواعد مشروط به پشته:** `docs/ELEMENTOR_ARCHITECTURE.md` فقط وقتی اعمال می‌شود که `stack.pageBuilder === "elementor"` باشد. برای هر پشتهٔ دیگر، رویهٔ پیاده‌سازی/QA در مستندات همان پروژه تعیین می‌شود.

### شروع سریع

پیش‌نیاز: Node.js ≥ 18 و `git`. اسکریپت‌های چارچوب فقط از ماژول‌های داخلی Node استفاده می‌کنند.

```bash
git clone https://github.com/vcabolfazl/WebDoc.git
cd WebDoc

# ۱) بررسی قواعد، وضعیت و آمادگی (بدون شبکه)
node scripts/onboard.mjs --offline --json

# ۲) انتخاب زمینهٔ کار جاری (L1/L2/L3)
node scripts/context.mjs --list
node scripts/context.mjs --task intake

# ۳) آزمون‌های چارچوب و اسکن امنیتی/مرزی
node --test scripts/tests/framework.test.mjs
node scripts/check-secrets.mjs
```

### ساخت پروژهٔ جدید از این چارچوب

```bash
# پوشهٔ مقصد باید جدید یا خالی و بیرون از این مخزن باشد
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --title "نام پروژه" --offline
cd ../my-client-project
node scripts/onboard.mjs --offline --json
```

پروژهٔ ساخته‌شده: `.framework-mode = private-project`، `docs/project/*` از قالب‌ها، `.gitignore`های حالت خصوصی برای `client-input/` و `workspace/`، `package.json` با نام/نسخهٔ `0.1.0`، شاخهٔ `main` و commit اولیهٔ محلی. سپس:

1. بریف، دارایی‌های برند، محتوا و رفرنس‌های مشتری را در `client-input/` بگذارید (فایل اصلی هرگز بازنویسی نمی‌شود).
2. `node scripts/discover.mjs` و دوباره `node scripts/onboard.mjs --offline --json` را اجرا کنید.
3. پرسش‌های حیاتی/الزامی بی‌پاسخ را با `node scripts/questionnaire.mjs --set ID=VALUE` ثبت کنید تا آمادگی `READY` یا `READY WITH ASSUMPTIONS` شود.
4. وارد طراحی شوید: `node scripts/context.mjs --task design` و طبق `docs/WORKFLOW.md`.

### انتشار پروژهٔ خصوصی روی GitHub

```bash
# راه الف) ساخت مخزن PRIVATE با gh (احراز هویت‌شده) یا GITHUB_TOKEN
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --github --offline

# راه ب) افزودن دستی remote و سپس تأیید خصوصی بودن پیش از push
git remote add origin https://github.com/<owner>/<repo>.git
node scripts/sync.mjs --verify-private --json
node scripts/sync.mjs --push --json
```

`sync.mjs --push` برای مخزن `private-project` تا وقتی PRIVATE بودن مخزن GitHub تأیید نشود push نمی‌کند و هرگز `--force` ندارد.

### جعبه‌ابزار QA پیش‌نمونهٔ مرجع (اختیاری، فقط برای `prototype/`)

```bash
cd qa && npm install && cd ..

node qa/scripts/design-audit.mjs
node qa/scripts/design-system-audit.mjs
node qa/scripts/axe-audit.mjs
node qa/scripts/screenshot.mjs
node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
node qa/scripts/elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed
node qa/scripts/gate.mjs
```

- پیش‌نمایش صفحه: `prototype/index.html` را در مرورگر باز کنید یا `python -m http.server 8000 --directory prototype`.
- وابستگی‌های QA فقط داخل `qa/` و فقط دو بستهٔ `axe-core@4.14.1` و `playwright-core@1.66.1` هستند؛ مرورگر دانلود نمی‌شود و از Chrome/Chromium نصب‌شده استفاده می‌شود (`CHROME_PATH` اختیاری).
- گزارش‌ها در `qa/reports/` تولید می‌شوند؛ تنها فایل دستی مجاز `qa/reports/review.json` است.

### نتایج تأییدشدهٔ این اسنپ‌شات (2026-12-18)

| ابزار | نتیجهٔ ثبت‌شده | گزارش |
| --- | --- | --- |
| `design-audit.mjs` | ۴۴ از ۴۴ بررسی پاس، ۰ خطا، ۰ هشدار؛ HTML 42.7KB، CSS 42.7KB، JS 7.6KB، فونت 108.5KB، تصویر 0KB | `qa/reports/design-audit.json` |
| `design-system-audit.mjs` | **۷۳ توکن تعریف‌شده = ۷۳ توکن استفاده‌شده**، ۰ خطا، ۰ هشدار | `qa/reports/design-system-audit.json` |
| `axe-audit.mjs` (axe-core 4.14.1) | ۰ نقض در هر سه عرض؛ ۵۰ قاعدهٔ پاس در هر عرض؛ ۱ قاعدهٔ `incomplete` (`color-contrast`) با پوشش محاسبهٔ دستی ۳۸ جفت رنگ | `qa/reports/axe-report.json` |
| `screenshot.mjs` | دسکتاپ `7340px`، تبلت `9359px`، موبایل `12561px`؛ سرریز افقی `0px` در هر سه | `qa/reports/screenshot-report.json` |
| `runtime-audit.mjs --extra prototype-smoke` | `67/67` پاس؛ LCP آزمایشگاهی حداکثر `664ms`، CLS `0`؛ DOM ۵۳۲؛ انتقال `160.4KB`؛ ۰ خطای کنسول/صفحه/درخواست | `qa/reports/runtime-audit.json` |
| `elementor-structural-diff.mjs` (فیکسچر شبیه‌سازی‌شده) | ۲۲ ← ۲۹ عنصر؛ `+7` افزوده، `−0` حذف‌شده، verdict `SAFE` | `qa/reports/elementor-structural-diff.json` |
| `gate.mjs` | `PASS` — امتیاز `89/100` (`Professional`)؛ گیت‌های A,B,C,D,F=`pass`، E=`na` (پیش‌نمونه) | `qa/reports/gate-report.json` |

> **دامنهٔ این نتایج:** فقط پیش‌نمونهٔ مرجع `prototype/index.html` و فقط در Chrome 158 روی Windows. «آزمایشگاهی» یعنی اندازه‌گیری در Chrome محلی بدون throttling شبکه و **جای دادهٔ میدانی Core Web Vitals را نمی‌گیرد**. `qa/reports/review.json` توسط عامل هوش مصنوعی در نقش بازبین QA ثبت شده و **تأیید انسانی/کارفرما یا تأیید المنتور زنده نیست**.

### آنچه تأیید نشده / مسدود است

- **المنتور و وردپرس زنده:** کشف نسخه/ویجت‌ها، ساخت بخش‌به‌بخش بومی، Loop Grid با دادهٔ واقعی، گیت E (ویرایش‌پذیری) و گیت F برای صفحهٔ المنتور `NOT VERIFIED` هستند. `qa/fixtures/elementor/*.json` شبیه‌سازی‌شده‌اند.
- **دادهٔ میدانی Core Web Vitals:** ثبت نشده (`fieldCwv: null`).
- **مهارت‌های طراحی بیرونی:** نصب/تأیید نشده‌اند ([docs/SKILLS.md](docs/SKILLS.md)).
- **آزمون صفحه‌خوان واقعی (NVDA/VoiceOver)، Firefox/Safari/Edge و دستگاه واقعی موبایل:** انجام نشده (`T-20`، `T-21`).
- **مجوز نرم‌افزار چارچوب:** تصمیم‌گیری نشده (`UNLICENSED`، بدون `LICENSE`).

### ساختار مخزن

```
AGENTS.md                  قواعد سخت عامل‌ها و چرخهٔ کاری
README.md                  همین فایل
CONTRIBUTING.md            قواعد تغییر، آزمون و کامیت
SECURITY.md                امنیت، حریم داده و مرز عمومی/خصوصی
.framework-mode            public-master | private-project
docs/                      مستندات چارچوب (L1/L2/L3؛ نقشه در docs/CONTEXT_INDEX.md)
scripts/                   ابزارهای CLI + lib/ + tests/ (README در scripts/README.md)
templates/                 قالب‌های intake، project-documents، modes، qa-reports
examples/sample-project/   نمونهٔ کاملاً ساختگی برای تمرین
skills/                    محل Skillهای محلی تأییدشده (فعلاً خالی)
prototype/                 آزمایشگاه مرجع و فیکسچر QA (فارسی/RTL؛ نه پیش‌فرض پروژه‌ها)
qa/                        ابزارهای QA اختیاری + سناریو + فیکسچر + گزارش‌ها
client-input/              تنها خانهٔ ورودی مشتری (در public-master فقط اسکلت مجاز)
workspace/                 خروجی‌های تولیدشده (در public-master فقط اسکلت مجاز)
.github/workflows/ci.yml   CI: اسکن راز، آزمون‌های چارچوب، QA مرجع
```

### مستندات کلیدی

- شروع و نقشهٔ زمینه: [docs/START.md](docs/START.md)، [docs/CONTEXT_INDEX.md](docs/CONTEXT_INDEX.md)
- آنبوردینگ و ورودی مشتری: [docs/ONBOARDING.md](docs/ONBOARDING.md)، [docs/CLIENT_INPUT.md](docs/CLIENT_INPUT.md)
- جریان کار و QA: [docs/WORKFLOW.md](docs/WORKFLOW.md)، [docs/DESIGN_QA.md](docs/DESIGN_QA.md)
- معماری المنتور (فقط پروژه‌های المنتور): [docs/ELEMENTOR_ARCHITECTURE.md](docs/ELEMENTOR_ARCHITECTURE.md)
- همگام‌سازی GitHub: [docs/GITHUB_SYNC.md](docs/GITHUB_SYNC.md)، [SECURITY.md](SECURITY.md)
- وضعیت واقعی و تحویل: [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)، [docs/HANDOFF.md](docs/HANDOFF.md)

### مشارکت و امنیت

- پیش از تغییر چارچوب، [`CONTRIBUTING.md`](CONTRIBUTING.md) را بخوانید.
- هرگز رمز، `.env`، دامپ پایگاه‌داده یا دادهٔ واقعی مشتری را کامیت نکنید؛ پیش از هر commit `node scripts/check-secrets.mjs` را اجرا کنید.
- گزارش آسیب‌پذیری را طبق [`SECURITY.md`](SECURITY.md) خصوصی نگه دارید.

### مجوز

هنوز مجوزی انتخاب نشده است (`UNLICENSED`). مجوز فقط با تصمیم صریح مالک مخزن اضافه می‌شود.
