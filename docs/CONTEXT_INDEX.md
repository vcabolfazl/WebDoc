# CONTEXT_INDEX — نقشهٔ بارگذاری تدریجی زمینه (L1 / L2 / L3)

> هدف: عامل یا همکار انسانی در هر نشست فقط زمینهٔ لازم همان کار را بخواند تا مصرف توکن/زمان کم شود، **بدون** اینکه قواعد سخت، QA، امنیت یا شاهد تضعیف شوند. این فایل نقشهٔ رسمی است و `node scripts/context.mjs` آن را در عمل پیاده می‌کند.

## ۱) سطوح زمینه

| سطح | چه زمانی خوانده می‌شود | چه چیزی | نکته |
| --- | --- | --- | --- |
| **L1 — همیشه** | شروع هر نشست | `AGENTS.md`، `docs/CONTEXT_INDEX.md` و در پروژهٔ خصوصی `docs/project/PROJECT_STATUS.md` + `docs/project/HANDOFF.md`؛ در چارچوب عمومی `docs/START.md` | کم‌حجم و ثابت؛ بدون این‌ها شروع نکنید |
| **L2 — فقط کار جاری** | پس از مشخص‌شدن وظیفه | فایل‌های مستند و دستورهای همان وظیفه (جدول پایین) | با `context.mjs --task <task>` فهرست می‌شود |
| **L3 — در صورت نیاز** | وقتی تصمیم/تاریخچه/شاهد لازم است | `docs/DECISIONS.md`، `docs/CHANGELOG.md`، `docs/ROADMAP.md`، `docs/SKILLS.md`، گزارش‌های `qa/reports/*.json`، `workspace/readiness-report.json`، `workspace/asset-index.json` | برای اثبات ادعا یا بررسی تصمیم قبلی، نه برای خواندن روتین |

> بارگذاری تدریجی فقط «چه بخوانیم» را محدود می‌کند؛ **قواعد سخت `AGENTS.md` همیشه کامل اعتبار دارند** و حذف QA/امنیت/شاهد با بهانهٔ صرفه‌جویی توکن ممنوع است.

## ۲) جدول وظیفه ← فایل‌های L2

| وظیفه (`--task`) | فایل‌های L2 پیشنهادی | دستورهای معمول |
| --- | --- | --- |
| `intake` (کشف/آنبوردینگ) | `docs/ONBOARDING.md`، `docs/CLIENT_INPUT.md`، `templates/client-intake/README.md` | `node scripts/onboard.mjs`، `node scripts/questionnaire.mjs`، `node scripts/discover.mjs` |
| `design` (طراحی/سیستم طراحی) | `docs/WORKFLOW.md`، `docs/DESIGN_SYSTEM.md`، `docs/DESIGN_QA.md` | `node scripts/context.mjs --task design`، `node qa/scripts/design-system-audit.mjs` |
| `elementor` (فقط پروژهٔ دارای المنتور) | `docs/ELEMENTOR_ARCHITECTURE.md`، `docs/WORKFLOW.md` | `node qa/scripts/elementor-structural-diff.mjs --help` |
| `qa` (اجرای QA و گیت) | `docs/DESIGN_QA.md`، `docs/WORKFLOW.md` | ابزارهای `qa/scripts/*` و `gate.mjs` |
| `review` (بازبینی و ثبت شاهد) | `docs/DESIGN_QA.md`، `docs/TEAM_RULES.md`، `qa/review.template.json` | `node qa/scripts/screenshot.mjs`، `node qa/scripts/gate.mjs` |
| `sync` (GitHub/مرز عمومی-خصوصی) | `docs/GITHUB_SYNC.md`، `SECURITY.md` | `node scripts/sync.mjs`، `node scripts/check-secrets.mjs` |
| `dev` (توسعهٔ خود چارچوب) | `CONTRIBUTING.md`، `SECURITY.md`، `scripts/README.md`، `docs/WORKFLOW.md` | `npm test`، `node --test scripts/tests/framework.test.mjs` |
| `handoff` (تحویل و مستندسازی) | `docs/HANDOFF.md`، `docs/TEAM_SYNC.md`، `docs/DECISIONS.md` | `node scripts/update-docs.mjs`، `node scripts/onboard.mjs --offline` |

نام‌های مستعار: `onboard`/`client` → `intake`؛ `github`/`git` → `sync`؛ `testing` → `qa`.

## ۳) ابزار `scripts/context.mjs`

```bash
# فهرست تسک‌ها و مسیر فایل‌های L2
node scripts/context.mjs --list --json

# زمینهٔ کار جاری + خلاصهٔ وضعیت (آمادگی، git، commit آخر)
node scripts/context.mjs --task qa
node scripts/context.mjs --task qa --json

# روی چک‌اوت پروژهٔ دیگر
node scripts/context.mjs --task intake --root ../my-client-project
```

خروجی شامل این‌هاست:

- **L1:** قواعد (`AGENTS.md`)، همین نقشه و اسناد وضعیت/تحویل (در پروژهٔ خصوصی، اسناد `docs/project/`).
- **L2:** فایل‌های همان وظیفه با اندازهٔ فایل (اگر موجود باشد).
- **L3:** فهرست فایل‌های تفصیلی/تاریخی که در صورت نیاز باید باز شوند.
- **خلاصهٔ وضعیت:** حالت مخزن (`.framework-mode`)، وجود اسناد پروژه، git (شاخه، commit، dirty، remote)، و خلاصهٔ `workspace/readiness-report.json` (برچسب آمادگی، تعداد پرسش‌های بی‌پاسخ، شناسهٔ پرسش‌های بعدی، وضعیت sync).

## ۴) قواعد استفاده

1. در شروع نشست، ابتدا `node scripts/context.mjs --task <task>` را اجرا کنید؛ اگر وظیفه هنوز روشن نیست `--task intake`.
2. فقط فایل‌های L2 همان وظیفه را کامل بخوانید. برای یافتن بخشی از فایل‌های L3 از جست‌وجوی هدفمند (`grep`) استفاده کنید، نه خواندن کامل.
3. اگر وظیفه عوض شد (مثلاً از کشف به QA)، دوباره `context.mjs` را با تسک جدید اجرا کنید.
4. اسناد `docs/project/` (در پروژهٔ خصوصی) بر اسناد عمومی چارچوب در موضوع وضعیت پروژه مقدم‌اند؛ اسناد عمومی چارچوب (مثل `DESIGN_QA.md`) مرجع روش و ابزارند.
5. اگر بهبود چارچوب باعث تغییر نقشهٔ تسک‌ها شد، هم‌زمان `scripts/context.mjs`، همین فایل و آزمون‌های `scripts/tests/framework.test.mjs` را به‌روز کنید.
