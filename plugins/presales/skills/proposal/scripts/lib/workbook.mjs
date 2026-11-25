// The second price source: the CES Ballpark Estimator v2 workbook an agentic
// lead fills beside its estimate. An agentic estimate carries no price, so the
// workbook's own Project Roll-up figures are quoted instead — read from the
// cached values a recalculation left behind, never recomputed here.
// Dependency-free: an xlsx is a zip of XML parts, and node:zlib inflates them.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const SHEET = 'Project Roll-up';
const CELLS = { presentLow: 'C56', presentHigh: 'D56', singleNumber: 'C57' };
const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;

function centralDirectory(buf) {
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (buf.readUInt32LE(i) === EOCD) return { count: buf.readUInt16LE(i + 10), offset: buf.readUInt32LE(i + 16) };
  }
  throw new Error('not an xlsx (no zip directory found)');
}

// Map every part name to its decompressed text, walking the central directory.
function unzip(buf) {
  const { count, offset } = centralDirectory(buf);
  const parts = new Map();
  let p = offset;
  for (let n = 0; n < count && buf.readUInt32LE(p) === CENTRAL; n += 1) {
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const skip = nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const local = buf.readUInt32LE(p + 42);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    parts.set(name, (method === 8 ? inflateRawSync(raw) : raw).toString('utf8'));
    p += 46 + skip;
  }
  return parts;
}

function sheetPart(parts, name) {
  const sheet = new RegExp(`<sheet\\b[^>]*name="${name}"[^>]*>`).exec(parts.get('xl/workbook.xml') ?? '');
  const rid = sheet && /r:id="([^"]+)"/.exec(sheet[0]);
  if (!rid) throw new Error(`workbook has no "${name}" sheet`);
  const rel = new RegExp(`<Relationship\\b[^>]*Id="${rid[1]}"[^>]*>`).exec(parts.get('xl/_rels/workbook.xml.rels') ?? '');
  const target = rel && /Target="([^"]+)"/.exec(rel[0])[1];
  return parts.get(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
}

// Shared strings in order, so a cell with t="s" can be read as text.
function sharedStrings(parts) {
  const xml = parts.get('xl/sharedStrings.xml') ?? '';
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((t) => t[1]).join('')
    .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'"));
}

// Every cached cell value of one sheet: ref -> number or text.
export function sheetCells(path, name) {
  const parts = unzip(readFileSync(path));
  const strings = sharedStrings(parts);
  const cells = new Map();
  for (const m of sheetPart(parts, name).matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = /\br="([A-Z]+\d+)"/.exec(m[1])?.[1];
    const type = /\bt="([^"]+)"/.exec(m[1])?.[1];
    const v = m[2] && (/<v>([^<]*)<\/v>/.exec(m[2])?.[1] ?? /<t[^>]*>([^<]*)<\/t>/.exec(m[2])?.[1]);
    if (ref && v !== undefined && v !== null) cells.set(ref, type === 's' ? strings[Number(v)] : type === 'str' || type === 'inlineStr' ? v : Number(v));
  }
  return cells;
}

function cachedNumber(xml, ref) {
  const cell = new RegExp(`<c\\b[^>]*\\br="${ref}"[^>]*(?:/>|>([\\s\\S]*?)</c>)`).exec(xml);
  const v = cell?.[1] && /<v>([^<]*)<\/v>/.exec(cell[1]);
  const n = v ? Number(v[1]) : NaN;
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${SHEET}!${ref} has no cached value — recalculate the workbook (LibreOffice) before quoting it`);
  }
  return Math.round(n);
}

export function readWorkbookPrice(path) {
  const buf = readFileSync(path);
  if (buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) throw new Error(`not an xlsx: ${path}`);
  const xml = sheetPart(unzip(buf), SHEET);
  return Object.fromEntries(Object.entries(CELLS).map(([key, ref]) => [key, cachedNumber(xml, ref)]));
}
