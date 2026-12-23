// Static checks on the source files (no browser, no database):
//  1. a function that a file calls but never imports or defines (it would crash only when that code runs);
//  2. no import loop through the game reader (src/data/games.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(n)) files.push(p);
  }
})(SRC);

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const text = new Map(files.map((f) => [f, strip(readFileSync(f, 'utf8'))]));

// Names the data layer and utils export: the ones a screen can forget to import.
const exported = new Set();
for (const [f, s] of text) {
  if (!/[\\/]src[\\/](data|utils)[\\/]/.test(f)) continue;
  for (const m of s.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+([A-Za-z_$][\w$]*)/g)) exported.add(m[1]);
}

test('every exported function a file calls is imported or defined there', () => {
  const problems = [];
  for (const [f, s] of text) {
    for (const name of exported) {
      if (name.length < 5 || !new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}\\s*\\(`).test(s)) continue;
      const declared = new RegExp(`(?:function|const|let|var|class)\\s+${name}\\b|[{,]\\s*${name}\\s*[,}]|\\bas\\s+${name}\\b`).test(s);
      const imported = new RegExp(`import[^;]*\\b${name}\\b[^;]*from`).test(s);
      if (!declared && !imported) problems.push(`${f.slice(SRC.length + 1)}: ${name}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('the game reader is not part of an import loop', () => {
  const graph = new Map();
  for (const [f, s] of text) {
    const deps = [];
    for (const m of s.matchAll(/(?:import|export)[^;]*?from\s+'(\.[^']+)'/g)) {
      const base = resolve(dirname(f), m[1]);
      const hit = [base, `${base}.js`, `${base}.jsx`, join(base, 'index.js')].find((c) => files.includes(c));
      if (hit) deps.push(hit);
    }
    graph.set(f, deps);
  }
  const reader = resolve(SRC, 'data/games.js');
  // Is the reader reachable from itself?
  const seen = new Set();
  const stack = [...graph.get(reader)];
  while (stack.length) {
    const n = stack.pop();
    if (n === reader) assert.fail('import loop through src/data/games.js');
    if (seen.has(n)) continue;
    seen.add(n);
    stack.push(...(graph.get(n) || []));
  }
});
