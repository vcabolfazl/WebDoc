# GITHUB_SYNC — همگام‌سازی امن GitHub و مخزن خصوصی پروژه

> این سند قواعد و ابزارهای همگام‌سازی git/GitHub را تعریف می‌کند. اصل حاکم: **هیچ‌گاه force-push، حذف کار دیگران، یا انتشار دادهٔ مشتری در مخزن عمومی.** تا زمانی که remote و دسترسی واقعی نباشند، وضعیت همگام‌سازی `BLOCKED`/`NOT VERIFIED` است و هیچ ادعایی دربارهٔ «push شد» یا «همگام شد» مجاز نیست.

## ۱) قواعد سخت

1. مخزن عمومی چارچوب (`public-master`) هرگز دادهٔ مشتری ندارد؛ هر پروژهٔ واقعی مخزن **مستقل و PRIVATE** از آن ساخته می‌شود.
2. `scripts/sync.mjs --push` و `scripts/init-project.mjs --github` پیش از هر push باید **PRIVATE بودن** مخزن GitHub را تأیید کنند (با `GITHUB_TOKEN` یا `gh` احراز هویت‌شده).
3. `sync.mjs --auto` فقط fetch و **fast-forward** انجام می‌دهد؛ در صورت dirty بودن working tree، واگرایی شاخه‌ها، نبود upstream یا هر وضعیت ناامن، دست نمی‌زند و گزارش می‌دهد.
4. `sync.mjs --push` هرگز `--force` ندارد و روی شاخهٔ محافظت‌شده/بدون upstream بی‌احتیاط عمل نمی‌کند.
5. رازها فقط از محیط سیستم‌عامل خوانده می‌شوند (`GITHUB_TOKEN`) یا از credential helper/`gh auth`؛ هرگز در `.env` tracked یا فایل مخزن نوشته نمی‌شوند و در خروجی اسکریپت چاپ نمی‌شوند.
6. پیش از commit/push، `node scripts/check-secrets.mjs` باید پاک باشد (خروج ۰).
7. `git push --force` و بازنویسی تاریخچهٔ مشترک ممنوع است.

## ۲) ابزار `scripts/sync.mjs`

```bash
node scripts/sync.mjs --check --json           # فقط بررسی محلی (بدون شبکه)
node scripts/sync.mjs --fetch --json           # fetch و گزارش ahead/behind
node scripts/sync.mjs --auto --json            # fetch + fast-forward فقط اگر پاک و امن باشد
node scripts/sync.mjs --verify-private --json  # بررسی PRIVATE بودن مخزن GitHub
node scripts/sync.mjs --commit -m "feat: ..." [--skip-tests] --json
node scripts/sync.mjs --push --json            # push بدون force؛ فقط پس از تأیید خصوصی بودن
```

### معنا و خروجی‌ها

| وضعیت/خروج | معنا |
| --- | --- |
| خروج `0` | عملیات امن انجام شد یا وضعیت پاک/همگام تأیید شد (`SYNCED`) |
| خروج `1` | وضعیت ناامن یا خطا (مثلاً dirty، واگرایی، فقدان شرط امن، خطای push) |
| خروج `2` | مسدود/تأییدنشده (`BLOCKED`/`NOT VERIFIED`) — مثلاً نبود remote، نبود توکن/احراز هویت، یا تأییدنشدن PRIVATE بودن |

### بررسی visibility خصوصی

- اگر `GITHUB_TOKEN` در محیط باشد، اسکریپت از GitHub API استفاده می‌کند.
- در غیر این صورت از `gh` (اگر نصب و احراز هویت شده باشد) برای بررسی `isPrivate` استفاده می‌کند.
- اگر هیچ‌کدام موجود نباشد، نتیجه `NOT VERIFIED` است و push انجام نمی‌شود.
- remoteهای غیر GitHub (SSH/آدرس محلی) برای قاعدهٔ خصوصی بودن GitHub مشمول تأیید متناظرند؛ در نبود تأیید، push مسدود می‌شود.

## ۳) ساخت پروژهٔ جدید خصوصی

### راه الف) ساخت محلی و سپس مخزن خصوصی GitHub

```bash
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --title "نام پروژه" --offline
cd ../my-client-project
node scripts/onboard.mjs --offline --json
# پس از تکمیل بررسی/commit (در صورت تمایل):
git remote add origin https://github.com/<owner>/<repo>.git
node scripts/sync.mjs --verify-private --json
node scripts/sync.mjs --push --json
```

`init-project.mjs` این‌ها را انجام می‌دهد:

- یک کپی مستقل از فایل‌های عمومی چارچوب می‌سازد و `node_modules`، `.git`، گزارش‌های QA، `screenshot`ها و محتوای واقعی `client-input/`/`workspace/` را کپی نمی‌کند؛
- `.framework-mode` را `private-project` می‌کند و `.gitignore`های `client-input/` و `workspace/` را به حالت خصوصی برمی‌گرداند؛
- `docs/project/` را از قالب‌های `templates/project-documents/` می‌سازد و `package.json` را با نام/slug و نسخهٔ `0.1.0` به‌روز می‌کند؛
- در صورت نبود `--no-git`، `git init -b main` و در صورت پاکی اسکن امنیتی، commit اولیهٔ محلی می‌زند؛
- با `--github`، مخزن `--private` می‌سازد، remote را اضافه می‌کند، visibility را **پیش از push** تأیید می‌کند و تنها در صورت تأیید خصوصی بودن push می‌کند. اگر مخزن از قبل وجود داشته باشد یا عمومی باشد، متوقف می‌شود.

### راه ب) ساخت مستقیم مخزن خصوصی GitHub

```bash
node scripts/init-project.mjs --target ../my-client-project --slug my-client-project --title "نام پروژه" --github --offline
```

- نیازمند `gh` نصب‌شده و احراز هویت‌شده یا `GITHUB_TOKEN` معتبر است.
- خروج `2` یعنی پروژهٔ محلی ساخته شد اما مرحلهٔ GitHub مسدود یا تأییدنشده است (مثلاً `gh` نصب نیست یا visibility تأیید نشد). در این حالت هیچ push/آپلودی انجام نشده است.
- برای مخزن **خصوصی** پروژهٔ مشتری، `gh` نصب/احراز هویت‌شده یا `GITHUB_TOKEN` در محیط لازم است. مخزن **عمومی** خود چارچوب (`vcabolfazl/WebDoc`) با remote=`origin` و اعتبارنامه‌های Git Credential Manager منتشر شده است؛ برای پروژه‌های خصوصی این شرط هنوز برقرار نیست تا `gh`/`GITHUB_TOKEN` فراهم شود.

## ۴) گردش کار روزمرهٔ امن

```bash
node scripts/check-secrets.mjs
node --test scripts/tests/framework.test.mjs
node scripts/sync.mjs --auto --json          # دریافت تغییرات امن در صورت وجود
node scripts/sync.mjs --commit -m "docs: ..."
node scripts/sync.mjs --push --json
```

- اگر `--auto` وضعیت `dirty` یا `diverged` یا `no-upstream` گزارش کرد، خودسرانه pull/merge/force نکنید؛ ابتدا تغییرات را commit یا با مالک هماهنگ کنید.
- گزارش‌ها را دستی ویرایش نکنید؛ در صورت تغییر کد QA، ابزارها را دوباره اجرا کنید تا گزارش‌های جدید ساخته شوند.

## ۵) متغیرهای محیطی

| متغیر | کاربرد |
| --- | --- |
| `GITHUB_TOKEN` | توکن معتبر با دسترسی لازم برای بررسی/ساخت مخزن خصوصی؛ فقط از محیط سیستم‌عامل یا مدیر رمز |
| `CHROME_PATH` | مسیر Chrome/Chromium نصب‌شده برای QA |
| `CLIENT_INPUT_DIR` / `WORKSPACE_DIR` | اختیاری برای تغییر نام پوشه‌ها |
| `FRAMEWORK_ROOT` | اختیاری؛ ریشهٔ پیش‌فرض اجرای اسکریپت‌ها |

`.env.example` فقط الگو دارد و هیچ مقدار واقعی نمی‌خواهد. هرگز `.env` را در مخزن ذخیره نکنید.

## ۶) CI

فایل `.github/workflows/ci.yml` برای مخزن چارچوب نمونه‌ای از بررسی‌های خودکار است: اسکن امنیتی، آزمون‌های چارچوب، `node --check` روی اسکریپت‌ها و اجرای ابزارهای QA مرجع روی Ubuntu با Chrome نصب‌شده. اجرای `gate.mjs` عمداً در CI نیست چون به `review.json` پس از بازبینی واقعی وابسته است؛ گیت نهایی را در حلقهٔ Definition of Done محلی اجرا کنید. CI روی مخزن عمومی `vcabolfazl/WebDoc` فعال است؛ اجرای اول به‌دلیل نبود هویت git در رانر شکست خورد و با `gitCommitArgs` (ADR-015) رفع شد.

## ۷) رفع اشکال

| نشانه | علت/راه حل |
| --- | --- |
| `gh CLI نصب نیست` | یا `gh` را نصب/احراز هویت کنید یا از remote دستی + `GITHUB_TOKEN` استفاده کنید؛ تا آن زمان محلی کار کنید |
| `visibility ... تأیید نشد` | توکن/دسترسی معتبر بدهید یا مخزن را دستی PRIVATE کنید؛ push انجام نمی‌شود |
| `dirty` در `--auto` | تغییرات را commit یا stash کنید؛ ابزار عمداً ادغام نمی‌کند |
| `diverged` | شاخه‌ها واگرا شده‌اند؛ دستی بررسی و merge/rebase کنید (بدون force) |
| `tracked-dependencies` در اسکنر | `qa/node_modules` یا `node_modules` نباید ردیابی شود؛ از `.gitignore` استفاده کنید |
| فایل مشتری در `public-master` | فایل را به مخزن خصوصی پروژه منتقل کنید و از `public-master` حذف کنید؛ force-add نکنید |
