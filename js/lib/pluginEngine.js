/**
 * 从 www/js/plugins 提取/回写玩家可见 UI 字符串
 */
const fs = require('fs');
const path = require('path');

const STRING_RE = /(["'])((?:\\.|(?!\1).)*)\1/g;

const UI_LINE_RE =
  /addCommand\s*\(|drawText\s*\(|setWText\s*\(|helpWindowText|return\s+["']|(?:^|\s)(?:var\s+)?txt\s*[+=]=?\s*["']|txt\s*\+=\s*["']/;

const SKIP_STRINGS = new Set([
  'C ',
  'x',
  'R',
  'G',
  'B',
  'center',
  'left',
  'right',
  'New',
]);

const SKIP_PREFIXES = [
  'zBtn',
  'x-',
  '0',
  'Scene_',
  './',
  '../',
  'http',
];

function unescapeJsString(body) {
  return body
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

function escapeJsString(text, quote) {
  let s = text
    .replace(/\\/g, '\\\\')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
  if (quote === '"') s = s.replace(/"/g, '\\"');
  else s = s.replace(/'/g, "\\'");
  return s;
}

function detectKind(line, index) {
  const head = line.slice(0, index);
  if (/addCommand\s*\(\s*$/.test(head) || /addCommand\s*\(\s*["']/.test(line.slice(0, index + 12))) {
    if (head.includes('addCommand')) return 'addCommand';
  }
  if (head.includes('addCommand')) return 'addCommand';
  if (head.includes('drawText')) return 'drawText';
  if (head.includes('setWText')) return 'setWText';
  if (/return\s*$/.test(head.trim()) || head.includes('return ')) return 'return';
  if (head.includes('txt +=') || head.includes('txt=') || head.includes('var txt')) return 'text';
  return 'literal';
}

function isPluginUiString(text, line, kind) {
  if (!text || !text.trim()) return false;
  if (SKIP_STRINGS.has(text)) return false;
  if (kind === 'symbol') return false;
  if (text.length === 1 && !/[A-Za-z]/.test(text)) return false;
  if (/^[\d\s./+|\\[\]←→]+$/.test(text)) return false;
  for (const p of SKIP_PREFIXES) {
    if (text.startsWith(p)) return false;
  }
  if (/\.(png|jpg|ogg|m4a|rpgmvp|rpgmvm)/i.test(text)) return false;
  if (/^\$game[A-Za-z]/.test(text)) return false;
  if (/^Num\([+\-*/.]+\)$/.test(text)) return false;
  if (/^(PgUp|PgDn)$/.test(text)) return false;
  if (text === 'Change ' || text.startsWith(' for ') || /^Reset /.test(text)) return false;
  if (!/[A-Za-z]/.test(text) && !text.startsWith('(') && !text.startsWith('>')) return false;
  if (/^[^A-Za-z]*$/.test(text) && !text.includes('←')) return false;
  return true;
}

function isCommentOnlyLine(line) {
  return /^\s*\/\//.test(line);
}

function pushEntry(entries, lineCounts, lineNo, source, col, quote, kind) {
  const idx = lineCounts[lineNo] || 0;
  lineCounts[lineNo] = idx + 1;
  entries[`L${lineNo}#${idx}`] = {
    source,
    target: '',
    line: lineNo,
    col,
    quote,
    kind,
    tier: 'ui',
    reason: 'plugin-ui',
    type: 'pluginString',
  };
}

function extractPluginFile(fileName, content) {
  const lines = content.split(/\r?\n/);
  const entries = {};
  const lineCounts = {};

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const line = lines[i];
    if (isCommentOnlyLine(line)) continue;

    if (line.includes('addCommand')) {
      const m = line.match(/addCommand\s*\(\s*(["'])((?:\\.|(?!\1).)*)\1/);
      if (m) {
        const source = unescapeJsString(m[2]);
        if (isPluginUiString(source, line, 'addCommand')) {
          const col = line.indexOf(m[1], line.indexOf('addCommand'));
          pushEntry(entries, lineCounts, lineNo, source, col, m[1], 'addCommand');
        }
      }
      continue;
    }

    const uiLine =
      /drawText\s*\(|setWText\s*\(|helpWindowText|return\s+["']|(?:^|\s)(?:var\s+)?txt\s*[+=]=?\s*["']|txt\s*\+=\s*["']/.test(
        line
      );
    if (!uiLine) continue;

    STRING_RE.lastIndex = 0;
    let m;
    while ((m = STRING_RE.exec(line)) !== null) {
      const source = unescapeJsString(m[2]);
      const kind = detectKind(line, m.index);
      if (!isPluginUiString(source, line, kind)) continue;
      pushEntry(entries, lineCounts, lineNo, source, m.index, m[1], kind);
    }
  }

  return { fileName, entries };
}

function applyPluginFile(content, entries) {
  const lines = content.split(/\r?\n/);
  let applied = 0;

  const byLine = {};
  for (const entry of Object.values(entries)) {
    if (!entry.target || !String(entry.target).trim()) continue;
    if (entry.target === entry.source) continue;
    const ln = entry.line;
    if (!byLine[ln]) byLine[ln] = [];
    byLine[ln].push(entry);
  }

  for (const [lineNoStr, list] of Object.entries(byLine)) {
    const lineNo = Number(lineNoStr);
    const idx = lineNo - 1;
    if (idx < 0 || idx >= lines.length) continue;
    list.sort((a, b) => b.col - a.col);
    let line = lines[idx];

    for (const entry of list) {
      const quote = entry.quote || '"';
      const from = `${quote}${escapeJsString(entry.source, quote)}${quote}`;
      const to = `${quote}${escapeJsString(entry.target, quote)}${quote}`;
      const before = line.slice(0, entry.col);
      const after = line.slice(entry.col);
      if (!after.startsWith(from)) {
        const pos = line.indexOf(from);
        if (pos === -1) continue;
        line = line.slice(0, pos) + to + line.slice(pos + from.length);
      } else {
        line = before + to + after.slice(from.length);
      }
      applied += 1;
    }
    lines[idx] = line;
  }

  return { content: lines.join('\n'), applied };
}

function mergeEntries(existing, extracted, seedMap) {
  const merged = { ...extracted.entries };
  for (const [key, ex] of Object.entries(extracted.entries)) {
    const prev = existing?.[key];
    const seed = seedMap?.[`${extracted.fileName}::${ex.source}`] ?? seedMap?.[ex.source];
    merged[key] = {
      ...ex,
      target: prev?.target || seed || '',
      previousSource: prev?.source !== ex.source ? prev?.source : prev?.previousSource,
    };
  }
  return merged;
}

function countTranslated(entries) {
  let translated = 0;
  for (const e of Object.values(entries || {})) {
    if (e.target && String(e.target).trim()) translated += 1;
  }
  return { total: Object.keys(entries || {}).length, translated };
}

module.exports = {
  extractPluginFile,
  applyPluginFile,
  mergeEntries,
  countTranslated,
  escapeJsString,
  unescapeJsString,
};
