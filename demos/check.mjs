// Structural check for one demo file: node demos/check.mjs demos/NAME.js
// Fails on contract violations; prints warnings for drawings that probably leave the 640-wide canvas.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const file = process.argv[2];
if (!file) { console.error('usage: node demos/check.mjs demos/NAME.js'); process.exit(2); }
const here = path.dirname(new URL(import.meta.url).pathname);
const document = { readyState: 'loading', addEventListener() {}, querySelectorAll: () => [] };
const context = vm.createContext({ document, console });
context.window = context;
vm.runInContext(fs.readFileSync(path.join(here, '..', 'demo.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });

const errors = [];
const warnings = [];
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, 'x');
const entries = Object.entries(context.Demo.registry);
if (entries.length === 0) errors.push('no demo registered');

for (const [id, def] of entries) {
  const fail = (message) => errors.push(`${id}: ${message}`);
  const warn = (message) => warnings.push(`${id}: ${message}`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail('id must be kebab-case');
  if (typeof def.title !== 'string' || def.title.length < 8 || def.title.length > 70) fail('title must be 8 to 70 characters');
  const height = def.height || 220;
  if (height < 120 || height > 420) fail('height must be between 120 and 420');
  if (!Array.isArray(def.steps) || def.steps.length < 4 || def.steps.length > 14) { fail('needs 4 to 14 steps'); continue; }
  const source = typeof def.code === 'string' ? def.code.split('\n') : null;
  if (!source) fail('code is missing');
  else {
    if (typeof def.lang !== 'string' || !def.lang) fail('lang is missing');
    if (source.length < 3 || source.length > 24) fail(`code has ${source.length} lines, expected 3 to 24`);
    source.forEach((text, n) => {
      if (text.length > 62) fail(`code line ${n + 1} has ${text.length} characters, limit 62`);
      if (/\t/.test(text)) fail(`code line ${n + 1} contains a tab`);
      if (/[^\x00-\x7F→≤≥≠×−…]/.test(text)) warn(`code line ${n + 1} has non-ASCII text: code and comments are English`);
    });
    const marked = def.steps.filter((step) => context.Demo.linesOf(step).length).length;
    if (marked * 2 < def.steps.length) fail(`only ${marked} of ${def.steps.length} steps mark a code line`);
    const used = new Set(def.steps.flatMap((step) => context.Demo.linesOf(step)));
    if (used.size < 2) fail('steps mark fewer than 2 distinct code lines');
  }
  def.steps.forEach((step, index) => {
    const at = `step ${index + 1}`;
    if (typeof step.caption !== 'string' || typeof step.svg !== 'string') { fail(`${at}: caption and svg must be strings`); return; }
    for (const n of context.Demo.linesOf(step)) {
      if (!Number.isInteger(n) || !source || n < 1 || n > source.length) fail(`${at}: line ${n} is not a line of the code`);
      else if (!source[n - 1].trim()) fail(`${at}: line ${n} of the code is blank`);
    }
    const words = plain(step.caption).length;
    if (words < 20 || words > 300) fail(`${at}: caption has ${words} characters, expected 20 to 300`);
    if (/<script|\son\w+=|javascript:/i.test(step.svg + step.caption)) fail(`${at}: scripts and event attributes are not allowed`);
    if (/\sstyle=/.test(step.svg)) fail(`${at}: no inline style, use the d-* classes`);
    for (const match of step.svg.matchAll(/\s(fill|stroke)="([^"]*)"/g)) {
      if (match[2] !== 'none') fail(`${at}: ${match[1]}="${match[2]}" is hard-coded, use the d-* classes`);
    }
    for (const tag of ['text', 'g']) {
      const open = (step.svg.match(new RegExp(`<${tag}[\\s>]`, 'g')) || []).length;
      const close = (step.svg.match(new RegExp(`</${tag}>`, 'g')) || []).length;
      if (open !== close) fail(`${at}: unbalanced <${tag}>`);
    }
    for (const match of step.svg.matchAll(/\s(x|x1|x2|cx)="(-?[\d.]+)"/g)) {
      if (Number(match[2]) < -2 || Number(match[2]) > 642) warn(`${at}: ${match[1]}=${match[2]} is outside the 640-wide canvas`);
    }
    for (const match of step.svg.matchAll(/\s(y|y1|y2|cy)="(-?[\d.]+)"/g)) {
      if (Number(match[2]) < -2 || Number(match[2]) > height + 2) warn(`${at}: ${match[1]}=${match[2]} is outside the canvas height ${height}`);
    }
    for (const match of step.svg.matchAll(/<rect[^>]*\sx="(-?[\d.]+)"[^>]*\swidth="([\d.]+)"/g)) {
      if (Number(match[1]) + Number(match[2]) > 642) warn(`${at}: a box ends at x=${Number(match[1]) + Number(match[2])}`);
    }
    // Rough text-width estimate: 7.5 units per character at 15px, 6.2 at 12px, 8 for monospace.
    for (const match of step.svg.matchAll(/<text class="([^"]*)" x="(-?[\d.]+)" y="[^"]*">([^<]*)<\/text>/g)) {
      const [, cls, x, content] = match;
      const text = content.replace(/&[a-z]+;/g, 'x');
      const unit = cls.includes('mono') ? 8 : cls.includes('small') ? 6.2 : 7.5;
      const width = text.length * unit;
      const left = cls.includes('left') ? Number(x) : cls.includes('right') ? Number(x) - width : Number(x) - width / 2;
      if (left < -4 || left + width > 644) warn(`${at}: text "${text}" probably overflows (x from ${Math.round(left)} to ${Math.round(left + width)})`);
    }
  });
}

for (const warning of warnings) console.log('warning ' + warning);
for (const error of errors) console.log('ERROR ' + error);
console.log(`${entries.length} demo(s), ${entries.reduce((sum, [, def]) => sum + (def.steps?.length || 0), 0)} steps, ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
