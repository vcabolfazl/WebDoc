# CONTRIBUTING — راهنمای مشارکت و تغییر در چارچوب

> این فایل قواعد تغییر در **چارچوب عمومی دستیار طراحی سایت** (`public-master`) را توضیح می‌دهد. برای پروژهٔ مشتری، مستندات همان پروژه در `docs/project/` مرجع است و تغییرات مخصوص پروژه نباید به مخزن عمومی برگردد.

## ۱) پیش از تغییر

1. `AGENTS.md` و `docs/START.md` را بخوانید.
2. برای دیدن زمینهٔ لازم بدون خواندن کل مخزن:
   ```bash
   node scripts/context.mjs --task dev
   ```
3. `git status` را ببینید و مطمئن شوید تغییری از دیگران را بازنویسی نمی‌کنید.
4. اگر تغییر رفتار چارچوب یا تصمیم معماری است، پیش از پیاده‌سازی پیش‌نویس ADR را در `docs/DECISIONS.md` یا یادداشت تحویل ثبت کنید.

## ۲) قواعد سخت تغییر

- **عمومی و مستقل از پشته:** هیچ پیش‌فرض وردپرس، المنتور، فارسی/RTL یا تصمیم کارفرمای قبلی را به‌عنوان پیش‌فرض همهٔ پروژه‌ها اضافه نکنید. این‌ها فقط در پروژه‌ای اعمال می‌شوند که پاسخ‌های آن پروژه (در `client-input/project-profile.json`) آن‌ها را انتخاب کرده باشد. قوانین المنتور فقط وقتی فعال‌اند که `stack.pageBuilder === "elementor"` باشد.
- **بدون دادهٔ واقعی مشتری در `public-master`:** فقط دادهٔ ساختگی/آزمایشی در `examples/` و `prototype/` مجاز است. ورودی مشتری فقط در `client-input/` مخزن خصوصی پروژه نگه‌داری می‌شود.
- **بدون راز:** رمز، توکن، کلید API، کلید خصوصی، دامپ پایگاه‌داده یا `.env` واقعی هرگز وارد مخزن نمی‌شود. اسکنر را اجرا کنید:
  ```bash
  node scripts/check-secrets.mjs
  ```
- **گزارش‌ها فقط با ابزار:** فایل‌های `qa/reports/*.json` خروجی ابزارها هستند و دستی ویرایش نمی‌شوند. تنها فایل دستی مجاز `qa/reports/review.json` است که رکورد صادقانهٔ بازبین است.
- **بدون ادعای تأییدنشده:** هر نتیجهٔ QA یا همگام‌سازی باید به گزارش/خروجی واقعی همان نشست متصل باشد؛ در غیر این صورت `NOT VERIFIED` یا `BLOCKED` بنویسید.
- **بدون CDN و دانلود مرورگر:** دارایی‌های پیش‌نمونه محلی‌اند؛ QA از Chrome/Chromium نصب‌شده استفاده می‌کند.
- **مجوز نرم‌افزار:** تا انتخاب صریح کاربر، فایل `LICENSE` اضافه نکنید و `license` را در `package.json` تغییر ندهید (`UNLICENSED`).
- **Skills بیرونی:** نام هیچ Skill را به‌عنوان استفاده‌شده ننویسید مگر در فهرست مهارت‌های تأییدشدهٔ محیط نصب شده باشد (`docs/SKILLS.md`).

## ۳) آزمون و بررسی

پیش‌نیاز: Node.js ≥ 18 و `git`. اسکریپت‌های چارچوب فقط از ماژول‌های داخلی Node استفاده می‌کنند.

```bash
node --check scripts/onboard.mjs
node --test scripts/tests/framework.test.mjs
node scripts/check-secrets.mjs
node scripts/onboard.mjs --offline --no-write --no-templates --json
node scripts/context.mjs --list --json
```

اگر `prototype/` یا `qa/` را تغییر دادید، همهٔ ابزارهای QA و گیت را طبق `docs/DESIGN_QA.md` دوباره اجرا کنید (وابستگی‌ها فقط داخل `qa/` نصب می‌شوند):

```bash
cd qa
npm install
cd ..
node qa/scripts/design-audit.mjs
node qa/scripts/design-system-audit.mjs
node qa/scripts/axe-audit.mjs
node qa/scripts/screenshot.mjs
node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
node qa/scripts/elementor-structural-diff.mjs --before qa/fixtures/elementor/page-before.json --after qa/fixtures/elementor/page-after.json --fail-on-removed
node qa/scripts/gate.mjs
```

- برای بازبینی معنا‌دار `review.json` را فقط بعد از مشاهدهٔ واقعی به‌روز کنید.
- اگر `node_modules` یا فایل موقت ساخته شده، آن‌ها نباید کامیت شوند (`.gitignore` را بررسی کنید).

## ۴) مستندات و رویدادها

مستندات به فارسی‌اند؛ شناسه‌ها، دستورها، مسیرها و نام توکن‌ها انگلیسی می‌مانند. در متن فارسی از نیم‌فاصله استفاده کنید.

برای ثبت رویداد در اسناد (وضعیت/کار/تصمیم/جلسه/تغییر)، ترجیحاً از `scripts/update-docs.mjs` استفاده کنید تا قالب بخش‌ها حفظ شود:

```bash
node scripts/update-docs.mjs --type change --kind Changed --summary "شرح تغییر"
node scripts/update-docs.mjs --type task --id T-30 --title "عنوان کار" --status OPEN --evidence "شاهد یا شرط بستن"
node scripts/update-docs.mjs --type decision --id ADR-013 --title "عنوان" --context "زمینه" --decision "تصمیم" --consequences "پیامد" --evidence "شاهد"
node scripts/update-docs.mjs --type session --summary "خلاصهٔ نشست" --next "قدم بعدی"
```

در پروژهٔ خصوصی، هدف پیش‌فرض `docs/project/*` است؛ در چارچوب عمومی `docs/*`. با `--scope framework` یا `--scope project` می‌توان صریح تعیین کرد.

هر تغییر کد/تصمیم در همان نشست باید در `docs/CHANGELOG.md`، `docs/PROJECT_STATUS.md`، `docs/TASKS.md`، `docs/DECISIONS.md` (در صورت تصمیم معماری) و `docs/HANDOFF.md`/`docs/TEAM_SYNC.md` بازتاب یابد.

## ۵) کامیت و انتشار

- پیام کامیت با Conventional Commits: `feat`, `fix`, `docs`, `test`, `chore`, `security` (مثلاً `feat(onboarding): …`).
- کامیت‌ها محلی و اتمیک باشند.
- **هرگز از مخزن عمومی به مخزن عمومی دیگر یا master push نکنید مگر با هماهنگی مالک.**
- برای پروژهٔ واقعی، از `node scripts/init-project.mjs` یک مخزن مستقل با حالت `private-project` بسازید. مخزن GitHub پروژه باید **PRIVATE** باشد و پیش از push، خصوصی‌بودن آن تأیید شود (`docs/GITHUB_SYNC.md`).
- `git push --force` و بازنویسی تاریخچهٔ مشترک ممنوع است.
- پیش از push، `node scripts/check-secrets.mjs` و `node --test scripts/tests/framework.test.mjs` باید پاک باشند.

## ۶) افزودن فایل جدید

- فایل‌های جدید باید در ساختار موجود جا بگیرند و نام‌گذاری انگلیسی داشته باشند.
- قالب‌ها در `templates/`، ابزارها در `scripts/`، آزمون‌ها در `scripts/tests/`، مهارت‌های محلی تأییدشده در `skills/` (با `README.md` وضعیت) و ابزارهای QA در `qa/scripts/` قرار می‌گیرند.
- فایل موقت بازرسی (مثل `qa/_inspect.mjs` یا `scripts/tests/_last_run.txt`) هرگز کامیت نمی‌شود.
