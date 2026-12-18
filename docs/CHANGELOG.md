# CHANGELOG — تاریخچهٔ تغییرات

> قالب بر پایهٔ Keep a Changelog و نسخه‌گذاری معنایی. تاریخ‌ها میلادی (YYYY-MM-DD) و به‌وقت UTC ثبت می‌شوند.

## [0.2.1] — 2026-12-18

### Added

- **انتشار عمومی مخزن:** چارچوب روی `https://github.com/vcabolfazl/WebDoc` (شاخهٔ `main`، PUBLIC) منتشر شد؛ توضیح مخزن و ۲۰ topic برای جست‌وجوی GitHub تنظیم شد.
- **README دوزبانه و سئوشده:** بازنویسی کامل `README.md` با بخش انگلیسی (برای جست‌وجوی GitHub) + بخش فارسی، جدول امکانات، نمودار جریان کار، راهنمای شروع سریع، راهنمای ساخت پروژهٔ خصوصی، جعبه‌ابزار QA، ساختار مخزن و وضعیت صادقانهٔ شواهد.
- **آزمون رگرسیون:** `init-project` باید حتی وقتی git هویت `user.name`/`user.email` ندارد (رانر تازهٔ CI) هم commit اولیه بزند.

### Fixed

- **commit بدون هویت git:** `scripts/lib/framework.mjs` تابع `gitCommitArgs` را گرفت و `init-project.mjs` و `sync.mjs` هنگام نبود هویت git از هویت جایگزین (`Website Design Agent Framework <framework@localhost>`) با `-c` استفاده می‌کنند؛ پیش‌تر commit اولیه در GitHub Actions شکست می‌خورد و آزمون ۸ fail می‌شد.

### Changed

- نسخهٔ چارچوب به `0.2.1` رسید (`package.json`، نشان README).
- وضعیت GitHub از `BLOCKED` به «منتشرشده» تغییر کرد؛ CI روی GitHub Actions فعال شد.
- CI پس از push روی commit `2c15542` سبز شد (اجرای `50344267173`؛ هر دو job موفق).

## [0.2.0] — 2026-12-18

### Added

- **هستهٔ عمومی چارچوب:** `scripts/lib/framework.mjs` (ریشه/حالت/آرگومان/فایل/git/ابزار)، `questionnaire.mjs` (موتور تطبیقی ۸۴ پرسش، ۲۷ شرطی)، `discovery.mjs` (کشف و ایندکس بدون تغییر فایل اصلی)، `readiness.mjs` (آمادگی، ریسک، وابستگی، محیط/Skill)، `git-sync.mjs` (همگام‌سازی امن و تأیید PRIVATE).
- **CLIها:** `onboard.mjs` (آنبوردینگ تطبیقی و برچسب آمادگی `READY` / `READY WITH ASSUMPTIONS` / `BLOCKED`)، `questionnaire.mjs`، `discover.mjs`، `context.mjs` (بارگذاری تدریجی L1/L2/L3)، `sync.mjs` (fetch/fast-forward در حالت پاک، push بدون force، تأیید PRIVATE)، `check-secrets.mjs`، `init-project.mjs` (ساخت `private-project` مستقل)، `update-docs.mjs`.
- **قالب‌ها:** `templates/client-intake/*` (شامل `questionnaire.json` و `project-profile.template.json`)، `templates/project-documents/*`، `templates/modes/*`، `templates/qa-reports/README.md`.
- **مستندات عملیاتی:** `docs/START.md`، `CONTEXT_INDEX.md`، `ONBOARDING.md`، `CLIENT_INPUT.md`، `GITHUB_SYNC.md`، `WORKFLOW.md`، `ROADMAP.md`، `TEAM_RULES.md`، `TEAM_SYNC.md`، `SKILLS.md`، `HANDOFF.md`، `examples/` (نمونهٔ ساختگی)، `.github/workflows/ci.yml`.
- **آزمون‌های چارچوب:** `scripts/tests/framework.test.mjs` — ۱۲ آزمون (آنبوردینگ، مرز عمومی/خصوصی، اسکنر راز، همگام‌سازی، init-project، update-docs، context، ریشهٔ پاک).
- **فولدر استارتر قابل‌کپی:** `C:\Users\MDNsys\Downloads\WebDoc-starter` ساخته‌شده با `init-project.mjs --offline` (`.framework-mode=private-project`، ignoreهای خصوصی، `docs/project/*`، قالب‌های `client-input/*`، commitهای اولیهٔ محلی).

### Changed

- مستندات ناهم‌خوان با گزارش‌ها هم‌راستا شد: ارقام `docs/DESIGN_QA.md` (حجم‌ها، ارتفاع اسکرین‌شات، LCP، انتقال) با `qa/reports/` منطبق شد؛ placeholderهای باقی‌ماندهٔ `docs/TEAM_SYNC.md`، `docs/DESIGN_QA.md` و `docs/CHANGELOG.md` با مقادیر واقعی جایگزین شد؛ بازهٔ ADR در `docs/HANDOFF.md` اصلاح شد.

### Fixed

- ثبت واقعی commitهای محلی چارچوب (Conventional Commits) و ساخت واقعی فولدر استارتر که در تحویل قبلی فقط ادعا شده بود.

### Known limitations / Not verified

- همان محدودیت‌های `[0.1.0]`: GitHub/CI `BLOCKED`، المنتور زنده و گیت E/F میدانی `NOT VERIFIED`، Skillهای بیرونی نصب‌نشده، مجوز نرم‌افزار `OPEN`، پروژهٔ اول مشتری `OPEN`.

## [0.1.0] — 2026-12-18

### Added

- **ساختار مخزن:** `AGENTS.md`، `README.md`، `.gitignore` (شامل `node_modules/`، `.env*`، لاگ‌ها، فایل‌های موقت بازرسی)، `docs/` با اسناد `START`، `TEAM_RULES`، `WORKFLOW`، `DESIGN_SYSTEM`، `DESIGN_QA`، `ELEMENTOR_ARCHITECTURE`، `ROADMAP`، `TASKS`، `PROJECT_STATUS`، `DECISIONS`، `CHANGELOG`، `TEAM_SYNC`، `HANDOFF`، `SKILLS`.
- **سیستم طراحی و پیش‌نمونه:** `prototype/index.html` («آزمایشگاه سیستم طراحی»)، `prototype/css/tokens.css` (۷۳ توکن: ۲۶ رنگ، ۱۹ تایپوگرافی، ۹ فاصله، ۵ شعاع، ۲ سایه، ۵ حرکت، ۴ چیدمان، ۳ لایه)، `css/base.css`، `css/components.css`، `js/main.js` (ناوبری موبایل با `Escape` و بازگشت فوکوس، تب‌های ARIA با ناوبری RTL، اعتبارسنجی فرم، نمایش تدریجی)، فونت محلی `Vazirmatn-Variable.woff2` با `OFL.txt` و `AUTHORS.txt`.
- **اجزای رابط:** لینک پرش، سربرگ چسبان، ناوبری واکنش‌گرا، دکمه‌ها (اصلی/ثانویه/شبح/آیکونی/غیرفعال)، نشانه‌ها، اعلان، تب‌های تایپوگرافی/فاصله/حرکت، آکاردئون بومی `<details>`، فرم نمونه با خطاهای درون‌خطی و `role="status"`، کارت‌های الگو با جلدهای SVG درون‌خطی، نوار تیرهٔ سرمه‌ای، کارت‌های شش گیت، پابرگ.
- **جعبه‌ابزار QA:** `qa/scripts/_shared.mjs` (سرور موقت `127.0.0.1`، یافتن Chrome نصب‌شده، viewportها، `settlePage`)، `design-audit.mjs`، `design-system-audit.mjs`، `axe-audit.mjs`، `screenshot.mjs`، `runtime-audit.mjs`، `elementor-structural-diff.mjs`، `gate.mjs`.
- **سناریوی تعاملی:** `qa/scenarios/prototype-smoke.mjs` (ناوبری موبایل باز/بستن با `Escape`، کلیک لینک و اسکرول، تب‌ها با کلیک و `ArrowLeft/ArrowRight/Home`، آکاردئون، فرم خالی/نیمه‌نامعتبر/معتبر، نمایش تدریجی).
- **پشتیبانی گیت:** `qa/remediation-map.json` (۹۵ کد خطا: ۴۰ `DA-*`، ۱۰ `DS-*`، ۱۲ `RT-*`، ۳۳ `AXE-*`)، `qa/review.template.json`.
- **فیکسچرهای المنتور:** `qa/fixtures/elementor/page-before.json` و `page-after.json` (شبیه‌سازی‌شده؛ ۲۲ ← ۲۹ عنصر).
- **شواهد گزارش‌شده:** `qa/reports/{design-audit,design-system-audit,axe-report,screenshot-report,runtime-audit,elementor-structural-diff,review,gate-report}.json` و `qa/reports/screenshots/prototype-{1440,768,390}.png`.
- **بازبینی:** `qa/reports/review.json` با امتیاز `89/100` (`Professional`) و یادداشت‌های بازبین (عامل هوش مصنوعی — نقش بازبین QA؛ نه تأیید انسانی مستقل).
- **Decision Records:** `ADR-001` تا `ADR-012` در `docs/DECISIONS.md`.

### Changed

- فونت وب از `font-display: swap` به `font-display: optional` همراه `<link rel="preload" ... as="font" type="font/woff2" crossorigin>` تغییر کرد تا جابه‌جایی چیدمان ناشی از تعویض فونت حذف شود (CLS آزمایشگاهی از ۰٫۱۱۳۵ دسکتاپ / ۰٫۱۵۴۴ تبلت به ۰ رسید و فونت همچنان بارگذاری می‌شود).
- سناریوی ناوبری دسکتاپ به‌جای تأخیر ثابت، با `waitForFunction` منتظر قرارگرفتن هدف در دید می‌ماند (رفع خطای زمان‌بندی اسکرول نرم).
- `axe-audit.mjs` پیش از اجرای axe صفحه را تا انتها اسکرول می‌کند تا محتوای `data-reveal` بررسی شود و `incompleteDetails` را ثبت می‌کند.
- `runtime-audit.mjs` فیلد تشخیصی `shiftLog` را برای منابع CLS ثبت می‌کند.
- `design-audit.mjs` بررسی `!important` را فقط در بلوک `@media (prefers-reduced-motion: reduce)` مجاز می‌داند (استثنای کاهش حرکت).
- `prototype-smoke.mjs` آزمون بستن منوی موبایل با `Escape` و بازگشت فوکوس را اضافه کرد.

### Fixed

- خطای نحوی (نقل‌قول اضافه) در `qa/scripts/design-audit.mjs` رفع شد.
- شمارش نادرست `!important` در حالت کاهش حرکت (که `design-audit` را با هشدار روبه‌رو می‌کرد) با استثنای بلوک `prefers-reduced-motion` رفع شد.
- `incomplete` قاعدهٔ `color-contrast` در ناحیهٔ قهرمان با محاسبهٔ ریاضی ۳۸ جفت رنگ مستند و پوشش داده شد (ناحیهٔ دارای شبه‌عنصر/گرادیان تزئینی، خارج از توان محاسبهٔ خودکار axe).

### Security

- `.gitignore` شامل `node_modules/`، `qa/node_modules/`، `.env*`، `*.local`، لاگ‌ها، فایل‌های سیستمی و فایل‌های موقت بازرسی.
- هیچ رمز، توکن، کلید API یا دادهٔ مشتری در مخزن یا گزارش‌ها نیست؛ تمام دارایی‌ها محلی‌اند و هیچ CDN/منبع خارجی در HTML/CSS/JS استفاده نمی‌شود.
- محدودسازی کد: بدون `eval`، `new Function`، `document.write`، `innerHTML`، استایل درون‌خطی یا اسکریپت درون‌خطی.

### Known limitations / Not verified

- **همگام‌سازی GitHub انجام نشد** (`BLOCKED`): remote، توکن/SSH و `gh` در دسترس نبود؛ فقط کامیت محلی داریم.
- **مهارت‌های طراحی بیرونی** (Taste، Impeccable، UI UX Pro Max، Frontend Design، Agent Browser، FindSkills) نصب نیستند و استفاده نشدند؛ جایگزین‌های درون‌مخزن در `docs/SKILLS.md`.
- **المنتور/وردپرس زنده:** کشف، ساخت بومی، Loop Grid، فرم واقعی و گیت E `NOT VERIFIED`؛ ابزار diff فقط روی فیکسچر شبیه‌سازی‌شده آزموده شده است.
- **دادهٔ میدانی CWV:** ثبت نشده (`fieldCwv: null`)؛ گیت F برای صفحهٔ المنتور `NOT VERIFIED`؛ اعداد LCP/CLS فقط آزمایشگاهی‌اند.
- **آزمون صفحه‌خوان واقعی و مرورگرهای غیر Chromium** انجام نشده است.
- **پروژهٔ اول مشتری** هنوز تعریف نشده است؛ این نسخه فقط خودِ سیستم را آماده می‌کند.
