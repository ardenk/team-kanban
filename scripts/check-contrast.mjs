#!/usr/bin/env node
// Checks the semantic colour tokens in src/styles/tokens.css against WCAG 2.2 AA, in light and dark:
//   text pairs        >= 4.5:1  (1.4.3)
//   non-text pairs    >= 3:1    (1.4.11: control borders, focus indicator, selected-state edges)
// Run: npm run check:contrast   (also runs as part of `npm run build`)
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const vars = {};
for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].replace(/\/\*.*?\*\//g, '').trim();

function splitTop(s) {
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
  }
  parts.push(cur.trim());
  return parts;
}

// Resolve a token to a plain colour string for the given scheme.
function resolve(value, scheme) {
  let v = value.trim();
  for (let guard = 0; guard < 20; guard++) {
    const ref = v.match(/^var\((--[\w-]+)\)$/);
    if (ref) { v = vars[ref[1]]; if (v === undefined) throw new Error(`Unknown token ${ref[1]}`); v = v.trim(); continue; }
    const ld = v.match(/^light-dark\((.*)\)$/s);
    if (ld) { const [l, d] = splitTop(ld[1]); v = (scheme === 'light' ? l : d).trim(); continue; }
    break;
  }
  return v;
}

function parse(c) {
  let m = c.match(/^#([0-9a-f]{6})$/i);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16), a: 1 };
  m = c.match(/^#([0-9a-f]{3})$/i);
  if (m) return { r: parseInt(m[1][0] + m[1][0], 16), g: parseInt(m[1][1] + m[1][1], 16), b: parseInt(m[1][2] + m[1][2], 16), a: 1 };
  m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) { const [r, g, b, a = '1'] = m[1].split(',').map((x) => x.trim()); return { r: +r, g: +g, b: +b, a: +a }; }
  throw new Error(`Can't parse colour "${c}"`);
}

const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = ({ r, g, b }) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [foreground token, background token, note]. Translucent colours are composited over the page surface.
const TEXT = [
  ['text', 'bg-app'], ['text', 'bg-subtle'], ['text', 'surface'], ['text', 'surface-hover'],
  ['text-muted', 'bg-app'], ['text-muted', 'bg-subtle'], ['text-muted', 'surface'], ['text-muted', 'surface-hover'], ['text-muted', 'focus-fill'],
  ['brand', 'surface'], ['brand', 'bg-app'], ['brand', 'bg-subtle'], ['brand-hover', 'surface'], ['brand-hover', 'bg-subtle'],
  ['on-brand', 'brand-tile'], ['on-action', 'action'], ['on-action', 'action-hover'], ['on-danger', 'danger'],
  ['danger', 'surface'], ['danger', 'bg-app'], ['danger', 'bg-subtle'], ['danger', 'danger-subtle'],
  ['success', 'surface'], ['success', 'bg-app'], ['success', 'bg-subtle'],
  ['on-avatar', 'avatar'],
  ['priority-high-fg', 'priority-high-bg'], ['priority-medium-fg', 'priority-medium-bg'], ['priority-low-fg', 'priority-low-bg'],
];
const NON_TEXT = [
  ['border-control', 'surface'], ['border-control', 'bg-app'], ['border-control', 'bg-subtle'], ['border-control', 'surface-hover'],
  ['focus-ring', 'surface'], ['focus-ring', 'bg-app'], ['focus-ring', 'bg-subtle'],
  ['danger', 'surface'], ['action', 'surface'], ['action', 'bg-app'],
];

let failures = 0;
for (const scheme of ['light', 'dark']) {
  const color = (t) => parse(resolve(vars[`--color-${t}`] ?? (() => { throw new Error(`Missing --color-${t}`); })(), scheme));
  const page = color('surface');
  for (const [kind, min, pairs] of [['text', 4.5, TEXT], ['non-text', 3, NON_TEXT]]) {
    for (const [fg, bg] of pairs) {
      const b = over(color(bg), page);
      const r = ratio(over(color(fg), b), b);
      const ok = r >= min;
      if (!ok) failures++;
      if (!ok || process.argv.includes('--verbose')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${scheme.padEnd(5)} ${kind.padEnd(8)} ${fg} on ${bg}: ${r.toFixed(2)} (need ${min})`);
    }
  }
}
if (failures) { console.error(`\n${failures} contrast check(s) failed.`); process.exit(1); }
console.log('Colour tokens meet WCAG 2.2 AA contrast (text 4.5:1, non-text 3:1) in light and dark.');
