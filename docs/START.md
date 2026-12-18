# START — شروع سریع و چک‌لیست هر نشست

> برای کسی که تازه وارد چارچوب می‌شود یا نشست کاری جدیدی را شروع می‌کند. هدف: در چند دقیقه بدانید در چه حالتی هستید، چه چیزی واقعاً تأیید شده، چه چیزی مسدود است و قدم بعدی چیست. این چارچوب نسبت به زبان، جهت، صنعت و پشتهٔ فنی بی‌طرف است؛ هیچ پیش‌فرضی از پروژهٔ قبلی به پروژهٔ بعدی منتقل نمی‌شود.

## ۱) در پنج دقیقه اول چه بخوانم؟ (بارگذاری تدریجی L1)

| ترتیب | فایل | چرا |
| --- | --- | --- |
| ۱ | [AGENTS.md](../AGENTS.md) | قواعد سخت، حلقهٔ کاری و تعریف «انجام‌شده» |
| ۲ | [CONTEXT_INDEX.md](CONTEXT_INDEX.md) | نقشهٔ بارگذاری L1/L2/L3 و وظیفه‌ها |
| ۳ | در پروژهٔ خصوصی: `docs/project/PROJECT_STATUS.md` و `docs/project/HANDOFF.md`؛ در چارچوب عمومی: [PROJECT_STATUS.md](PROJECT_STATUS.md) و [HANDOFF.md](HANDOFF.md) | وضعیت واقعی، شواهد، مسدودها |
| ۴ | بسته به وظیفه | `node scripts/context.mjs --task <task>` فهرست L2 همان کار را می‌دهد |

وظیفه‌ها: `intake` (کشف/آنبوردینگ)، `design`، `elementor` (فقط پروژهٔ المنتور)، `qa`، `review`، `sync`، `dev`، `handoff`.

## ۲) در شروع هر نشست (چک‌لیست)

1. `git status` و `git log --oneline -5` و `git remote -v` را ببینید (remote=`origin` → `https://github.com/vcabolfazl/WebDoc.git`؛ مخزن PUBLIC روی شاخهٔ `main`).
2. در پروژه/چارچوب، آنبوردینگ و آمادگی را اجرا کنید:
   ```bash
   node scripts/onboard.mjs --offline --json
   ```
   خروج ۰ = `READY`/`READY WITH ASSUMPTIONS`؛ خروج ۲ = `BLOCKED` (تا رفع علت، طراحی/پیاده‌سازی را شروع نکنید)؛ خروج ۱ = خطا.
3. زمینهٔ وظیفه را انتخاب کنید:
   ```bash
   node scripts/context.mjs --task intake
   ```
4. کار را از `TASKS.md` (در پروژهٔ خصوصی `docs/project/TASKS.md`) بردارید یا با `scripts/update-docs.mjs` کار جدید ثبت کنید.
5. تغییر را با رعایت قواعد سخت اعمال کنید و QA مرتبط را اجرا کنید.
6. مستندات را در همان نشست به‌روز کنید (وضعیت، کارها، تغییرات، تصمیم‌ها، تحویل) و کامیت محلی Conventional Commits بزنید.

## ۳) بررسی سلامت چارچوب (از ریشهٔ مخزن)

```bash
node scripts/check-secrets.mjs
node --test scripts/tests/framework.test.mjs
node scripts/onboard.mjs --offline --no-write --no-templates --json
node scripts/context.mjs --list --json
```

انتظار: اسکن ۰ یافته؛ ۱۳/۱۳ آزمون چارچوب پاس؛ خروجی آمادگی مطابق وضعیت واقعی پروژه/چارچوب.

## ۴) اجرای QA پیش‌نمونهٔ مرجع (اختیاری؛ فقط برای `prototype/`)

```bash
node qa/scripts/design-audit.mjs
node qa/scripts/design-system-audit.mjs
node qa/scripts/axe-audit.mjs
node qa/scripts/screenshot.mjs
node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
node qa/scripts/elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed
node qa/scripts/gate.mjs
```

- `qa/node_modules` باید موجود باشد؛ اگر نبود: `cd qa && npm install && cd ..` (فقط `axe-core@4.14.1` و `playwright-core@1.66.1`؛ مرورگر دانلود نمی‌شود و از Chrome/Chromium نصب‌شده استفاده می‌شود؛ `CHROME_PATH` اختیاری).
- خروجی مورد انتظار در این اسنپ‌شات: design audit `44/44`؛ tokens `73 = 73`؛ axe `0 violations` (۱ `incomplete` با پوشش دستی کنتراست)؛ سه اسکرین‌شات بدون سرریز؛ runtime `67/67`؛ diff فیکسچر `SAFE`؛ `gate.mjs` = `PASS` با امتیاز `89/100` (`Professional`) برای `kind: "prototype"`.
- این QA فقط دامنهٔ پیش‌نمونهٔ مرجع و Chrome 158 روی Windows را پوشش می‌دهد؛ دادهٔ آزمایشگاهی جای CWV میدانی را نمی‌گیرد.
- اگر کد/بازبینی عوض شد، ابزارها را دوباره اجرا کنید؛ گزارش‌های `qa/reports/*.json` را هرگز دستی ویرایش نکنید (تنها فایل دستی مجاز `qa/reports/review.json` است).

## ۵) دیدن صفحهٔ پیش‌نمونهٔ مرجع

```bash
python -m http.server 8000 --directory prototype
```

سپس `http://localhost:8000/` را در مرورگر باز کنید (یا `prototype/index.html` را مستقیم باز کنید).

## ۶) شروع یک پروژهٔ جدید

```bash
# از ریشهٔ چارچوب؛ مقصد باید جدید/خالی و بیرون مخزن باشد
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --title "نام پروژه" --offline
cd ../my-client-project
node scripts/onboard.mjs --offline --json
```

1. `README.md` و `AGENTS.md` پروژه را بخوانید؛ `.framework-mode` برابر `private-project` است.
2. بریف/دارایی‌های مجاز مشتری را در `client-input/` بگذارید (فایل اصلی را بازنویسی نکنید) و `node scripts/discover.mjs` را اجرا کنید.
3. پرسش‌های حیاتی/الزامی بی‌پاسخ را از مشتری بپرسید و با `node scripts/questionnaire.mjs --set ID=VALUE` ثبت کنید.
4. تا رسیدن به `READY` یا `READY WITH ASSUMPTIONS` ادامه دهید؛ اگر پشتهٔ انتخابی المنتور است، `docs/project/*` و `docs/ELEMENTOR_ARCHITECTURE.md` را مبنا بگیرید. برای پشته‌های دیگر، رویهٔ پیاده‌سازی/QA را در اسناد همان پروژه ثبت کنید.
5. برای GitHub خصوصی: ابتدا مخزن GitHub را **PRIVATE** بسازید/تأیید کنید و remote را تنظیم کنید؛ سپس `node scripts/sync.mjs --verify-private --json` و `--push` ([GITHUB_SYNC.md](GITHUB_SYNC.md)).

جزئیات کامل: [ONBOARDING.md](ONBOARDING.md)، [CLIENT_INPUT.md](CLIENT_INPUT.md)، [WORKFLOW.md](WORKFLOW.md)، [GITHUB_SYNC.md](GITHUB_SYNC.md).

## ۷) واژگان وضعیت

| برچسب | معنی |
| --- | --- |
| `DONE` | انجام و با شاهد واقعی ثبت‌شده |
| `IN PROGRESS` | در حال انجام؛ شاهدی برای اعلام نهایی نیست |
| `OPEN` | کار باز بدون انسداد بیرونی |
| `BLOCKED` | وابسته به ورودی بیرونی (مثلاً توکن GitHub، دسترسی سایت/مشتری، تصمیم مجوز) |
| `NOT VERIFIED` | شاهدی نداریم؛ نه پاس فرض می‌شود نه رد |
| `PASS` / `FAIL` | فقط تصمیم ابزار/گیت مربوط (`gate.mjs`)، نه نظر شخصی |

## ۸) در این اسنپ‌شات چه چیزی مسدود/تأییدنشده است؟

- همگام‌سازی GitHub و CI: **انجام شد** — مخزن PUBLIC `vcabolfazl/WebDoc` منتشر و CI فعال است؛ فقط برای مخزن **خصوصی** پروژهٔ مشتری همچنان `gh` احراز هویت‌شده یا `GITHUB_TOKEN` لازم است.
- المنتور و وردپرس زنده: سایت/دسترسی مدیر موجود نیست؛ گیت E و F صفحهٔ المنتور `NOT VERIFIED`.
- دادهٔ میدانی CWV: ثبت نشده؛ `fieldCwv: null`.
- Skillهای طراحی بیرونی: نصب/تأیید نشده (`BLOCKED`).
- بریف اولین پروژهٔ واقعی مشتری و تصمیم مجوز نرم‌افزار چارچوب: در انتظار کاربر.

جزئیات: [HANDOFF.md](HANDOFF.md) و [PROJECT_STATUS.md](PROJECT_STATUS.md).
