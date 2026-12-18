# مستندات پروژه

این پوشه پس از اجرای `node scripts/init-project.mjs` در مخزن خصوصی پروژه ساخته می‌شود و **منبع حقیقت مستندات همان پروژه** است. راهنمای چارچوب در `docs/` باقی می‌ماند؛ برای وضعیت، کارها، تصمیم‌ها، تغییرات و تحویل پروژه از همین پوشه استفاده کنید.

| فایل | کاربرد |
| --- | --- |
| `PROJECT_STATUS.md` | وضعیت واقعی پروژه، شواهد تأییدشده و موارد تأییدنشده/مسدود |
| `TASKS.md` | کارهای باز، در حال انجام، انجام‌شده و مسدود |
| `DECISIONS.md` | تصمیم‌های معماری و فرایندی پروژه (ADR) |
| `CHANGELOG.md` | تغییرات نسخه‌ها |
| `TEAM_SYNC.md` | لاگ نشست‌ها و هماهنگی نقش‌ها |
| `HANDOFF.md` | تحویل نشست و ورودی‌های لازم برای ادامه |

به‌روزرسانی خودکار رویدادها (در صورت نیاز):

```bash
node scripts/update-docs.mjs --type change --kind Added --summary "…"
node scripts/update-docs.mjs --type task --id T-01 --title "…" --status OPEN --evidence "…"
node scripts/update-docs.mjs --type decision --id ADR-001 --title "…" --context "…" --decision "…" --consequences "…" --evidence "…"
node scripts/update-docs.mjs --type session --summary "…" --next "…"
```

اطلاعات خام مشتری در `client-input/` می‌ماند؛ این پوشه فقط جمع‌بندی تأییدشده و تصمیم‌ها را نگه می‌دارد. قالب‌های اولیه در `templates/project-documents/` هستند.
