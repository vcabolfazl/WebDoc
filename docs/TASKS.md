# TASKS — برد کارها

> به‌روزرسانی: ۲۰۲۶-۱۲-۱۸. وضعیت‌ها: `DONE` (با شاهد)، `IN PROGRESS`، `OPEN`، `BLOCKED` (نیازمند ورودی بیرونی). در پروژهٔ خصوصی، برد کارها در `docs/project/TASKS.md` است؛ این فایل برد کارهای خود چارچوب عمومی و پیش‌نمونهٔ مرجع است. برای ثبت ساخت‌یافته از `node scripts/update-docs.mjs --type task …` استفاده کنید.

## ۱) انجام‌شده — چارچوب عمومی v0.2.1 (با شاهد)

| شناسه | کار | وضعیت | شاهد |
| --- | --- | --- | --- |
| T-30 | ابزارهای آنبوردینگ تطبیقی، پرسش‌نامه، کشف ورودی، آمادگی و ریسک/وابستگی: `onboard`, `questionnaire`, `discover` + کتابخانه‌ها | `DONE` | `scripts/{onboard,questionnaire,discover}.mjs`، `scripts/lib/{questionnaire,discovery,readiness}.mjs`؛ آزمون‌های ۳ تا ۵ در `scripts/tests/framework.test.mjs` (۱۳/۱۳ پاس) |
| T-31 | مرز عمومی/خصوصی و اسکنر راز/مرز: `.framework-mode`، `.gitignore`ها، `check-secrets.mjs`، قالب‌های `templates/modes/` | `DONE` | `node scripts/check-secrets.mjs` → ۰ یافته؛ آزمون‌های ۵ و ۶ در `framework.test.mjs` |
| T-32 | همگام‌سازی امن GitHub: fetch/fast-forward محافظت‌شده، push بدون force، تأیید PRIVATE بودن GitHub | `DONE` | `scripts/sync.mjs`، `scripts/lib/git-sync.mjs`، آزمون ۷؛ `docs/GITHUB_SYNC.md`؛ مخزن عمومی `vcabolfazl/WebDoc` با `git push -u origin main` منتشر شد (تأیید با `git ls-remote`) |
| T-33 | ساخت پروژهٔ خصوصی مستقل: `init-project.mjs` (`private-project`، `docs/project/*`، ignoreهای خصوصی، git اولیه، `--github` محافظت‌شده) | `DONE` (محلی؛ `--github` نیازمند `gh`/`GITHUB_TOKEN`) | `scripts/init-project.mjs`، آزمون ۸ و آزمون رگرسیون بدون هویت git؛ فولدر استارتر بیرون مخزن با `--offline` و بررسی `onboard.mjs`/`check-secrets.mjs` |
| T-34 | بارگذاری تدریجی زمینه: `context.mjs` + `docs/CONTEXT_INDEX.md` (L1/L2/L3 و وظیفه‌ها) | `DONE` | `scripts/context.mjs`، آزمون‌های ۱۱؛ `node scripts/context.mjs --list --json` |
| T-35 | ثبت رویدادهای مستندات: `update-docs.mjs` (change/task/decision/session؛ هدف `docs/project/*` در پروژهٔ خصوصی) | `DONE` | `scripts/update-docs.mjs`، آزمون‌های ۹ و ۱۰ |
| T-36 | مستندات عمومی v0.2.0 و پشتیبانی: `AGENTS.md`، `README.md`، `CONTRIBUTING.md`، `SECURITY.md`، `scripts/README.md`، `skills/README.md`، `examples/README.md` + نمونهٔ ساختگی، `templates/qa-reports/README.md`، `.github/workflows/ci.yml`، `docs/{START,CONTEXT_INDEX,ONBOARDING,CLIENT_INPUT,GITHUB_SYNC,WORKFLOW,PROJECT_STATUS,TASKS,DECISIONS,CHANGELOG,ROADMAP,TEAM_RULES,TEAM_SYNC,HANDOFF,SKILLS}.md` | `DONE` | فایل‌های موجود؛ آزمون ۱۲ (بدون ادعای Skill بیرونی و اسکن پاک ریشه) |
| T-37 | هم‌راستاسازی QA مرجع با ابزارها: گیت‌ها، نقشهٔ اصلاح، `design-system-audit`، `runtime-audit` (هدف لمسی/LCP محدود)، `elementor-structural-diff`، `prototype` | `DONE` | گزارش‌های تازه در `qa/reports/` و `gate-report.json` → `PASS` ۸۹/۱۰۰ (فقط `kind: "prototype"`) |
| T-38 | آزمون و بررسی نهایی چارچوب: ۱۳/۱۳ آزمون، `node --check` روی اسکریپت‌ها، اسکن راز/مرز ریشه، آمادگی آفلاین | `DONE` | خروجی اجرای همین تحویل: `node --test scripts/tests/framework.test.mjs` (۱۳ پاس)، `node scripts/check-secrets.mjs` (۰ یافته)، `node scripts/onboard.mjs --offline --json` |
| T-39 | آماده‌سازی فولدر استارتر قابل کپی برای شروع پروژهٔ جدید (بیرون از مخزن عمومی) | `DONE` | فولدر `C:\Users\MDNsys\Downloads\WebDoc-starter` با `init-project.mjs --offline` ساخته شد؛ `.framework-mode=private-project`؛ commitهای `eb26268` و `7f077cc`؛ `check-secrets` → ۰ یافته (۱۵۰ فایل، حالت `private-project`)؛ `onboard --offline --no-write` → `mode: private-project`، `readiness: BLOCKED` (طبیعی: هنوز بریف مشتری نیست) |
| T-40 | کامیت محلی چارچوب با Conventional Commits (بدون push) | `DONE` | `git log --oneline` روی شاخهٔ `main` (محلی؛ بدون remote): `75e425a` (`feat: initialize reusable website design agent framework v0.2.0`) و commitهای مستندات این نشست |
| T-41 | تکمیل نشست ادامه: رفع placeholderهای مستندات، هم‌راستاسازی ارقام `DESIGN_QA.md` با گزارش‌ها، ثبت ADR-013 و ساخت واقعی استارتر/کامیت‌ها | `DONE` | این نشست: `docs/{DESIGN_QA,TEAM_SYNC,CHANGELOG,HANDOFF,DECISIONS,TASKS,PROJECT_STATUS}.md`، `README.md`؛ `node --test scripts/tests/framework.test.mjs` (۱۲/۱۲)؛ `node scripts/check-secrets.mjs` (۰ یافته) |
| T-42 | انتشار عمومی چارچوب روی GitHub + README دوزبانهٔ سئوشده + توضیح و topicهای مخزن | `DONE` | `https://github.com/vcabolfazl/WebDoc` (PUBLIC، شاخهٔ `main`)؛ remote=`origin`؛ push تأییدشده با `git ls-remote` (HEAD=local HEAD)؛ توضیح + ۲۰ topic با API تنظیم شد؛ `README.md` بازنویسی شد |
| T-43 | رفع شکست CI در commit اولیه (`init-project` بدون هویت git) + آزمون رگرسیون | `DONE` | `gitCommitArgs` در `scripts/lib/framework.mjs`؛ استفاده در `init-project.mjs` و `sync.mjs`؛ آزمون جدید در `framework.test.mjs` (۱۳/۱۳ پاس)؛ CI پس از push روی `2c15542` سبز شد (اجرای `50344267173`؛ هر دو job موفق) |

## ۲) انجام‌شده — پیش‌نمونهٔ مرجع و QA (v0.1.x / مرجع)

| شناسه | کار | وضعیت | شاهد |
| --- | --- | --- | --- |
| T-01 | پایه‌ریزی مخزن، `.gitignore`، مخزن محلی git روی `main` | `DONE` | ساختار پوشه‌ها؛ `.gitignore`؛ بدون remote |
| T-02 | سیستم طراحی توکن‌محور پیش‌نمونهٔ مرجع (۷۳ توکن) و تأیید کنتراست ۳۸ جفت | `DONE` | `prototype/css/tokens.css`؛ `qa/reports/design-system-audit.json` (۷۳=۷۳، ۰ خطا/هشدار)؛ جدول کنتراست در `docs/DESIGN_QA.md` |
| T-03 | پیش‌نمونهٔ مرجع «آزمایشگاه سیستم طراحی» (HTML/CSS/JS + فونت محلی) | `DONE` | `prototype/index.html`؛ ۳ اسکرین‌شات در `qa/reports/screenshots/` |
| T-04 | جعبه‌ابزار QA مرجع: ۷ ابزار + `_shared.mjs` + سناریوی `prototype-smoke.mjs` | `DONE` | `qa/scripts/*.mjs`؛ `qa/scenarios/prototype-smoke.mjs`؛ `node --check` |
| T-05 | اجرای QA و تولید گزارش‌های واقعی (design، tokens، axe، screenshots، runtime، diff) | `DONE` | گزارش‌های `qa/reports/{design-audit,design-system-audit,axe-report,screenshot-report,runtime-audit,elementor-structural-diff}.json` |
| T-06 | رفع نقص‌های کشف‌شده (CLS فونت، انتظار اسکرول، استثنای `!important` کاهش حرکت، `incompleteDetails` در axe، `shiftLog` در runtime، آزمون `Escape`) | `DONE` | گزارش‌های تازه در `qa/reports/`؛ `docs/CHANGELOG.md` |
| T-07 | بازبینی چالش‌گرانهٔ پیش‌نمونه/ابزارها/مستندات و ثبت رکورد | `DONE` | `qa/reports/review.json` (بازبین: عامل هوش مصنوعی در نقش QA؛ نه تأیید انسانی مستقل)؛ یادداشت‌ها در `docs/TEAM_SYNC.md` |
| T-08 | اجرای گیت نهایی پس از ثبت `review.json` | `DONE` | `node qa/scripts/gate.mjs` → `PASS` ۸۹/۱۰۰ (`Professional`) برای `kind: "prototype"`؛ `qa/reports/gate-report.json` |
| T-09 | مستندات عملیاتی فارسی و هم‌راستا با v0.2.0 | `DONE` | فایل‌های `AGENTS.md`، `README.md`، `docs/*.md` |
| T-10 | کامیت‌های محلی با Conventional Commits (بدون remote) | `DONE` | `git log --oneline` محلی |
| T-11 | آزمون منفی ابزار diff المنتور (حذف/تغییر نوع/شناسهٔ تکراری) | `DONE` | اجرای موقت با خروج ۲ و verdict `REVIEW_REQUIRED`؛ فایل موقت حذف شد (در گزارش‌های ذخیره‌شده نیست) |
| T-12 | بررسی تکمیلی عرض‌های میانی/باریک (۷۲۰/۴۸۰/۳۲۰) و حالت کاهش حرکت/کیبورد/فوکوس | `DONE` | گزارش موقت (حذف‌شده)؛ خلاصه در `docs/DESIGN_QA.md` بند ۵٫۲ و `review.json` |

## ۳) باز (پیش از تحویل تولیدی / شروع پروژهٔ واقعی)

| شناسه | کار | وضعیت | توضیح / شرط بستن |
| --- | --- | --- | --- |
| T-20 | آزمون دستی با صفحه‌خوان واقعی (NVDA/VoiceOver) | `OPEN` | انجام نشده؛ اتکا بر axe و بازبینی ARIA بوده است. پیش از تحویل اولین پروژهٔ تولیدی انجام شود |
| T-21 | آزمون در Firefox/Safari/Edge و دستگاه واقعی موبایل | `OPEN` | فقط Chrome 158 روی Windows آزمایش شده؛ ویژگی‌های `color-mix`/`mask-image` باید در مرورگرهای هدف بررسی شوند |
| T-22 | تعریف پروژهٔ واقعی مشتری اول و ساخت کپی خصوصی آن | `OPEN` | نیازمند بریف تأییدشدهٔ کارفرما؛ با `init-project.mjs` یا کپی از فولدر استارتر؛ رویه در `docs/START.md` و `docs/WORKFLOW.md` |

## ۴) مسدود (نیازمند ورودی بیرونی)

| شناسه | کار | وضعیت | ورودی لازم برای رفع انسداد |
| --- | --- | --- | --- |
| B-02 | نصب و راستی‌آزمایی Skillهای طراحی بیرونی (از جمله منبع اختیاری `https://github.com/emilkowalski/skills`) | `BLOCKED` | منبع رسمی نصب/مجوز و دسترسی؛ سپس تأیید در فهرست مهارت‌های نشست؛ `docs/SKILLS.md` |
| B-03 | کشف و پیاده‌سازی بومی المنتور روی سایت واقعی (گیت E) | `BLOCKED` / `NOT VERIFIED` | URL استیجینگ/زنده + دسترسی مدیر وردپرس/المنتور + بکاپ؛ PHP/Composer/WP-CLI نصب نیست و XAMPP اجرا نیست. فقط اگر پشتهٔ پروژه المنتور باشد |
| B-04 | دادهٔ میدانی Core Web Vitals و گیت F برای صفحهٔ المنتور | `BLOCKED` / `NOT VERIFIED` | URL عمومی/استیجینگ + منبع دادهٔ میدانی معتبر (PageSpeed Insights/CrUX/Search Console/RUM) برای موبایل و دسکتاپ |
| B-05 | بریف، محتوا، هویت بصری و تصمیم‌های زبان/جهت/پشتهٔ پروژهٔ اول مشتری | `BLOCKED` | پاسخ‌های کشف از طریق `onboard.mjs`/`questionnaire.mjs` و فایل‌های مجاز در `client-input/` |
| B-07 | انتخاب مجوز نرم‌افزار چارچوب | `OPEN` (منتظر تصمیم مالک) | تصمیم صریح مالک؛ تا آن زمان `package.json` مقدار `UNLICENSED` دارد و `LICENSE` اضافه نمی‌شود |

> `B-01` (همگام‌سازی GitHub/remote)، `B-06` (بکاپ راه دور) و `B-08` (CI راه دور) بسته شدند؛ شاهد در `T-42` و `T-43`. برای مخزن **خصوصی** پروژهٔ مشتری همچنان `gh` احراز هویت‌شده یا `GITHUB_TOKEN` لازم است.

## ۵) کارهای بعدی پیشنهادی (پس از رفع انسداد)

1. تصمیم مجوز (B-07) و سپس به‌روزرسانی `package.json`/`LICENSE` فقط بر اساس همان تصمیم.
2. برای هر پروژهٔ واقعی، مخزن **PRIVATE** مستقل بسازید (نیازمند `gh` احراز هویت‌شده یا `GITHUB_TOKEN`)، visibility را تأیید و با `sync.mjs --push` امن push کنید؛ مخزن عمومی چارچوب (`B-01`) قبلاً منتشر شده است.
3. دریافت بریف پروژهٔ اول (B-05)؛ ساخت کپی مستقل/استارتر، اجرای آنبوردینگ تا آمادگی، و طی `docs/WORKFLOW.md`.
4. اگر پشتهٔ پروژه المنتور است: دریافت دسترسی استیجینگ (B-03)، طی `docs/ELEMENTOR_ARCHITECTURE.md`، ثبت شاهد گیت E، و پس از انتشار URL عمومی ثبت دادهٔ میدانی CWV (B-04) و اجرای `gate.mjs` با `kind` غیر از `prototype`.
5. پیش از تحویل تولیدی: T-20 و T-21.
