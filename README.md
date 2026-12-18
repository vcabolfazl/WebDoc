# چارچوب عمومی دستیار طراحی سایت (Website Design Agent Framework)

> این مخزن **خودِ چارچوب عمومی و قابل‌استفادهٔ مجدد دستیار طراحی سایت** است، نه وب‌سایت یک مشتری مشخص. هدف آن این است که هر پروژهٔ جدید — با هر زبان، جهت نوشتار، پشتهٔ فنی و صنعتی — بدون تغییر در هستهٔ چارچوب شروع شود. `prototype/` فقط یک آزمایشگاه مرجع فارسی/RTL و فیکسچر QA است و پیش‌فرض همهٔ پروژه‌ها نیست.

| موضوع | مقدار |
| --- | --- |
| نسخهٔ چارچوب | `0.2.0` |
| حالت این مخزن (`.framework-mode`) | `public-master` — بدون هیچ دادهٔ واقعی مشتری |
| تاریخ وضعیت | ۲۰۲۶-۱۲-۱۸ (2026-12-18) |
| زبان مستندات | فارسی؛ نام فایل‌ها، شناسه‌ها و دستورها انگلیسی |
| پیش‌فرض زبان/جهت/پشته | **ندارد**؛ همه از `client-input/project-profile.json` همان پروژه می‌آید |
| برگهٔ مرجع فعلی | `prototype/index.html` — آزمایشگاه سیستم طراحی (فقط فیکسچر مرجع/QA) |
| وضعیت گیت پیش‌نمونهٔ مرجع | `PASS` — امتیاز `89/100` (`Professional`) فقط برای `kind: "prototype"`؛ گیت E=`na` و دادهٔ میدانی CWV ثبت نشده |
| وضعیت GitHub | `BLOCKED` — remote، توکن/SSH و `gh` در دسترس نیست؛ فقط کامیت محلی |
| مجوز نرم‌افزار | تصمیم‌گیری‌نشده (`UNLICENSED` در `package.json`؛ فایل `LICENSE` ندارد) |

## چارچوب چه می‌کند؟

1. **آنبوردینگ تطبیقی (`onboard.mjs`):** قالب‌های خالی را بدون بازنویسی در `client-input/` می‌سازد، ورودی‌های مشتری را ایندکس می‌کند، محیط/ابزارها/Skillها و وضعیت git/GitHub را می‌سنجد، ریسک/وابستگی/فرض‌ها را گزارش می‌کند و فقط پرسش‌های حیاتی/الزامیِ بی‌پاسخِ مرتبط را برای پرسیدن گروه‌بندی می‌کند. خروجی آمادگی: `READY` / `READY WITH ASSUMPTIONS` / `BLOCKED`.
2. **پرسش‌نامهٔ تطبیقی (`questionnaire.mjs`):** بانک ۸۴ پرسشی با ۲۷ پرسش شرطی؛ پرسش‌ها بر اساس پاسخ‌های همان پروژه فعال می‌شوند (مثلاً پرسش‌های المنتور فقط وقتی CMS وردپرس و صفحه‌ساز المنتور انتخاب شده باشد).
3. **مرز عمومی/خصوصی:** `client-input/` تنها خانهٔ فایل‌های خاص پروژه است. `public-master` هیچ دادهٔ واقعی مشتری ندارد؛ هر پروژهٔ واقعی با `init-project.mjs` یک مخزن مستقل **PRIVATE** از چارچوب می‌گیرد.
4. **بارگذاری تدریجی زمینه (`context.mjs`):** در هر نشست فقط L1 + فایل‌های L2 همان وظیفه خوانده می‌شوند؛ L3 در صورت نیاز. این کار مصرف توکن را کم می‌کند بدون تضعیف قواعد سخت، QA یا امنیت.
5. **همگام‌سازی امن GitHub (`sync.mjs`):** fetch/fast-forward فقط در حالت پاک و غیرواگرا؛ push هرگز `--force` ندارد و فقط پس از تأیید PRIVATE بودن مخزن GitHub انجام می‌شود. نبود شرط = `BLOCKED`/`NOT VERIFIED`.
6. **جعبه‌ابزار اختیاری QA شواهد‌محور (`qa/`):** برای پیش‌نمونه/پروژه‌هایی که از این ابزارها استفاده می‌کنند: design audit، توکن‌ها، axe، اسکرین‌شات، runtime + سناریو، diff ساختاری المنتور (فقط پروژه‌های المنتور) و گیت نهایی `gate.mjs`.
7. **قواعد مشروط به پشته:** `docs/ELEMENTOR_ARCHITECTURE.md` فقط وقتی اعمال می‌شود که `stack.pageBuilder === "elementor"` باشد. برای هر پشتهٔ دیگر، رویهٔ پیاده‌سازی/QA در مستندات همان پروژه تعیین می‌شود.

## شروع سریع

پیش‌نیاز: Node.js ≥ 18 و `git`. اسکریپت‌های چارچوب فقط از ماژول‌های داخلی Node استفاده می‌کنند.

```bash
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

پروژهٔ ساخته‌شده: `.framework-mode = private-project`، `docs/project/*` از قالب‌ها، `.gitignore`های حالت خصوصی برای `client-input/` و `workspace/`، `package.json` با نام/نسخهٔ `0.1.0`، شاخهٔ `main` و commit اولیهٔ محلی. مرحلهٔ `--github` تا نصب/احراز هویت `gh` یا توکن معتبر `BLOCKED` است. راهنمای کامل: [docs/ONBOARDING.md](docs/ONBOARDING.md) و [docs/GITHUB_SYNC.md](docs/GITHUB_SYNC.md).

> برای شروع سریع بدون اجرای دستی مراحل، می‌توانید از فولدر استارتر آمادهٔ `private-project` در `C:\Users\MDNsys\Downloads\WebDoc-starter` یک کپی با نام جدید بگیرید (این فولدر بیرون از این مخزن عمومی است)؛ برای هر پروژهٔ بعدی یک کپی جدا با نام جدید بگیرید و سپس `node scripts/onboard.mjs --offline --json` را در آن اجرا کنید. اگر فولدر استارتر را ندارید، همان کپی را با `node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --offline` بسازید.

## اجرای QA پیش‌نمونهٔ مرجع (فقط برای `prototype/`)

```bash
node qa/scripts/design-audit.mjs
node qa/scripts/design-system-audit.mjs
node qa/scripts/axe-audit.mjs
node qa/scripts/screenshot.mjs
node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
node qa/scripts/elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed
node qa/scripts/gate.mjs
```

- پیش‌نمایش صفحه: `prototype/index.html` را در مرورگر باز کنید یا `python -m http.server 8000 --directory prototype`.
- وابستگی‌های QA فقط داخل `qa/` و فقط دو بستهٔ `axe-core@4.14.1` و `playwright-core@1.66.1` هستند (`cd qa && npm install`)؛ مرورگر دانلود نمی‌شود و از Chrome/Chromium نصب‌شده استفاده می‌شود (`CHROME_PATH` اختیاری).
- گزارش‌ها در `qa/reports/` تولید می‌شوند؛ تنها فایل دستی مجاز `qa/reports/review.json` است.

## نتایج تأییدشدهٔ این اسنپ‌شات (2026-12-18)

| ابزار | نتیجهٔ ثبت‌شده | گزارش |
| --- | --- | --- |
| `design-audit.mjs` | ۴۴ از ۴۴ بررسی پاس، ۰ خطا، ۰ هشدار؛ HTML 42.7KB، CSS 42.7KB، JS 7.6KB، فونت 108.5KB، تصویر 0KB؛ ۱۸ لینک، ۱۰ دکمه، ۵ کنترل فرم، ۱۱ SVG درون‌خطی | `qa/reports/design-audit.json` |
| `design-system-audit.mjs` | ۳ فایل CSS، ۱ JS، ۱ HTML؛ **۷۳ توکن تعریف‌شده = ۷۳ توکن استفاده‌شده**، ۰ خطا، ۰ هشدار | `qa/reports/design-system-audit.json` |
| `axe-audit.mjs` (axe-core 4.14.1؛ WCAG 2.0/2.1/2.2 A/AA + best-practice) | ۰ نقض در هر سه عرض (critical/serious/moderate/minor = ۰)؛ ۵۰ قاعدهٔ پاس در هر عرض؛ ۱ قاعدهٔ `incomplete` (`color-contrast`) برای ۱۳ گره دسکتاپ و ۱۲ گره تبلت/موبایل، پوشش‌داده‌شده با محاسبهٔ دستی ۳۸ جفت رنگ | `qa/reports/axe-report.json` |
| `screenshot.mjs` (`reducedMotion: reduce`) | دسکتاپ ۱۴۴۰×۹۰۰: ارتفاع `7340px`، حجم `768.2KB`؛ تبلت ۷۶۸×۱۰۲۴: `9359px`، `516.5KB`؛ موبایل ۳۹۰×۸۴۴: `12561px`، `479.3KB`؛ سرریز افقی `0px` در هر سه | `qa/reports/screenshot-report.json` + `qa/reports/screenshots/` |
| `runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs` | `67/67` بررسی پاس (دسکتاپ `21/21`، تبلت `23/23`، موبایل `23/23`)؛ LCP آزمایشگاهی حداکثر `664ms`، CLS `0`؛ DOM ۵۳۲ گره؛ انتقال `160.4KB`؛ فونت `loaded` (۱ face)؛ ۰ خطای کنسول/صفحه/درخواست؛ ۰ سرریز؛ هدف‌های لمسی بررسی‌شده: ۳۵ دسکتاپ / ۳۱ تبلت / ۳۱ موبایل با ۰ نقض | `qa/reports/runtime-audit.json` |
| `elementor-structural-diff.mjs` روی فیکسچر شبیه‌سازی‌شده | ۲۲ عنصر (۹ container + ۱۳ widget) ← ۲۹ عنصر (۱۱ container + ۱۸ widget)؛ `+7` افزوده، `−0` حذف‌شده، ۰ جابه‌جا، ۰ تغییر نوع، ۲ تغییر تنظیمات، ۲۰ بدون تغییر؛ verdict `SAFE` | `qa/reports/elementor-structural-diff.json` |
| `gate.mjs` | `PASS` — امتیاز `89/100` (`Professional`)؛ گیت‌های A,B,C,D,F=`pass`، E=`na` (پیش‌نمونه)؛ نقشهٔ اصلاح ۹۷ کد (۴۰ `DA-*`، ۱۲ `DS-*`، ۱۲ `RT-*`، ۳۳ `AXE-*`) | `qa/reports/gate-report.json` |

> **دامنهٔ این نتایج:** فقط پیش‌نمونهٔ مرجع `prototype/index.html` و فقط در Chrome 158 روی Windows. «آزمایشگاهی» یعنی اندازه‌گیری در Chrome محلی بدون throttling شبکه و **جای دادهٔ میدانی Core Web Vitals را نمی‌گیرد**. `qa/reports/review.json` توسط عامل هوش مصنوعی در نقش بازبین QA ثبت شده و **تأیید انسانی/کارفرما یا تأیید المنتور زنده نیست**.

## آنچه تأیید نشده / مسدود است

- **همگام‌سازی GitHub و CI:** remote تنظیم نشده، `gh` نصب نیست و توکن/SSH در اختیار نیست؛ فقط مخزن محلی `main`. هر ادعای «push/همگام شد» ممنوع است.
- **المنتور و وردپرس زنده:** هیچ سایت واقعی و دسترسی مدیری نبوده؛ کشف نسخه/ویجت‌ها، ساخت بخش‌به‌بخش بومی، Loop Grid با دادهٔ واقعی، گیت E (ویرایش‌پذیری) و گیت F برای صفحهٔ المنتور `NOT VERIFIED` هستند. `qa/fixtures/elementor/*.json` شبیه‌سازی‌شده‌اند و Export واقعی وردپرس نیستند.
- **دادهٔ میدانی Core Web Vitals:** ثبت نشده (`fieldCwv: null`)؛ فقط LCP/CLS آزمایشگاهی موجود است.
- **مهارت‌های طراحی بیرونی:** هیچ Skill طراحی بیرونی (از جمله مخزن اختیاری `https://github.com/emilkowalski/skills`) در این محیط نصب/تأیید نشده است ([docs/SKILLS.md](docs/SKILLS.md)).
- **آزمون صفحه‌خوان واقعی (NVDA/VoiceOver)، Firefox/Safari/Edge و دستگاه واقعی موبایل:** انجام نشده (`T-20`، `T-21`).
- **بریف و دادهٔ اولین پروژهٔ واقعی مشتری:** هنوز ارائه نشده است.
- **مجوز نرم‌افزار چارچوب:** تصمیم‌گیری نشده (`UNLICENSED`، بدون `LICENSE`).

## ساختار مخزن

```
AGENTS.md                  قواعد سخت عامل‌ها و چرخهٔ کاری
README.md                  همین فایل
CONTRIBUTING.md            قواعد تغییر، آزمون و کامیت
SECURITY.md                امنیت، حریم داده و مرز عمومی/خصوصی
.framework-mode            public-master | private-project
docs/                      مستندات چارچوب (L1/L2/L3؛ نقشه در docs/CONTEXT_INDEX.md)
  START.md                 شروع سریع و چک‌لیست نشست
  CONTEXT_INDEX.md         نقشهٔ بارگذاری تدریجی و وظیفه‌ها
  ONBOARDING.md            آنبوردینگ تطبیقی، آمادگی و پرسش‌نامه
  CLIENT_INPUT.md          سیاست ورودی مشتری و مرز عمومی/خصوصی
  GITHUB_SYNC.md           همگام‌سازی امن GitHub و ساخت مخزن خصوصی
  WORKFLOW.md              جریان کار از کشف تا تحویل
  PROJECT_STATUS.md        وضعیت واقعی، شواهد و مسدودها
  TASKS.md                 برد کارها
  DECISIONS.md             تصمیم‌های معماری (ADR)
  CHANGELOG.md             تاریخچهٔ تغییرات
  ROADMAP.md               فازها و معیار خروج
  TEAM_RULES.md            قواعد تیم، نقش‌ها و مرز تصمیم
  TEAM_SYNC.md             واژگان وضعیت و لاگ نشست‌ها
  HANDOFF.md               تحویل و بازگشایی نشست بعد
  SKILLS.md                وضعیت Skillها و جایگزین‌ها
  DESIGN_QA.md             ابزارهای QA شواهد‌محور (اختیاری/پیش‌نمونه)
  DESIGN_SYSTEM.md         سیستم طراحی پیش‌نمونهٔ مرجع (فارسی/RTL)
  ELEMENTOR_ARCHITECTURE.md معماری المنتور (فقط پروژه‌های المنتور)
scripts/                   ابزارهای CLI + lib/ + tests/ (README در scripts/README.md)
templates/                 قالب‌های intake، project-documents، modes، qa-reports
examples/sample-project/   نمونهٔ کاملاً ساختگی برای تمرین
skills/                    محل Skillهای محلی تأییدشده (فعلاً خالی)
prototype/                 آزمایشگاه مرجع و فیکسچر QA (فارسی/RTL؛ نه پیش‌فرض پروژه‌ها)
qa/                        ابزارهای QA اختیاری + سناریو + فیکسچر + گزارش‌ها
client-input/              تنها خانهٔ ورودی مشتری (در public-master فقط اسکلت مجاز)
workspace/                 خروجی‌های تولیدشده (در public-master فقط اسکلت مجاز)
.github/workflows/ci.yml   CI نمونه برای بررسی چارچوب و QA مرجع
```

## قدم بعدی

1. برای همگام‌سازی GitHub: نصب/احراز هویت `gh` یا ارائهٔ remote + توکن/SSH، سپس تأیید PRIVATE بودن مخزن پروژه پیش از push.
2. برای پروژهٔ واقعی: یک کپی مستقل با `scripts/init-project.mjs` (یا از فولدر استارتر) بسازید، بریف و دارایی‌های مجاز را در `client-input/` بگذارید و `onboard.mjs` را اجرا کنید.
3. تصمیم‌های باقی‌ماندهٔ کاربر: مجوز نرم‌افزار چارچوب، وضعیت Skillهای بیرونی، و داده‌های پروژهٔ اول.

جزئیات: [docs/START.md](docs/START.md)، [docs/ONBOARDING.md](docs/ONBOARDING.md)، [docs/HANDOFF.md](docs/HANDOFF.md).
