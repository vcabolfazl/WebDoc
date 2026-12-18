#!/usr/bin/env node
// Discover and index client-input files without modifying originals.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, resolveRoot } from './lib/framework.mjs';
import {
  discoverClientInput,
  renderAssetIndexMarkdown,
  writeAssetIndex,
} from './lib/discovery.mjs';

function fail(message, code = 1) {
  console.error(`[discover] ${message}`);
  process.exit(code);
}

const args = parseArgs();
const root = resolveRoot(args.root);
if (args.help) {
  console.log(`Usage: node scripts/discover.mjs [--json] [--no-write] [--out DIR] [--root DIR]

Scans client-input/ recursively, classifies assets, extracts short text summaries from supported
text formats, and writes workspace/asset-index.json and workspace/asset-index.md.
Original files are never modified. Binary/Office/PDF files are indexed but flagged for manual review.

Exit codes: 0 scanned; 1 error.`);
  process.exit(0);
}

try {
  const report = discoverClientInput(root);
  if (!args['no-write']) {
    const written = writeAssetIndex(root, report, typeof args.out === 'string' ? args.out : undefined);
    report.assetIndexPath = written.assetIndexPath;
    report.markdownPath = written.markdownPath;
  }
  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else if (!args.quiet) {
    console.log(renderAssetIndexMarkdown(report));
    if (report.assetIndexPath) {
      console.log(`\nگزارش‌ها: \`${report.assetIndexPath}\` و \`${report.markdownPath}\``);
    }
  }
} catch (err) {
  fail(err.message);
}
