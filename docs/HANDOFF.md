# HANDOFF — تحویل نشست و بازگشایی در نشست بعد

> نشست تحویل: ۲۰۲۶-۱۲-۱۸ | نسخهٔ چارچوب: `0.2.1` | حالت مخزن: `public-master` | وضعیت گیت پیش‌نمونهٔ مرجع: `PASS` (`89/100`, `Professional`, فقط `kind: "prototype"`).

## ۱) این نشست چه چیزی ساخت؟

چارچوب عمومی و قابل‌استفادهٔ مجدد دستیار طراحی سایت «وبداک» تکمیل و هم‌راستا شد:

1. **هستهٔ عمومی چارچوب (v0.2.0):**
   - `scripts/lib/framework.mjs` (ریشه/حالت/آرگومان/فایل/git/ابزار)، `questionnaire.mjs` (موتور تطبیقی ۸۴ پرسش، ۲۷ شرطی)، `discovery.mjs` (کشف و ایندکس بدون تغییر فایل اصلی)، `readiness.mjs` (آمادگی، ریسک، وابستگی، محیط/Skill)، `git-sync.mjs` (همگام‌سازی امن و تأیید PRIVATE).
   - CLIها: `onboard.mjs`، `questionnaire.mjs`، `discover.mjs`، `context.mjs`، `sync.mjs`، `check-secrets.mjs`، `init-project.mjs`، `update-docs.mjs`.
   - قالب‌ها: `templates/client-intake/*` (شامل `questionnaire.json` و پروفایل)، `templates/project-documents/*`، `templates/modes/*`، `templates/qa-reports/README.md`.
   - آزمون‌ها: `scripts/tests/framework.test.mjs` — ۱۲ آزمون (آنبوردینگ، مرز عمومی/خصوصی، اسکنر راز، همگام‌سازی، init-project، update-docs، context، ریشهٔ پاک).
2. **مرز عمومی/خصوصی و امنیت:** `.framework-mode = public-master`؛ `client-input/` و `workspace/` در این حالت فقط اسکلت مجاز دارند؛ `init-project.mjs` کپی مستقل `private-project` می‌سازد؛ `check-secrets.mjs` رازها/فایل‌های ممنوع/ردیابی وابستگی‌ها/نقض مرز را می‌سنجد.
3. **مستندات عملیاتی فارسی:** `AGENTS.md`، `README.md`، `CONTRIBUTING.md`، `SECURITY.md`، `scripts/README.md`، `skills/README.md`، `examples/README.md` + نمونهٔ ساختگی، `.github/workflows/ci.yml` و `docs/` شامل `START`, `CONTEXT_INDEX`, `ONBOARDING`, `CLIENT_INPUT`, `GITHUB_SYNC`, `WORKFLOW`, `PROJECT_STATUS`, `TASKS`, `DECISIONS` (ADR-001..013), `CHANGELOG`, `ROADMAP`, `TEAM_RULES`, `TEAM_SYNC`, `HANDOFF`, `SKILLS`, `DESIGN_QA`, `DESIGN_SYSTEM`, `ELEMENTOR_ARCHITECTURE`.
4. **پیش‌نمونه/آزمایشگاه مرجع و QA اختیاری:** `prototype/` (فارسی/RTL، ۷۳ توکن، فونت محلی، JS خالص) و `qa/` (۷ ابزار + سناریو + ۹۷ کد در نقشهٔ اصلاح). این‌ها فقط فیکسچر/آزمایشگاه مرجع‌اند و پیش‌فرض همهٔ پروژه‌ها نیستند.
5. **فولدر استارتر:** یک کپی `private-project` بیرون از مخزن عمومی در `C:\Users\MDNsys\Downloads\WebDoc-starter` با `init-project.mjs --offline` ساخته شد؛ `.framework-mode=private-project`، ignoreهای خصوصی، `docs/project/*` از قالب‌ها، قالب‌های `client-input/*` ساخته‌شده، commitهای اولیهٔ محلی (`chore: initialize private project from framework template` و `chore: materialize client-intake templates in starter`)؛ `check-secrets` (۰ یافته، حالت `private-project`) و `onboard` روی آن اجرا شد. برای هر پروژهٔ جدید یک کپی با نام دیگر بگیرید.
6. **انتشار عمومی روی GitHub (v0.2.1):**
   - مخزن **PUBLIC** روی `https://github.com/vcabolfazl/WebDoc` (شاخهٔ `main`، remote=`origin`)؛ push تأییدشده با `git ls-remote` (HEAD = HEAD محلی)؛ commitهای `75e425a`، `397c8bc` و `afb57ba`.
   - `README.md` دوزبانه (انگلیسی برای کشف‌پذیری GitHub، سپس فارسی) با نشان‌ها، جدول ویژگی‌ها، نمودار Mermaid، شروع سریع، ساخت پروژهٔ خصوصی، نقشهٔ مستندات و محدودیت‌های صادقانه.
   - description و ۲۰ topic مخزن با GitHub API تنظیم شد (ADR-014).
   - اجرای اول CI به‌دلیل نبود هویت git در رانر تازه شکست خورد؛ با `gitCommitArgs` در `scripts/lib/framework.mjs` (استفاده در `init-project.mjs` و `sync.mjs`) و آزمون رگرسیون رفع شد (ADR-015)؛ `node --test` → ۱۳/۱۳ پاس.

## ۲) نتایج تأییدشده (منبع: `qa/reports/` و اجرای ابزارها)

| موضوع | نتیجه |
| --- | --- |
| آزمون‌های چارچوب | `node --test scripts/tests/framework.test.mjs` → ۱۳/۱۳ پاس (شامل آزمون رگرسیون هویت git) |
| اسکن راز/مرز ریشه | `node scripts/check-secrets.mjs` → ۰ یافته |
| `design-audit` | `44/44` پاس، ۰ خطا، ۰ هشدار؛ HTML ۴۲٫۷KB، CSS ۴۲٫۷KB، JS ۷٫۶KB، فونت ۱۰۸٫۵KB، تصویر ۰KB |
| `design-system-audit` | ۳ CSS / ۱ JS / ۱ HTML؛ ۷۳ توکن تعریف‌شده = ۷۳ استفاده‌شده؛ ۰ خطا، ۰ هشدار |
| `axe-audit` | ۰ نقض در ۱۴۴۰/۷۶۸/۳۹۰؛ ۵۰ قاعدهٔ پاس در هر عرض؛ ۱ قاعدهٔ `incomplete` (`color-contrast`: ۱۳ گره دسکتاپ، ۱۲ تبلت، ۱۲ موبایل) با پوشش محاسبهٔ دستی ۳۸ جفت رنگ |
| `screenshot` | دسکتاپ `7340px` / `768.2KB`؛ تبلت `9359px` / `516.5KB`؛ موبایل `12561px` / `479.3KB`؛ سرریز افقی `0px` |
| `runtime-audit --extra prototype-smoke` | `67/67` پاس (۲۱/۲۱، ۲۳/۲۳، ۲۳/۲۳)؛ LCP آزمایشگاهی دسکتاپ `664ms`، تبلت `332ms`، موبایل `260ms`؛ CLS `0`؛ DOM ۵۳۲؛ انتقال `160.4KB`؛ فونت `loaded` (۱ face)؛ ۰ خطای کنسول/صفحه/درخواست؛ هدف‌های لمسی ۳۵/۳۱/۳۱ بررسی با ۰ نقض |
| `elementor-structural-diff` (فیکسچر شبیه‌سازی‌شده) | ۲۲ ← ۲۹ عنصر؛ `+7` افزوده، `−0` حذف‌شده، ۰ تغییر نوع، ۲ تغییر تنظیمات، ۲۰ بدون تغییر؛ verdict `SAFE` |
| `gate` | `PASS` — `89/100` (`Professional`)؛ A/B/C/D/F=`pass`، E=`na` (پیش‌نمونه)؛ نقشهٔ اصلاح ۹۷ کد |
| رکورد بازبینی | `qa/reports/review.json` با `kind: "prototype"`؛ بازبین: عامل هوش مصنوعی در نقش QA — نه تأیید انسانی مستقل |
| استارتر | `C:\Users\MDNsys\Downloads\WebDoc-starter`؛ `init-project.mjs --offline` (commit `eb26268`) + `chore: materialize client-intake templates in starter` (commit `7f077cc`)؛ `check-secrets` → ۰ یافته (۱۵۰ فایل، حالت `private-project`)؛ `onboard --offline --no-write` → `mode: private-project`، `readiness: BLOCKED` (طبیعی: هنوز بریف مشتری نیست) |

> امتیازدهی از روی شواهد و بازبینی واقعی است، نه تعداد ابزارهای پاس‌شده؛ جزئیات در `qa/reports/review.json` (`notes`) و `docs/DESIGN_QA.md`.

## ۳) آنچه تأیید نشده / مسدود است (برای نشست بعد)

| مورد | وضعیت | ورودی لازم از کاربر |
| --- | --- | --- |
| همگام‌سازی GitHub و CI | `DONE` | مخزن عمومی `vcabolfazl/WebDoc` منتشر شد؛ remote=`origin`؛ CI فعال و پس از رفع شکست هویت git باید سبز باشد (وضعیت آخرین اجرا در `docs/TEAM_SYNC.md`)؛ برای مخزن **خصوصی** پروژهٔ مشتری همچنان `gh` احراز هویت‌شده یا `GITHUB_TOKEN` لازم است |
| Skillهای طراحی بیرونی (از جمله منبع اختیاری `emilkowalski/skills`) | `BLOCKED` / `NOT VERIFIED` | منبع رسمی نصب/مجوز و دسترسی؛ سپس تأیید در فهرست مهارت‌های نشست؛ `docs/SKILLS.md` |
| المنتور/وردپرس زنده و گیت E | `NOT VERIFIED` / `BLOCKED` | URL استیجینگ/زنده + دسترسی مدیر + بکاپ؛ PHP/WP-CLI/Composer نصب نیست و XAMPP اجرا نیست |
| گیت F با دادهٔ میدانی CWV | `NOT VERIFIED` / `BLOCKED` | URL عمومی/استیجینگ + منبع دادهٔ میدانی معتبر برای موبایل و دسکتاپ (PageSpeed Insights/CrUX/Search Console/RUM) |
| بریف/محتوا/هویت بصری و تصمیم‌های پروژهٔ اول مشتری | `OPEN`/`BLOCKED` | پاسخ‌های کشف: زبان/جهت، صفحات، محتوا، برند، پشتهٔ فنی، مالک محتوا، زمان‌بندی |
| آزمون صفحه‌خوان واقعی و مرورگرهای غیر Chromium | `OPEN` (`NOT VERIFIED`) | انجام دستی NVDA/VoiceOver و Firefox/Safari/Edge/دستگاه واقعی پیش از تحویل تولیدی (T-20، T-21) |
| مجوز نرم‌افزار چارچوب | `OPEN` | تصمیم صریح مالک؛ تا آن زمان `UNLICENSED` و بدون `LICENSE` |

**هیچ‌کدام از این موارد را «انجام‌شده» یا «تأییدشده» فرض نکنید.**

## ۴) بازگشایی در نشست بعد (گام‌به‌گام)

1. اسناد L1 را بخوانید: `AGENTS.md` → `docs/CONTEXT_INDEX.md` → در چارچوب `docs/START.md` و `docs/PROJECT_STATUS.md` (در پروژهٔ خصوصی `docs/project/PROJECT_STATUS.md` و `docs/project/HANDOFF.md`).
2. وضعیت را ببینید: `git status`، `git log --oneline -10`، `git remote -v` (remote=`origin` → `https://github.com/vcabolfazl/WebDoc.git`).
3. آنبوردینگ آفلاین و زمینهٔ کار را اجرا کنید:
   ```bash
   node scripts/onboard.mjs --offline --json
   node scripts/context.mjs --task intake
   ```
4. اگر `qa/node_modules` موجود نیست: `cd qa && npm install && cd ..` (بدون دانلود مرورگر).
5. فقط در صورت تغییر کد/بازبینی، QA مرجع را از نو اجرا کنید و `gate.mjs` را ببینید:
   ```bash
   node qa/scripts/design-audit.mjs
   node qa/scripts/design-system-audit.mjs
   node qa/scripts/axe-audit.mjs
   node qa/scripts/screenshot.mjs
   node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
   node qa/scripts/elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed
   node qa/scripts/gate.mjs
   ```
6. کار بعدی را از `docs/TASKS.md` بردارید:
   - اگر کاربر ورودی GitHub/بریف/مجوز/دسترسی سایت داد، `BLOCKED`ها را به‌ترتیب رفع و نتیجه را با `scripts/update-docs.mjs` ثبت کنید.
   - اگر بریف پروژهٔ اول آمد: با `node scripts/init-project.mjs --target ../<project-slug> --slug <project-slug> --title "…" --offline` (یا کپی از فولدر استارتر) یک پروژهٔ خصوصی بسازید و `docs/ONBOARDING.md` + `docs/WORKFLOW.md` را دنبال کنید.
7. هر تغییر کد: QA مرتبط، اسکرین‌شات جدید، به‌روزرسانی `review.json` (فقط بر اساس مشاهدهٔ واقعی)، `gate.mjs`، به‌روزرسانی اسناد و کامیت محلی با Conventional Commits.

## ۵) هشدارها و نکات ظریف

- **گزارش‌ها را دستی ویرایش نکنید**؛ فقط با اجرای مجدد ابزار به‌روز می‌شوند. تنها فایل دستی مجاز `qa/reports/review.json` است.
- **`qa/node_modules/` را کامیت نکنید** (در `.gitignore` است)؛ `qa/package.json` و `qa/package-lock.json` را نگه دارید.
- **`review.json` تأیید انسانی/کارفرما نیست:** بازبین یک عامل هوش مصنوعی در نقش QA بوده و آزمون صفحه‌خوان واقعی انجام نشده است.
- **`PASS` پیش‌نمونه به معنی تأیید المنتور زنده، CWV میدانی یا هر پروژهٔ واقعی نیست**؛ `kind` و `fieldCwv` در `review.json`/`gate-report.json` را همیشه بررسی کنید.
- **ارقام LCP آزمایشگاهی بین اجراها نوسان دارد** (حدود چند صد میلی‌ثانیه)؛ آستانه ۲۵۰۰ms است و این عدد جای CWV میدانی را نمی‌گیرد.
- **`cssTokens` در `design-audit` اکنون ۷۳ و هم‌خوان با `design-system-audit` است**؛ مرجع نهایی همیشه `design-system-audit.json` با defined=used=۷۳ است.
- **تنظیمات فونت آگاهانه است:** `font-display: optional` + preload برای حذف CLS (با `swap`، CLS آزمایشگاهی ۰٫۱۱۳۵/۰٫۱۵۴۴ شده بود)؛ در سایت واقعی با دادهٔ میدانی بازبینی شود.
- **فیکسچرهای المنتور شبیه‌سازی‌شده‌اند**؛ شاهد واقعی Export وردپرس نیستند.
- **اسکرین‌شات‌ها بلند هستند** (۷۳۴۰ تا ۱۲۵۶۱ پیکسل)؛ برای بازبینی دقیق از تصاویر/برش‌های ناحیه‌ای استفاده کنید.
- **فولدر استارتر کپی مستقل است**؛ آن را داخل مخزن عمومی یا با دادهٔ واقعی مشتری در `public-master` قرار ندهید. برای هر پروژهٔ جدید یک کپی جدا و یک مخزن GitHub **PRIVATE** بسازید.
- **مستندات را هم‌زمان با کد به‌روز کنید**؛ `scripts/update-docs.mjs` برای ثبت ساخت‌یافتهٔ رویدادها در `docs/project/*` (پروژهٔ خصوصی) یا `docs/*` (چارچوب) است.

## ۶) فایل‌های کلیدی برای نشست بعد

- قواعد و شروع: `AGENTS.md`، `docs/CONTEXT_INDEX.md`، `docs/START.md`، `docs/ONBOARDING.md`
- وضعیت و کارها: `docs/PROJECT_STATUS.md`، `docs/TASKS.md`، `docs/ROADMAP.md`، `docs/TEAM_SYNC.md`
- مرز داده و همگام‌سازی: `docs/CLIENT_INPUT.md`، `docs/GITHUB_SYNC.md`، `SECURITY.md`
- طراحی و QA مرجع: `docs/DESIGN_SYSTEM.md`، `docs/DESIGN_QA.md`، `prototype/css/tokens.css`، `qa/reports/`
- المنتور (فقط در صورت انتخاب پشته): `docs/ELEMENTOR_ARCHITECTURE.md`
- مهارت‌ها: `docs/SKILLS.md`، `skills/README.md`
- ابزارها: `scripts/README.md`
