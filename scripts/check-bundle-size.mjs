#!/usr/bin/env node
// Page-speed budget: the JavaScript and CSS the browser must fetch before first render
// (the entry script, its modulepreloaded chunks, and the stylesheet), gzipped.
// Lazy chunks (pages, dialogs) are not counted. Run after `vite build`; part of `npm run build`.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_JS_KB = 150; // measured 135 KB when set; raise deliberately, not by accident
const BUDGET_CSS_KB = 8; //  measured ~4 KB

const dist = new URL('../dist/', import.meta.url);
const html = readFileSync(new URL('index.html', dist), 'utf8');
const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);

let js = 0, css = 0;
for (const f of files) {
  const size = gzipSync(readFileSync(new URL(f.slice(1), dist))).length;
  if (f.endsWith('.js')) js += size; else css += size;
}
const kb = (n) => (n / 1024).toFixed(1);
console.log(`Initial load (gzip): JS ${kb(js)} KB / ${BUDGET_JS_KB} KB, CSS ${kb(css)} KB / ${BUDGET_CSS_KB} KB`);
if (js > BUDGET_JS_KB * 1024 || css > BUDGET_CSS_KB * 1024) {
  console.error('Over budget. Lazy-load something, or raise the budget in scripts/check-bundle-size.mjs on purpose.');
  process.exit(1);
}
