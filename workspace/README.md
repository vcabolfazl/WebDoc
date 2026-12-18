# Workspace

Generated operational artifacts live here: discovery/readiness reports, client-input asset indexes, and local scratch output. **Original client files are never stored here** — they belong in [`client-input/`](../client-input/README.md).

## Visibility by repository mode

| Mode | `workspace/` behavior |
| --- | --- |
| `public-master` (this public framework repository) | **Ignored by git** (except this README, `.gitignore`, `.gitkeep`). Reports stay local and are never published. |
| `private-project` (created by `scripts/init-project.mjs`) | Generated reports/indexes can be committed to the private project repository; `_tmp/` and `cache/` stay ignored. |

## Files typically generated here

| File | Producer | Purpose |
| --- | --- | --- |
| `asset-index.json` / `asset-index.md` | `node scripts/discover.mjs` | Index and short text extract of `client-input/` assets |
| `readiness-report.json` / `readiness-report.md` | `node scripts/onboard.mjs` | Startup inspection, readiness, risks, next questions |
| `_tmp/` | any local script | Disposable files; ignored in every mode |

The mode is stored in [`.framework-mode`](../.framework-mode) and checked by `scripts/check-secrets.mjs` and `scripts/sync.mjs`.
