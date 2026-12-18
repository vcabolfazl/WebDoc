#!/usr/bin/env node
// Adaptive startup: materialize blank templates safely, discover client input, inspect environment,
// check git/GitHub sync, select only needed questions, and write a concise readiness report.
import path from 'node:path';
import { parseArgs, resolveRoot } from './lib/framework.mjs';
import { discoverClientInput, writeAssetIndex } from './lib/discovery.mjs';
import {
  buildReadiness,
  renderReadinessMarkdown,
  writeReadinessReport,
} from './lib/readiness.mjs';

function fail(message, code = 1) {
  console.error(`[onboard] ${message}`);
  process.exit(code);
}

const args = parseArgs();
const root = resolveRoot(args.root);
if (args.help) {
  console.log(`Usage: node scripts/onboard.mjs [--json] [--offline] [--no-write] [--no-templates] [--root DIR]

Startup onboarding flow:
1. Copy blank intake templates into client-input/ without overwriting existing files.
2. Create/load client-input/project-profile.json and select only applicable questionnaire questions.
3. Discover/index client-input files (originals never modified) and refresh workspace/asset-index.*.
4. Inspect git state; fetch and fast-forward only when safe (skip with --offline).
5. Verify local environment tools and QA/skills availability; never downloads/installs.
6. Write workspace/readiness-report.json and workspace/readiness-report.md.

Readiness values: READY | READY WITH ASSUMPTIONS | BLOCKED.
Exit codes: 0 ready or ready with assumptions; 2 blocked (critical/mandatory questions unanswered,
client files present in public-master mode, etc.); 1 error.

Options:
  --offline        Skip any GitHub/git fetch (status stays NOT VERIFIED).
  --no-write       Do not write workspace reports or asset index.
  --no-templates   Do not materialize missing blank templates.
  --json           Print the full machine-readable report.
  --root DIR       Repository root (default: current framework checkout).
  --help           Show this help.`);
  process.exit(0);
}

try {
  const report = buildReadiness(root, {
    offline: Boolean(args.offline),
    noTemplates: Boolean(args['no-templates']),
  });

  let assetIndex = null;
  if (!args['no-write']) {
    const discovery = discoverClientInput(root);
    assetIndex = writeAssetIndex(root, discovery);
    report.assetIndex = assetIndex;
    if (report.clientInput?.assetIndex) {
      report.clientInput.assetIndex.upToDate = true;
    }
    report.written = writeReadinessReport(root, report);
  }

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(renderReadinessMarkdown(report));
    if (report.written) {
      console.log(`گزارش‌ها: \`${report.written.markdown}\` و \`${report.written.json}\``);
    }
  }
  process.exit(report.exitCode === 2 ? 2 : 0);
} catch (err) {
  fail(err.message);
}
