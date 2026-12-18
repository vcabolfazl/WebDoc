# templates/qa-reports — قالب و قواعد پوشهٔ گزارش‌های QA

> این پوشه الگوی پوشهٔ `qa/reports/` است. در پروژه‌های خصوصی ساخته‌شده با `scripts/init-project.mjs` پوشهٔ `qa/reports/` با `.gitkeep` خالی ساخته می‌شود تا گزارش‌های واقعی همان پروژه در آن تولید شوند.

## قواعد سخت

1. **گزارش‌های ابزار دستی ویرایش نمی‌شوند:** فایل‌های JSON که ابزارهای QA تولید می‌کنند (مثل `design-audit.json`، `design-system-audit.json`، `axe-report.json`، `screenshot-report.json`، `runtime-audit.json`، `elementor-structural-diff.json`، `gate-report.json`) خروجی مستقیم ابزارند. برای به‌روزرسانی، دستور مربوط به همان ابزار را دوباره اجرا کنید.
2. **تنها فایل دستی مجاز:** `qa/reports/review.json` رکورد صادقانهٔ بازبین است. آن را از `qa/review.template.json` بسازید و فقط پس از بازبینی واقعی (اسکرین‌شات‌ها، کیبورد، فوکوس، کنتراست، فرم و…) پر کنید.
3. **بدون ادعای بی‌شاهد:** گزارش موجود = شاهد؛ گزارش نداری = `NOT VERIFIED`.
4. **اسرار و دادهٔ مشتری:** گزارش‌ها نباید حاوی رمز، توکن یا اطلاعات شخصی حساس باشند. محتوای گزارش‌ها فقط خلاصه/متریک است.

## فایل‌های معمول در `qa/reports/`

| فایل | تولیدکننده | نقش |
| --- | --- | --- |
| `design-audit.json` | `qa/scripts/design-audit.mjs` | ساختار HTML، دسترس‌پذیری پایه، بودجه‌ها و قواعد ایستا |
| `design-system-audit.json` | `qa/scripts/design-system-audit.mjs` | انسجام توکن‌ها و ممنوعیت مقادیر خام |
| `axe-report.json` | `qa/scripts/axe-audit.mjs` | نقض‌های دسترس‌پذیری در مرورگر واقعی |
| `screenshot-report.json` + `screenshots/*.png` | `qa/scripts/screenshot.mjs` | شواهد بصری و سرریز افقی |
| `runtime-audit.json` | `qa/scripts/runtime-audit.mjs` | رفتار واقعی، خطاها، LCP/CLS آزمایشگاهی، سناریو |
| `elementor-structural-diff.json` | `qa/scripts/elementor-structural-diff.mjs` | فقط اگر پروژه المنتور دارد؛ diff ساختاری پیش/پس از ذخیره |
| `review.json` | بازبین (دستی، از روی `qa/review.template.json`) | رکورد بازبینی واقعی و امتیازها |
| `gate-report.json` | `qa/scripts/gate.mjs` | تصمیم نهایی `PASS`/`FAIL`/`NOT VERIFIED` |

## دامنهٔ گزارش‌ها در چارچوب عمومی و پروژهٔ خصوصی

- در `public-master`، گزارش‌های مرجع پیش‌نمونهٔ آزمایشگاهی می‌توانند برای شاهد ابزارها در `qa/reports/` نگه‌داری شوند؛ اما هنگام ساخت پروژهٔ خصوصی با `scripts/init-project.mjs` این گزارش‌ها **کپی نمی‌شوند** تا گزارش‌های پروژهٔ جدید با شاهد پروژهٔ دیگری اشتباه نشوند.
- در پروژهٔ خصوصی، پس از هر تغییر کد، ابزارهای QA را دوباره اجرا کنید تا گزارش‌های واقعی همان پروژه ساخته شوند. تا زمانی که `review.json` واقعی نباشد، `gate.mjs` نتیجهٔ `NOT VERIFIED` می‌دهد.

## اجرای نمونه

```bash
node qa/scripts/design-audit.mjs
node qa/scripts/design-system-audit.mjs
node qa/scripts/axe-audit.mjs
node qa/scripts/screenshot.mjs
node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
node qa/scripts/gate.mjs
```

جزئیات آستانه‌ها و گیت‌ها: `docs/DESIGN_QA.md`.
