# Client Input Folder

This folder is the single place for **project-specific client information and assets** of the current project: briefs, brand materials, content, visual assets, references, functional requirements, technical information, SEO/performance requirements, feedback, and approvals.

## Public master vs. private project

| Repository mode | `client-input/` contents |
| --- | --- |
| `public-master` (this public framework repo) | **Ignored by git.** Only `README.md`, `.gitignore`, and directory `.gitkeep` markers are tracked. Never force-add client files here. |
| `private-project` (a client project created by `scripts/init-project.mjs`) | Authorized client documents may be tracked inside the **private** repository, still excluding credentials and secrets. |

Mode is recorded in the root `.framework-mode` file and enforced by `scripts/check-secrets.mjs` and `scripts/sync.mjs`.

## Default structure

```text
client-input/
├── README.md
├── .gitignore
├── project-profile.json              # machine-readable answers (created by scripts/onboard.mjs)
├── 00-PROJECT-BRIEF/
│   └── project-brief.md
├── 01-BRAND-IDENTITY/
│   ├── brand-guidelines.md
│   ├── logo/
│   ├── colors/
│   └── fonts/
├── 02-CONTENT/
│   ├── website-copy/
│   ├── products/
│   ├── services/
│   ├── articles/
│   └── documents/
├── 03-VISUAL-ASSETS/
│   ├── images/
│   ├── videos/
│   ├── icons/
│   ├── illustrations/
│   └── screenshots/
├── 04-DESIGN-REFERENCES/
│   ├── reference-websites.md
│   ├── screenshots/
│   └── inspiration/
├── 05-FUNCTIONAL-REQUIREMENTS/
│   └── functionality.md
├── 06-TECHNICAL-INFORMATION/
│   └── technical-environment.md
├── 07-SEO-AND-PERFORMANCE/
│   └── requirements.md
├── 08-CLIENT-FEEDBACK/
│   ├── feedback.md
│   └── approvals.md
└── 09-ADDITIONAL-FILES/
```

Empty directories are kept in git with `.gitkeep`. Generic blank templates live in [`templates/client-intake/`](../templates/client-intake/README.md); `scripts/onboard.mjs` copies them here **without overwriting existing files**.

## Rules

1. Inspect this folder before every major design task (`node scripts/discover.mjs` indexes it).
2. Client-provided facts outrank assumptions, research, and agent suggestions; record which is which.
3. Preserve original files; never silently overwrite source documents.
4. Never store passwords, API keys, private keys, database dumps, or access tokens here. Use an approved secret manager or environment variables.
5. Do not commit real client material to the public master repository. For real client projects, create a separate **private** GitHub repository from the master template (see [`docs/GITHUB_SYNC.md`](../docs/GITHUB_SYNC.md)).
6. Use fictional sample data in public examples (`examples/sample-project/`).

See [`docs/CLIENT_INPUT.md`](../docs/CLIENT_INPUT.md) for the full policy and [`docs/ONBOARDING.md`](../docs/ONBOARDING.md) for the discovery process.
