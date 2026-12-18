# DESIGN_SYSTEM — سیستم طراحی وبداک

> منبع یکتای حقیقت برای همهٔ مقادیر بصری، فایل `prototype/css/tokens.css` است. این سند مقادیر را توضیح می‌دهد و قواعد استفاده را ثبت می‌کند؛ در تعارض، مقدار موجود در `tokens.css` و خروجی `design-system-audit.mjs` ملاک است.

## ۱) مفهوم و کارگردانی هنری

برگهٔ مرجع «آزمایشگاه سیستم طراحی» با زیبایی‌شناسی **برگهٔ نمونهٔ سرمقاله‌ای (editorial specimen-sheet)** طراحی شده است: زمینهٔ کاغذی گرم، قلم فارسی درشت و وزین، خطوط افقی و شماره‌گذاری بخش‌ها، جلدهای تصویری هندسی و یک نوار تیرهٔ سرمه‌ای برای تأکید. پالت از کاغذ کرم، جوهر سرمه‌ای و لاجورد، سفال (تراکوتا) و کهربایی روی نوار تیره تشکیل شده است.

اصول:

- **سلسله‌مراتب با وزن و اندازه، نه تزئین:** تیترها ۸۰۰، متن بدنه ۴۰۰، برچسب‌ها ۶۰۰/۷۰۰.
- **سخاوت در فضای سفید و ارتفاع خط:** متن فارسی نفس می‌خواهد؛ ارتفاع خط بدنه ۱٫۸۵.
- **دو کنش اصلی در هر ناحیه:** دکمهٔ اصلی (پر لاجورد) + ثانویه (سطح با مرز)؛ کنش‌های سوم به‌صورت شبح (ghost) یا متنی.
- **تأکید محدود:** سفال فقط برای نشانه‌گذاری و نقطه‌گذاری؛ سایه‌ها نرم و کم‌شمار.
- **حرکت کوتاه و هدفمند:** ۱۴۰ تا ۵۶۰ میلی‌ثانیه با منحنی `cubic-bezier(0.2, 0.7, 0.2, 1)`؛ نمایش تدریجی فقط با JS و کاملاً خاموش با `prefers-reduced-motion: reduce`.

## ۲) توکن‌های رنگ (`--color-*`) — ۲۶ توکن

| توکن | مقدار | نقش | کنتراست تأییدشده (نمونه) |
| --- | --- | --- | --- |
| `--color-bg` | `#f4eee2` | کاغذ پایه (پس‌زمینهٔ صفحه) | ink/bg ۱۵٫۳۸، ink-soft/bg ۹٫۲۷، muted/bg ۵٫۵۳ |
| `--color-surface` | `#fbf8f1` | کارت‌ها، پنل‌ها، ورودی‌ها | ink/surface ۱۶٫۷۶، ink-soft/surface ۱۰٫۱۰، muted/surface ۶٫۰۳ |
| `--color-surface-alt` | `#ece4d4` | سطح مکمل، نوار تب، پابرگ | ink-soft/alt ۸٫۴۸، muted/alt ۵٫۰۶، primary/alt ۶٫۷۹ |
| `--color-ink` | `#16181c` | متن اصلی و تیترها | — |
| `--color-ink-soft` | `#3a3e47` | متن بدنهٔ ثانویه و توضیحات | — |
| `--color-muted` | `#5b5f69` | توضیح کم‌رنگ، راهنما، جای‌نگهدار | — (همه روی سطوح ≥ ۵٫۰۶) |
| `--color-line` | `#d6cdbb` | **فقط تزئینی:** جداکننده‌ها، مرز کارت‌ها (۱٫۳۷:۱) | هرگز تنها مرز کنترل یا متن |
| `--color-line-strong` | `#857a66` | مرز کنترل‌ها (ورودی، دکمهٔ ثانویه، آکاردئون) | surface ۳٫۹۸، bg ۳٫۶۵، alt ۳٫۳۴ |
| `--color-primary` | `#1b4f7a` | لاجورد: پیوندها، کنش اصلی، تیتر شاخص | bg ۷٫۴۳، surface ۸٫۰۹، alt ۶٫۷۹، primary-soft ۶٫۹۰ |
| `--color-primary-strong` | `#123a5c` | لاجورد تیره: هاور، متن روی لاجورد روشن | primary-soft ۹٫۴۶، surface ۱۱٫۰۹، bg ۱۰٫۱۸ |
| `--color-primary-soft` | `#dde8f1` | زمینهٔ برچسب/کارت شاخص | — |
| `--color-on-primary` | `#ffffff` | متن روی لاجورد | primary ۸٫۵۹، primary-strong ۱۱٫۷۶ |
| `--color-accent` | `#a8401c` | سفال: نقطه‌ها، نشانه‌ها، خط تأکید | bg ۵٫۳۲، surface ۵٫۸۰، accent-soft ۴٫۷۰ |
| `--color-accent-strong` | `#7d2e12` | سفال تیره روی زمینهٔ سفال روشن | accent-soft ۷٫۰۷ |
| `--color-accent-soft` | `#f3ddd0` | زمینهٔ تأکید، زیرخط قهرمان | تزئینی/زیرخط (۱٫۲۳/۱٫۱۳) |
| `--color-success` | `#1f6b47` | متن موفقیت | success-soft ۵٫۳۸ |
| `--color-success-soft` | `#dcefe4` | زمینهٔ پیام موفقیت | — |
| `--color-danger` | `#9f2a24` | متن/مرز خطا | danger-soft ۵٫۷۴، surface ۶٫۹۹ |
| `--color-danger-soft` | `#f6ddd9` | زمینهٔ پیام خطا | — |
| `--color-ink-band` | `#14161a` | نوار تیره (سرمه‌ای) | — |
| `--color-ink-band-raised` | `#1e2128` | پنل برجسته داخل نوار تیره | — |
| `--color-on-ink` | `#f4eee2` | متن اصلی روی نوار تیره | ink-band ۱۵٫۶۸، raised ۱۳٫۹۴ |
| `--color-on-ink-muted` | `#c7c1b5` | متن ثانویه روی نوار تیره | ink-band ۱۰٫۱۱، raised ۸٫۹۹ |
| `--color-ink-band-line` | `#3a3d45` | خطوط جداکننده/مرز روی نوار تیره | تزئینی |
| `--color-amber` | `#ffd58a` | کهربایی روی نوار تیره (برچسب، حلقهٔ فوکوس) | ink-band ۱۳٫۰۶، raised ۱۱٫۶۱ |
| `--color-focus` | `#1257b8` | حلقهٔ فوکوس (روی سطوح روشن) | bg ۵٫۹۰، surface ۶٫۴۳، alt ۵٫۳۹ |

**بازنویسی موضعی فوکوس:** در `.section--ink` مقدار `--color-focus` به `var(--color-amber)` تغییر می‌کند تا حلقهٔ فوکوس روی زمینهٔ تیره کنتراست کافی داشته باشد (کهربایی/نوار تیره ۱۳٫۰۶:۱).

**قواعد رنگ:**

- جفت‌های مجاز متن/زمینه فقط از جدول بالا (همه با نسبت ≥ ۴٫۵:۱ برای متن و ≥ ۳:۱ برای عناصر رابط غیرمتنی). هر جفت جدید باید قبل از استفاده محاسبه و به جدول شواهد `DESIGN_QA.md` اضافه شود.
- رنگ هرگز تنها حامل معنا نباشد: خطا با متن پیام + `aria-invalid` + برچسب؛ موفقیت با متن وضعیت؛ وضعیت فعلی تب با `aria-selected` + وزن/زمینه.
- رنگ خام در هیچ فایل CSS/JS/HTML مجاز نیست؛ `design-system-audit.mjs` آن را خطا می‌گیرد. SVGهای درون‌خطی رنگ خود را از کلاس‌های `art-fill-*` و `art-stroke-*` می‌گیرند که خود به توکن‌ها وصل‌اند.
- شفافیت‌ها: هدر چسبان با `color-mix(in srgb, var(--color-bg) 88%, transparent)` و `backdrop-filter` ساخته می‌شود؛ پس‌زمینهٔ شبکه‌ای قهرمان با ۰٫۳ شفافیت خط تزئینی است (روی آن متنی قرار نمی‌گیرد).

## ۳) تایپوگرافی — ۱۹ توکن

- **خانواده‌ها:**
  - `--font-display`: `"Vazirmatn", "Segoe UI", Tahoma, sans-serif`
  - `--font-body`: `"Vazirmatn", "Segoe UI", Tahoma, sans-serif`
  - `--font-mono`: `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` (فقط برای کد و شناسه‌ها، با `direction: ltr` و `unicode-bidi: isolate`)
- **فونت وب:** `prototype/assets/fonts/Vazirmatn-Variable.woff2` (متغیر، وزن ۱۰۰ تا ۹۰۰، ۱۱۱٬۱۵۲ بایت = ۱۰۸٫۵KB، مجوز SIL OFL 1.1؛ فایل‌های `OFL.txt` و `AUTHORS.txt` کنار آن). با `@font-face` محلی، `font-weight: 100 900`، `font-display: optional` و `<link rel="preload" … as="font" type="font/woff2" crossorigin>` بارگذاری می‌شود. علت `optional` + preload: حذف جابه‌جایی چیدمان ناشی از تعویض فونت (CLS آزمایشگاهی ۰) با حفظ فونت در بارگذاری محلی.
- **مقیاس اندازه:**

| توکن | مقدار | کاربرد نمونه |
| --- | --- | --- |
| `--text-xs` | `0.75rem` | برچسب‌های ریز، کد نمونه، پانویس کارت |
| `--text-sm` | `0.875rem` | متن دکمه، برچسب فرم، توضیح کارت |
| `--text-base` | `1rem` | متن بدنه و ورودی‌ها |
| `--text-md` | `1.125rem` | لید بخش‌ها، نام برند |
| `--text-lg` | `1.375rem` | تیتر بلوک‌ها، تیتر کارت |
| `--text-xl` | `clamp(1.5rem, 1.25rem + 1vw, 1.9rem)` | تیتر فرعی، شمارهٔ بخش |
| `--text-2xl` | `clamp(1.9rem, 1.45rem + 2vw, 2.75rem)` | تیتر بخش‌ها |
| `--text-display` | `clamp(2.6rem, 1.7rem + 4.2vw, 4.75rem)` | تیتر اصلی قهرمان |

- **وزن‌ها:** `regular 400`، `medium 500`، `semibold 600`، `bold 700`، `black 800`.
- **ارتفاع خط:** `--leading-tight: 1.2` (تیترهای بزرگ)، `--leading-snug: 1.45` (تیترهای کوچک/برچسب‌ها/راهنما)، `--leading-relaxed: 1.85` (بدنه، متن فارسی).
- **قواعد فارسی/RTL:**
  - `html lang="fa" dir="rtl"`؛ جهت‌دهی متن با ویژگی‌های منطقی (logical properties).
  - نیم‌فاصله (ZWNJ) در واژه‌های مرکب: «می‌شود»، «کتاب‌ها»، «نرم‌افزار»، «راست‌به‌چپ».
  - ایتالیک ممنوع؛ `letter-spacing` روی متن فارسی ممنوع (به‌جای آن وزن/اندازه/رنگ).
  - نام توکن‌ها، کد، ایمیل و شناسه‌های لاتین درون `<code dir="ltr">` یا عنصر با `dir="ltr"` قرار می‌گیرند؛ ورودی ایمیل `dir="ltr"` با `text-align` طبیعی و برچسب فارسی دارد.
  - اعداد نمایشی در متن‌های فارسی با ارقام فارسی نوشته می‌شوند (مثل «۰.۱»، «۱۴۴۰») اما مقادیر فنی داخل `code` لاتین می‌مانند.
  - `text-align: center` فقط برای دکمه‌ها/برچسب‌ها؛ متن بدنه راست‌چین طبیعی.
  - `text-wrap`/`overflow-wrap: anywhere` برای نمونه‌های کد طولانی تا سرریز رخ ندهد.

## ۴) فاصله‌گذاری — ۹ توکن

| توکن | مقدار | پیکسل معادل |
| --- | --- | --- |
| `--space-1` | `0.25rem` | ۴ |
| `--space-2` | `0.5rem` | ۸ |
| `--space-3` | `0.75rem` | ۱۲ |
| `--space-4` | `1rem` | ۱۶ |
| `--space-5` | `1.5rem` | ۲۴ |
| `--space-6` | `2rem` | ۳۲ |
| `--space-7` | `3rem` | ۴۸ |
| `--space-8` | `4rem` | ۶۴ |
| `--space-9` | `6rem` | ۹۶ |

فاصله‌های عمودی بخش‌ها با `clamp()` از همین توکن‌ها ساخته می‌شوند: `.section { padding-block: clamp(var(--space-7), 7vw, var(--space-9)); }`.

## ۵) شعاع، سایه، حرکت، چیدمان و لایه — ۱۹ توکن

- **شعاع‌ها:** `--radius-xs: 0.25rem` (کد، تب، دکمهٔ آیکونی)، `--radius-sm: 0.5rem` (دکمه، ورودی، آکاردئون، برچسب‌های کوچک)، `--radius-md: 0.875rem` (کارت، پنل، نمونهٔ قهرمان)، `--radius-lg: 1.5rem` (پنل تیره، قاب تصویر)، `--radius-pill: 999px` (برچسب‌ها، نقطه‌ها، نوارهای تزئینی).
- **سایه‌ها:**
  - `--shadow-sm`: `0 1px 2px rgb(22 24 28 / 0.07), 0 1px 1px rgb(22 24 28 / 0.04)`
  - `--shadow-md`: `0 14px 36px -16px rgb(22 24 28 / 0.28), 0 3px 8px rgb(22 24 28 / 0.06)`
- **حرکت:** `--dur-fast: 140ms`، `--dur-base: 240ms`، `--dur-slow: 560ms`، `--dur-reduced: 1ms`، `--ease-out: cubic-bezier(0.2, 0.7, 0.2, 1)`. در `prefers-reduced-motion: reduce` همهٔ انیمیشن/ترنزیشن‌ها با `!important` به `--dur-reduced` محدود و اسکرول نرم خاموش می‌شود؛ `design-audit` تنها در همین بلوک `!important` را مجاز می‌داند.
- **چیدمان:** `--container: 75rem`، `--gutter: clamp(1rem, 4vw, 3rem)`، `--measure: 64ch`، `--header-h: 4.25rem`.
- **لایه‌ها:** `--z-base: 1`، `--z-sticky: 20`، `--z-skip: 100`.

## ۶) فهرست اجزا و الگوها

| گروه | کلاس/عنصر | توضیح و رفتار |
| --- | --- | --- |
| پرش به محتوا | `.skip-link` | اولین لینک داخل `body`، مقصد `#main`؛ تا زمان فوکوس پشت صفحه پنهان است و با فوکوس وارد دید می‌شود |
| سربرگ | `.site-header`، `.brand`، `.brand__mark`، `.brand__sub` | چسبان با `z-sticky`؛ نشان SVG با کلاس‌های `mark-tile`/`mark-arch`/`mark-dot` |
| ناوبری | `.nav-toggle`، `.site-nav`، `.site-nav__list`، `.site-nav__link` | دسکتاپ: ردیف لینک‌ها؛ ≤ ۸۹۹px با `.js`: دکمهٔ «فهرست» با `aria-expanded` و `aria-controls="site-nav"`؛ `Escape` می‌بندد و فوکوس برمی‌گردد؛ کلیک لینک می‌بندد |
| دکمه‌ها | `.btn` + `--primary` / `--secondary` / `--ghost` / `--icon`؛ `:disabled` | حداقل ارتفاع ۲٫۸۷۵rem؛ حالت غیرفعال واقعی با `disabled`؛ دکمهٔ آیکونی `aria-label` دارد |
| نشانه‌ها | `.tag` + `--primary` / `--accent` / `--outline` | برچسب‌های گرد برای وضعیت و دسته‌بندی |
| اعلان | `.callout` + `__icon` / `__title` / `__text` | نوار کناری لاجورد و آیکون اطلاعات |
| تیتر بخش | `.section__head` + `__index` / `__title` / `__lead`؛ `.eyebrow` + `__dot` | شمارهٔ بخش (تزئینی، `aria-hidden`) + برچسب + تیتر + لید |
| قهرمان | `.hero`، `.hero__grid`، `.hero__meta`، `.hero__visual`، `.specimen` | دو ستونه در دسکتاپ، تک‌ستونه زیر ۹۸۰px؛ نمونهٔ قلم تزئینی (`aria-hidden`) |
| تب‌ها | `.tabs`، `.tabs__list[role="tablist"]`، `.tabs__tab`، `.tabs__panel` | ARIA کامل؛ فوکوس چرخشی؛ در RTL: `ArrowLeft` تب بعدی، `ArrowRight` تب قبلی، `Home`/`End`؛ پنل فعال `hidden` ندارد |
| آکاردئون | `.accordion`، `.accordion__item` (`<details name="faq">`)، `summary`، `.accordion__body` | بومی و بدون JS؛ باز بودن اولی با `open`؛ نشانگر `+` با rotate |
| فرم | `.form-grid`، `.field`، `.field__label`، `.field__control`، `.field__hint`، `.field__error`، `.form__status` | `novalidate` + اعتبارسنجی JS؛ خطا `hidden` + `aria-invalid="true"` + `aria-describedby`؛ پیام موفقیت در `role="status"` |
| پایه‌ها | `.swatch*`، `.type-spec`/`.type-row*`، `.token-grid`/`.token-card`، `.space-*`، `.radius-tile--*`، `.shadow-tile--*` | نمایش زندهٔ توکن‌ها در برگه |
| کارت‌ها | `.card-grid`، `.card`، `.card__cover`، `.card__body`، `.card__meta`، `.card__title`، `.card__text`، `.card__specs`، `.card__link` | جلد تصویری SVG درون‌خطی با کلاس‌های `art-fill-*`؛ کل کارت با لینک انتهایی به راهنمای المنتور |
| نوار تیره | `.section--ink`، `.note-grid`، `.eyebrow--on-ink`، `.step-list`، `.step-list__num`، `.spec-panel`، `.spec-list` | یادداشت معماری المنتور؛ بازنویسی `--color-focus` به کهربایی |
| گیت‌ها | `.gate-grid`، `.gate-card`، `.gate-card__letter`، `.gate-card__sub`، `.quality-note` | کارت‌های A–F با حرف لاتین `dir="ltr"` و توضیح فارسی |
| پابرگ | `.site-footer`، `.site-footer__inner`، `.site-footer__brand`، `.site-footer__nav`، `.site-footer__copy` | ناوبری پایانی با `aria-label` |

## ۷) قواعد حرکت و تعامل

- فقط `transform`، `opacity`، `background-color`، `border-color`، `color` و `box-shadow` انیمیت می‌شوند؛ چیدمان جابه‌جا نمی‌شود.
- `data-reveal` فقط وقتی `.js` روی `<html>` باشد پنهان است (بدون JS همه‌چیز دیده می‌شود). با `prefers-reduced-motion: reduce` یا نبود `IntersectionObserver` همهٔ عناصر فوراً نمایان‌اند.
- `scroll-behavior: smooth` فقط در حالت عادی؛ در کاهش حرکت `auto`.
- فوکوس: `:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 2px; }`؛ ورودی‌ها `outline-offset: 0` با تغییر هم‌زمان مرز.
- هیچ کنترل فوکوس‌پذیری زیر ۲۴×۲۴ پیکسل نیست (دکمه‌ها ۴۴–۴۶px، لینک‌های ناوبری ۴۴px، ورودی‌ها ۴۸px، `summary` ۴۸px).

## ۸) دسترس‌پذیری (WCAG 2.2 AA)

- ساختار: یک `main`، `header`/`nav[aria-label]`/`footer`، یک `h1`، سلسله‌مراتب بدون پرش، لنگرهای معتبر.
- SVGهای درون‌خطی تزئینی `aria-hidden="true"` و `focusable="false"`؛ تصاویر معنادار `alt` (در این برگه `<img>` وجود ندارد و همهٔ هنرها SVG درون‌خطی‌اند).
- دکمه‌ها `type` صریح؛ آیکون‌ها `aria-hidden`؛ دکمهٔ آیکونی `aria-label`.
- کنتراست: جدول کامل ۳۸ جفت در `DESIGN_QA.md`.
- کیبورد: ترتیب DOM طبیعی، بدون `tabindex` مثبت؛ `main` با `tabindex="-1"` مقصد پرش است.
- فرم: `label for` برای همهٔ کنترل‌ها؛ فیلدهای اختیاری/الزامی مشخص؛ خطاها کنار فیلد و متصل با `aria-describedby`؛ فوکوس روی اولین فیلد نامعتبر؛ ناحیهٔ وضعیت زنده `role="status"`.

## ۹) قواعد افزودن/تغییر توکن

1. آیا مقدار جدید واقعاً لازم است؟ اگر بله، نام معنایی (نه ظاهری) انتخاب کنید (مثل `--color-danger-soft`).
2. کنتراست جفت‌های مصرفی را محاسبه و ثبت کنید.
3. آن را در `tokens.css` تعریف و در همان تغییر حداقل یک بار مصرف کنید (وگرنه `DS-unused-token`).
4. `design-system-audit.mjs` و `design-audit.mjs` را اجرا کنید: ۰ خطا، ۰ هشدار.
5. جدول‌های همین سند و `CHANGELOG.md`/`DECISIONS.md` را هم‌خوان کنید.
