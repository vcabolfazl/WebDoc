# PROJECT_STATUS — وضعیت واقعی و شواهد (چارچوب عمومی v0.2.1)

> آخرین به‌روزرسانی: ۲۰۲۶-۱۲-۱۸ | نسخهٔ چارچوب: `0.2.1` | حالت مخزن: `public-master` | دامنه: خودِ **چارچوب عمومی دستیار طراحی سایت**، نه وب‌سایت یک مشتری. هر عدد این سند باید با فایل‌های `qa/reports/` و خروجی ابزارها هم‌خوان باشد؛ در تعارض، گزارش ابزار ملاک است. در پروژهٔ خصوصی، سند `docs/project/PROJECT_STATUS.md` همان پروژه ملاک است.

## ۱) وضعیت کلی

| موضوع | وضعیت | شاهد/توضیح |
| --- | --- | --- |
| چارچوب عمومی، ابزارهای آنبوردینگ/پرسش‌نامه/کشف/همگام‌سازی/ساخت پروژه | `DONE` | `scripts/*.mjs`، `scripts/lib/*.mjs`، `node --test scripts/tests/framework.test.mjs` (۱۳/۱۳ پاس) |
| اسکن راز و مرز عمومی/خصوصی روی ریشه | `DONE` | `node scripts/check-secrets.mjs` → ۰ یافته (اجرای همین تحویل؛ خروجی در گزارش تحویل/CI) |
| برگهٔ پیش‌نمونهٔ مرجع `prototype/index.html` (`kind: "prototype"`) | `PASS` (فقط دامنهٔ پیش‌نمونه) | `qa/reports/gate-report.json` — تصمیم `PASS`، امتیاز `89/100` (`Professional`) |
| گیت‌های A/B/C/D/F پیش‌نمونه | `pass` | `gate-report.json` → `gates` |
| گیت E پیش‌نمونه | `na` | دامنهٔ `prototype`؛ صفحهٔ المنتوری وجود ندارد |
| گیت E برای صفحهٔ المنتور واقعی | `NOT VERIFIED` | بدون سایت/دسترسی؛ شاهد ویرایش‌پذیری ثبت نشده |
| گیت F با دادهٔ میدانی CWV | `NOT VERIFIED` | `fieldCwv: null`؛ دادهٔ میدانی برای URL واقعی وجود ندارد |
| GitHub (remote/fetch/push/CI) | `DONE` | مخزن PUBLIC روی `https://github.com/vcabolfazl/WebDoc` (شاخهٔ `main`)؛ remote=`origin`؛ push با `git push -u origin main` انجام و با `git ls-remote` تأیید شد؛ CI روی GitHub Actions فعال است و روی `2c15542` سبز شد (اجرای `50344267173`، هر دو job موفق) |
| مهارت‌های طراحی بیرونی | `BLOCKED` | در فهرست مهارت‌های تأییدشدهٔ محیط نیستند؛ `docs/SKILLS.md` |
| پروژهٔ واقعی مشتری اول و بریف آن | `OPEN` | ورودی دریافت نشده؛ `docs/TASKS.md` |
| مجوز نرم‌افزار چارچوب | `OPEN` | `package.json` → `"license": "UNLICENSED"`؛ فایل `LICENSE` وجود ندارد؛ تصمیم با مالک |
| فولدر استارتر قابل‌کپی برای شروع پروژهٔ جدید | `DONE` | `C:\Users\MDNsys\Downloads\WebDoc-starter` (بیرون از مخزن عمومی)؛ `.framework-mode=private-project`؛ commitهای `eb26268` و `7f077cc`؛ `check-secrets` → ۰ یافته؛ `onboard` → `mode: private-project` |

## ۲) شواهد تأییدشده (گزارش‌های ذخیره‌شده در ۲۰۲۶-۱۲-۱۸)

همهٔ گزارش‌های زیر خروجی ابزارها از ریشهٔ مخزن روی `prototype/index.html` هستند و در `qa/reports/` قرار دارند:

| ابزار | نتیجهٔ ثبت‌شده در گزارش | گزارش |
| --- | --- | --- |
| `design-audit.mjs` | `44/44` بررسی پاس، ۰ خطا، ۰ هشدار؛ حجم‌ها: HTML ۴۳٬۷۵۸ بایت (۴۲٫۷KB)، CSS ۴۳٬۷۶۴ بایت (۴۲٫۷KB)، JS ۷٬۸۰۸ بایت (۷٫۶KB)، فونت ۱۱۱٬۱۵۲ بایت (۱۰۸٫۵KB)، تصویر ۰KB؛ شمارش: ۱۸ لینک، ۱۰ دکمه، ۵ کنترل فرم، ۰ `<img>`، ۱۱ SVG درون‌خطی، ۷۳ `cssTokens` | `qa/reports/design-audit.json` |
| `design-system-audit.mjs` | ۳ فایل CSS، ۱ JS، ۱ HTML؛ **۷۳ توکن تعریف‌شده = ۷۳ توکن استفاده‌شده**؛ ۰ خطا، ۰ هشدار، ۰ یافته | `qa/reports/design-system-audit.json` |
| `axe-audit.mjs` (axe-core 4.14.1؛ WCAG 2.0/2.1/2.2 A/AA + best-practice) | در هر سه عرض ۰ نقض (`ruleViolations: 0`؛ ۰ critical/serious/moderate/minor) و ۵۰ قاعدهٔ پاس در هر عرض؛ ۱ قاعدهٔ `incomplete` به‌نام `color-contrast`: دسکتاپ ۱۳ گره، تبلت ۱۲ گره، موبایل ۱۲ گره (پس‌زمینهٔ تزئینی/گرادیانی ناحیهٔ قهرمان) که با محاسبهٔ دستی ۳۸ جفت رنگ در `docs/DESIGN_QA.md` پوشش داده شده است | `qa/reports/axe-report.json` |
| `screenshot.mjs` (`reducedMotion: reduce`) | دسکتاپ ۱۴۴۰×۹۰۰: ارتفاع `7340px`، حجم `768.2KB` (۷۸۶٬۶۱۰ بایت)؛ تبلت ۷۶۸×۱۰۲۴: `9359px`، `516.5KB` (۵۲۸٬۸۶۵ بایت)؛ موبایل ۳۹۰×۸۴۴: `12561px`، `479.3KB` (۴۹۰٬۸۱۵ بایت)؛ `horizontalOverflow: false` و `overflowPx: 0` در هر سه | `qa/reports/screenshot-report.json` + `qa/reports/screenshots/` |
| `runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs` | `67/67` بررسی پاس (دسکتاپ `21/21`، تبلت `23/23`، موبایل `23/23`)؛ LCP آزمایشگاهی: دسکتاپ `664ms`، تبلت `332ms`، موبایل `260ms` (حداکثر `664ms`)؛ CLS `0` در هر سه؛ DOM ۵۳۲ گره؛ انتقال `160.4KB`؛ فونت `loaded` با ۱ face؛ ۰ خطای کنسول/صفحه/درخواست؛ ۰ سرریز؛ هدف‌های لمسی: دسکتاپ ۳۵ بررسی/۰ نقض، تبلت ۳۱/۰، موبایل ۳۱/۰ | `qa/reports/runtime-audit.json` |
| `elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed` | فیکسچر شبیه‌سازی‌شده: ۲۲ عنصر (۹ container + ۱۳ widget) ← ۲۹ عنصر (۱۱ container + ۱۸ widget)؛ `+7` افزوده، `−0` حذف‌شده، ۰ جابه‌جا، ۰ تغییر نوع، ۲ تغییر مقدار تنظیمات (`b100001` و `b100003`)، ۲۰ بدون تغییر؛ verdict `SAFE`؛ خروج ۰ | `qa/reports/elementor-structural-diff.json` |
| `gate.mjs` | `PASS` — امتیاز `89/100` (`Professional`)؛ گیت‌ها: A=`pass`، B=`pass`، C=`pass`، D=`pass`، E=`na`، F=`pass`؛ نقشهٔ اصلاح ۹۷ کد (۴۰ `DA-*`، ۱۲ `DS-*`، ۱۲ `RT-*`، ۳۳ `AXE-*`)؛ `fieldCwv.status: not_verified` (مانع پیش‌نمونه نیست) | `qa/reports/gate-report.json` |

**رکورد بازبینی:** `qa/reports/review.json` توسط «عامل هوش مصنوعی — نقش بازبین QA (بازبینی این نشست، نه تأیید انسانی مستقل)» با `kind: "prototype"` ثبت شده است؛ امتیاز کل ۸۹ (کارگردانی هنری ۱۷/۲۰، طراحی بصری ۱۸/۲۰، رابط/تایپوگرافی ۱۴/۱۵، تجربه/کاربردپذیری ۱۴/۱۵، حرکت ۸/۱۰، واکنش‌گرایی ۹/۱۰، فنی ۹/۱۰). این رکورد **تأیید انسانی/کارفرما نیست** و محدودیت‌های آن در `notes` آمده است.

## ۳) وضعیت محیط اجرا

- Node.js v20.10.0، npm 10.2.3، Python 3.13، git و Chrome `158.0.8127.108` روی Windows در دسترس‌اند.
- `qa/node_modules` فقط دو وابستگی قفل‌شده دارد: `axe-core@4.14.1` و `playwright-core@1.66.1` (در `.gitignore`). مرورگر دانلود نشد.
- `php`، `composer`، `wp-cli`، `gh` و `docker` در PATH نصب نیستند؛ این ابزارها فقط برای وردپرس/المنتور یا GitHub لازم می‌شوند و مانع QA پیش‌نمونه نیستند.
- Skillهای تأییدشدهٔ محیط طبق فهرست نشست: `browser`، `opencode`، `report` (هیچ‌کدام Skill طراحی نیستند و در این کار استفاده/ادعا نشده‌اند). Skill طراحی بیرونی نصب نیست؛ `skills/` فقط `README.md` دارد.
- گیت: مخزن روی شاخهٔ `main` با remote=`origin` → `https://github.com/vcabolfazl/WebDoc.git` (PUBLIC، منتشرشده)؛ کامیت‌ها با Conventional Commits. اسناد `client-input/` و `workspace/` تولیدشده در `public-master` توسط `.gitignore` پوشش داده می‌شوند و کامیت نمی‌شوند.

## ۴) تأییدنشده‌ها و محدودیت‌ها (صادقانه)

| مورد | وضعیت | علت / چه چیزی لازم است |
| --- | --- | --- |
| المنتور/وردپرس زنده (کشف، ساخت بومی، Loop Grid، فرم واقعی) | `NOT VERIFIED` / `BLOCKED` | هیچ سایت واقعی و دسترسی مدیری در اختیار نبود؛ نیاز به URL استیجینگ + دسترسی + بکاپ |
| گیت E (ویرایش‌پذیری صفحهٔ المنتور) | `NOT VERIFIED` | شاهد عینی تغییر در پنل المنتور و مشاهده در فرانت‌اند ثبت نشده |
| گیت F برای صفحهٔ المنتور و CWV میدانی | `NOT VERIFIED` / `BLOCKED` | `fieldCwv: null`؛ دادهٔ میدانی معتبر برای موبایل/دسکتاپ لازم است؛ دادهٔ آزمایشگاهی جای آن را نمی‌گیرد |
| همگام‌سازی GitHub و CI | `DONE` | مخزن عمومی `vcabolfazl/WebDoc` منتشر شد؛ CI اجرا شد؛ اجرای اول به‌دلیل نبود هویت git در رانر شکست خورد و با `gitCommitArgs` رفع شد (جزئیات در `CHANGELOG` و `TEAM_SYNC`) |
| مهارت‌های طراحی بیرونی (از جمله منبع اختیاری `emilkowalski/skills`) | `BLOCKED` / `NOT VERIFIED` | منبع/نصب/تأیید در فهرست مهارت‌های محیط انجام نشده؛ `docs/SKILLS.md` |
| آزمون دستی صفحه‌خوان واقعی (NVDA/VoiceOver) | `NOT VERIFIED` | انجام نشده؛ T-20 |
| Firefox، Safari، Edge و دستگاه واقعی موبایل | `NOT VERIFIED` | فقط Chrome 158 روی Windows آزمایش شد؛ T-21 |
| دادهٔ میدانی/Lighthouse/PageSpeed واقعی | `NOT VERIFIED` | ابزار Lighthouse اجرا نشد؛ سنجه‌های کارایی `runtime-audit` آزمایشگاهی‌اند |
| پروژهٔ اول مشتری و تأیید کارفرما | `OPEN` | بریف، محتوا، هویت بصری و تصمیم‌های پروژه دریافت نشده |
| مجوز نرم‌افزار چارچوب | `OPEN` | تصمیم صریح مالک لازم است؛ فعلاً `UNLICENSED` و بدون `LICENSE` |

## ۵) نکات مهم دربارهٔ شواهد

- گزارش‌های `qa/reports/*.json` خروجی ابزارها هستند و فقط با اجرای مجدد ابزار به‌روز می‌شوند؛ تنها فایل دستی مجاز `qa/reports/review.json` است.
- `qa/reports/screenshots/*.png` شواهد بصری سه عرض هستند؛ ارتفاع بلند طبیعی یک برگهٔ آزمایشگاهی است.
- ارقام LCP/CLS آزمایشگاهی بین اجراها نوسان دارند (مثلاً LCP دسکتاپ در بازه‌های مختلف چند صد میلی‌ثانیه)؛ ارقام این سند از آخرین گزارش‌های ذخیره‌شده است.
- فیکسچرهای `qa/fixtures/elementor/*.json` شبیه‌سازی‌شده‌اند و Export واقعی وردپرس نیستند؛ فقط ابزار diff را آزموده‌اند.
- فولدر استارتر این محیط در `C:\Users\MDNsys\Downloads\WebDoc-starter` (کپی `private-project` بیرون از مخزن عمومی) با `scripts/init-project.mjs --offline` ساخته و با `onboard.mjs`/`check-secrets.mjs` بررسی شده است؛ جزئیات در `docs/HANDOFF.md` و `docs/TEAM_SYNC.md` آمده است.

## ۶) قدم بعدی

1. دریافت ورودی‌های مسدود باقی‌مانده از کاربر: مجوز نرم‌افزار، بریف پروژهٔ اول، و در صورت تمایل منبع Skill بیرونی.
2. شروع پروژهٔ واقعی در یک کپی مستقل/مخزن خصوصی؛ تکمیل آنبوردینگ تا `READY`/`READY WITH ASSUMPTIONS`.
3. پیش از تحویل تولیدی: انجام T-20 و T-21؛ و برای صفحهٔ المنتور، طی مراحل `docs/ELEMENTOR_ARCHITECTURE.md` و ثبت شواهد E/F.
4. برای پروژهٔ خصوصی روی GitHub: `gh` نصب/احراز هویت شود یا `GITHUB_TOKEN` در محیط باشد تا `sync.mjs --verify-private`/`--push` و `init-project.mjs --github` کار کنند.
