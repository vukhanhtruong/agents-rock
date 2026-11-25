// Icon symbols for the architecture figures. Neutral icons are Lucide glyphs
// (lucide-static, ISC licence) drawn white on a family tile. AWS icons are the
// official AWS Architecture Icons (aws-icons package), used as published:
// "aws:<Name>" is a service icon, "aws-res:<Name>" a resource icon, and group
// badges come from the architecture-group set. Both packages live in the
// pinned tool folder (references/build.md), never in the repo.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const AWS_SETS = { 'aws:': 'architecture-service', 'aws-res:': 'resource', 'aws-group:': 'architecture-group' };

export const isAwsIcon = (name) => /^aws(?:-res|-group)?:/.test(String(name));
export const symbolId = (name) => `i-${String(name).replace(/[^A-Za-z0-9-]/g, '_')}`;

function iconFile(name, toolDir) {
  const prefix = Object.keys(AWS_SETS).find((p) => name.startsWith(p));
  if (prefix) return join(toolDir, 'node_modules/aws-icons/icons', AWS_SETS[prefix], `${name.slice(prefix.length)}.svg`);
  return join(toolDir, 'node_modules/lucide-static/icons', `${name}.svg`);
}

function symbol(name, toolDir) {
  const file = iconFile(name, toolDir);
  if (!existsSync(file)) throw new Error(`diagram icon "${name}" not found (${file})`);
  const src = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<title>[\s\S]*?<\/title>/g, '');
  const m = /<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/.exec(src);
  if (isAwsIcon(name)) return `<symbol id="${symbolId(name)}" viewBox="${m[1]}">${m[2].trim()}</symbol>`;
  return `<symbol id="${symbolId(name)}" viewBox="${m[1]}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${m[2].trim()}</symbol>`;
}

export const symbols = (names, toolDir) => [...new Set(names)].sort().map((n) => symbol(n, toolDir)).join('');
