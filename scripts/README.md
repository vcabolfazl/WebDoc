# scripts/ — ابزارهای خط فرمان چارچوب

> این پوشه ابزارهای قابل‌حمل چارچوب را نگه می‌دارد. همهٔ اسکریپت‌ها **فقط با Node.js ≥ 18 و ماژول‌های داخلی** کار می‌کنند (`npm install` لازم ندارند) و برای همهٔ دستورها `--root DIR` اختیاری است تا روی هر چک‌اوت پروژه اجرا شوند.

## جدول ابزارها

| دستور | نقش | خروجی/خروج |
| --- | --- | --- |
| `node scripts/onboard.mjs [--offline] [--json]` | آنبوردینگ تطبیقی: ساخت قالب‌های خالی بدون بازنویسی، کشف ورودی مشتری، بررسی محیط/ابزارها/Skillها، بررسی git و همگام‌سازی امن، پرسش‌های فعالِ بی‌پاسخ، گزارش آمادگی | `workspace/readiness-report.{json,md}`؛ خروج ۰ = `READY`/`READY WITH ASSUMPTIONS`، ۲ = `BLOCKED`، ۱ = خطا |
| `node scripts/questionnaire.mjs` | نمایش/مدیریت پاسخ‌های پرسش‌نامهٔ تطبیقی (۸۴ پرسش، ۲۷ شرطی) | `client-input/project-profile.json`؛ گزینه‌ها را با `--set ID=VALUE` ثبت کنید |
| `node scripts/discover.mjs` | فهرست‌بندی بازگشتی و ایمن `client-input/` بدون تغییر فایل‌های اصلی | `workspace/asset-index.{json,md}` |
| `node scripts/context.mjs --task <task>` | بارگذاری تدریجی زمینه: فهرست L1/L2 برای کار جاری و ارجاع L3 | خروجی متنی/JSON؛ تسک‌ها: `intake`, `design`, `elementor`, `qa`, `review`, `sync`, `dev`, `handoff` |
| `node scripts/sync.mjs` | همگام‌سازی امن git: بررسی، fetch، fast-forward فقط در حالت پاک، بررسی visibility خصوصی، commit و push بدون force | خروج ۰/۱/۲ (۲ = مسدود/تأییدنشده) |
| `node scripts/check-secrets.mjs` | اسکن رازها، فایل‌های ممنوع و مرز `public-master`/`private-project` | خروج ۰ = پاک، ۱ = یافته، ۲ = خطای اسکن |
| `node scripts/init-project.mjs --target <dir>` | ساخت کپی مستقل از چارچوب برای یک پروژهٔ خصوصی جدید (`.framework-mode=private-project`، قواعد ignore خصوصی، `docs/project/*`، git اولیه، اختیاری GitHub خصوصی) | خروج ۰ = آماده؛ ۱ = خطا؛ ۲ = مرحلهٔ GitHub مسدود/تأییدنشده |
| `node scripts/update-docs.mjs` | ثبت رویدادهای مستندات: `change`، `task`، `decision`، `session` با هدف `docs/project/*` در پروژهٔ خصوصی یا `docs/*` در چارچوب | فایل‌های سند به‌روز می‌شوند (append-only) |

## نمونهٔ دستورها

```bash
# شروع کار روی یک چک‌اوت
node scripts/onboard.mjs --offline --json

# ثبت پاسخ یک پرسش حیاتی
node scripts/questionnaire.mjs --set A2=corporate --set A9="فقط فارسی و راست‌به‌چپ"

# فهرست‌سازی ورودی‌ها
node scripts/discover.mjs --json

# زمینهٔ لازم برای طراحی/QA/همگام‌سازی
node scripts/context.mjs --task design
node scripts/context.mjs --task qa
node scripts/context.mjs --task sync

# ساخت پروژهٔ خصوصی جدید از این چارچوب
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --title "نام پروژه" --offline

# همگام‌سازی امن
node scripts/sync.mjs --check --json
node scripts/sync.mjs --auto --json
node scripts/sync.mjs --verify-private --json
node scripts/sync.mjs --push --json
```

## جزئیات خروجی‌ها و آمادگی

- `readiness` یکی از سه مقدار `READY`، `READY WITH ASSUMPTIONS` یا `BLOCKED` است.
- حالت `BLOCKED` وقتی رخ می‌دهد که پرسش حیاتی/الزامی بی‌پاسخ بماند یا در `public-master` فایل واقعی مشتری دیده شود.
- در حالت `public-master`، وجود فایل مشتری در `client-input/` با `CLIENT_FILES_IN_PUBLIC_MASTER` گزارش می‌شود و آمادگی را `BLOCKED` می‌کند.
- اگر هیچ ابزار بیرونی/مهارت یا `LICENSE` وجود نداشته باشد، این موارد به‌صورت وابستگی/ریسک گزارش می‌شوند، نه خطای مخفی.
- `onboard.mjs` هیچ‌گاه فایل موجود را بازنویسی نمی‌کند (`copyFileIfMissing`) و چیزی نصب یا دانلود نمی‌کند.

## ساختار کتابخانه

- `lib/framework.mjs` — مسیر ریشه، `.framework-mode`، پارس آرگومان، خواندن/نوشتن JSON، پیمایش فایل، اجرای امن دستورها، `git`، یافتن ابزارها.
- `lib/discovery.mjs` — فهرست‌بندی `client-input/`، دسته‌بندی دارایی‌ها، استخراج خلاصهٔ متن، نوشتن asset index (فایل‌ها هرگز تغییر نمی‌کنند).
- `lib/questionnaire.mjs` — موتور پرسش‌نامهٔ تطبیقی: شرایط `when`/`whenAny`، فیلدهای مشتق پروفایل (`project`، `stack`، `features`)، انتخاب پرسش‌های فعال و ثبت پاسخ.
- `lib/readiness.mjs` — جمع‌آوری محیط/QA/Skillها، حسابرسی بخش‌های پرسش‌نامه، تحلیل ریسک/وابستگی/فرض، گزارش آمادگی و رندر Markdown.
- `lib/git-sync.mjs` — بررسی وضعیت git، همگام‌سازی امن، بررسی visibility خصوصی GitHub و push محافظت‌شده.
- `tests/framework.test.mjs` — آزمون‌های چارچوب (آنبوردینگ، مرز عمومی/خصوصی، اسکنر، sync، init-project، update-docs، context، اسکن ریشه).

## قواعد توسعه

- وابستگی npm اضافه نکنید؛ کتابخانه‌ها فقط ماژول‌های داخلی Node هستند. وابستگی‌های QA (`axe-core`، `playwright-core`) فقط در `qa/package.json` می‌مانند.
- هر تغییر را با `node --test scripts/tests/framework.test.mjs` و `node scripts/check-secrets.mjs` بررسی کنید.
- فایل موقت آزمون/بازرسی را در ریشه یا `scripts/tests/_*.txt` رها نکنید.
