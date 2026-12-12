#!/usr/bin/env node
// Semantic versioning helpers for CI.
//
//   node scripts/version.mjs notes [version]  prints the CHANGELOG section for a version
//   node scripts/version.mjs check <base-ref> fails when app files changed since base-ref
//                                             but the version was not raised, or the
//                                             CHANGELOG has no section for it
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** Paths whose change ships something new to users, so needs a new version. */
const APP_PATHS = ['src/', 'public/', 'angular.json', 'ngsw-config.json', 'package-lock.json'];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const current = JSON.parse(readFileSync('package.json', 'utf8')).version;

function parse(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error(`Not a plain semantic version: ${v}`);
  return m.slice(1).map(Number);
}

function greater(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** The text under "## [version]" up to the next "## " heading, or null. */
function notes(version) {
  const lines = readFileSync('CHANGELOG.md', 'utf8').split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith('## '));
  const body = (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
  return body || null;
}

const [cmd, arg] = process.argv.slice(2);

if (cmd === 'notes') {
  const v = arg ?? current;
  const text = notes(v);
  if (!text) {
    console.error(`CHANGELOG.md has no notes for ${v}.`);
    process.exit(1);
  }
  console.log(text);
} else if (cmd === 'check') {
  if (!arg) throw new Error('Usage: version.mjs check <base-ref>');
  const changed = git('diff', '--name-only', `${arg}...HEAD`).split('\n').filter(Boolean);
  const appChanged = changed.filter((f) => APP_PATHS.some((p) => f === p || f.startsWith(p)));
  const base = JSON.parse(git('show', `${arg}:package.json`)).version;
  parse(current);
  if (appChanged.length === 0) {
    console.log(`No app files changed; version stays ${current}.`);
  } else if (!greater(current, base)) {
    console.error(
      `App files changed (${appChanged.slice(0, 5).join(', ')}${appChanged.length > 5 ? ', …' : ''}),` +
        ` but package.json is still ${current}. Raise it above ${base}:` +
        ` minor for a new feature, patch for a fix (npm version minor|patch --no-git-tag-version).`,
    );
    process.exit(1);
  } else if (!notes(current)) {
    console.error(`Version is ${current}, but CHANGELOG.md has no "## [${current}]" section.`);
    process.exit(1);
  } else {
    console.log(`Version ${base} → ${current}, with changelog notes.`);
  }
} else {
  console.error('Usage: version.mjs notes [version] | check <base-ref>');
  process.exit(2);
}
