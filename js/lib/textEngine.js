const { isTranslatableText, classifyText, shouldExtract } = require('./filters');

/** RPG Maker MV code 122 operand type 4：脚本/eval 赋值，LDP 常用作战斗提示写入 v(37) 等 */
const VARIABLE_SCRIPT_OPERAND = 4;

const VARIABLE_SCRIPT_SKIP = [
  /^\s*$/, /^\[\]$/, /^\[\s*\]$/,
  /^\$game/, /^Math\./, /^Graphics\./,
  /^SampleFromArray\s*\(/i,
  /^(str|nim|spe|sen|mys|res|ins|ero)\s*\(\s*\)$/i,
  /^[A-Za-z_][A-Za-z0-9_.]*(\(\))?$/, // 纯标识符/无参调用
];

function parseVariableScriptOperand(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const trimmed = raw.trim();
  for (const re of VARIABLE_SCRIPT_SKIP) {
    if (re.test(trimmed)) return null;
  }
  try {
    const val = Function(`"use strict"; return (${raw});`)();
    return typeof val === 'string' ? val : null;
  } catch {
    return null;
  }
}

function serializeVariableScriptOperand(text) {
  return JSON.stringify(String(text));
}

function makeEntry(source, extra = {}) {
  const { tier, reason } = classifyText(source, extra);
  return { source, target: '', tier, reason, ...extra };
}

function addEntry(entries, key, source, context) {
  if (!isTranslatableText(source)) return;
  if (!shouldExtract(source, context)) return;
  entries[key] = makeEntry(source, context);
}

function extractFromEventList(list, eventId, pageIdx, entries) {
  if (!Array.isArray(list)) return;

  for (let ci = 0; ci < list.length; ci++) {
    const cmd = list[ci];
    if (!cmd || !cmd.parameters) continue;

    const baseKey = `e${eventId}.p${pageIdx}.c${ci}`;

    if (cmd.code === 405 || cmd.code === 401) {
      const text = cmd.parameters[0];
      addEntry(entries, `${baseKey}.${cmd.code}`, text, { type: 'dialogue', code: cmd.code });
    }

    if (cmd.code === 102 && Array.isArray(cmd.parameters[0])) {
      cmd.parameters[0].forEach((choice, idx) => {
        addEntry(entries, `${baseKey}.102.${idx}`, choice, { type: 'choice', code: 102 });
      });
    }

    if (cmd.code === 108) {
      const comment = cmd.parameters[0];
      if (typeof comment === 'string' && comment.startsWith('t; ')) {
        addEntry(entries, `${baseKey}.108t`, comment.slice(3), { type: 'mapLabel', code: 108 });
      }
    }

    if (cmd.code === 320 && typeof cmd.parameters[1] === 'string') {
      addEntry(entries, `${baseKey}.320`, cmd.parameters[1], { type: 'actorName', code: 320 });
    }

    if (cmd.code === 122 && cmd.parameters[3] === VARIABLE_SCRIPT_OPERAND) {
      const raw = cmd.parameters[4];
      const text = parseVariableScriptOperand(raw);
      if (text !== null) {
        addEntry(entries, `${baseKey}.122`, text, {
          type: 'variableText',
          code: 122,
          variableId: cmd.parameters[0],
          rawScript: raw,
        });
      }
    }
  }
}

function extractFromMapLike(data, entries) {
  if (data.events) {
    for (const ev of data.events) {
      if (!ev || !ev.pages) continue;
      for (let pi = 0; pi < ev.pages.length; pi++) {
        extractFromEventList(ev.pages[pi].list, ev.id, pi, entries);
      }
    }
    return;
  }

  if (Array.isArray(data)) {
    for (const ev of data) {
      if (!ev || !ev.list) continue;
      extractFromEventList(ev.list, ev.id, 0, entries);
    }
  }
}

function extractFromDatabaseArray(data, entries) {
  if (!Array.isArray(data)) return;

  for (const row of data) {
    if (!row || row.id == null) continue;
    for (const field of ['name', 'description', 'nickname', 'profile']) {
      const value = row[field];
      addEntry(entries, `${row.id}.${field}`, value, { type: 'database', field });
    }
    for (const field of ['message1', 'message2', 'message3', 'message4']) {
      const msgs = row[field];
      if (!Array.isArray(msgs)) continue;
        msgs.forEach((msg, idx) => {
          addEntry(entries, `${row.id}.${field}.${idx}`, msg, { type: 'stateMessage', field });
        });
    }
  }
}

function extractFromSystem(data, entries) {
  addEntry(entries, 'gameTitle', data.gameTitle, { type: 'system' });
  addEntry(entries, 'currencyUnit', data.currencyUnit, { type: 'system' });

  for (const field of ['weaponTypes', 'armorTypes', 'equipTypes', 'skillTypes', 'elements']) {
    if (!Array.isArray(data[field])) continue;
    data[field].forEach((value, idx) => {
      addEntry(entries, `${field}.${idx}`, value, { type: 'systemArray', field });
    });
  }

  if (data.terms && typeof data.terms === 'object') {
    for (const [group, obj] of Object.entries(data.terms)) {
      if (Array.isArray(obj)) {
        obj.forEach((value, idx) => {
          addEntry(entries, `terms.${group}.${idx}`, value, { type: 'systemTerms', group });
        });
      } else if (obj && typeof obj === 'object') {
        for (const [key, value] of Object.entries(obj)) {
          addEntry(entries, `terms.${group}.${key}`, value, { type: 'systemTerms', group });
        }
      }
    }
  }
}

function extractFromMapInfos(data, entries) {
  if (!Array.isArray(data)) return;
  for (const row of data) {
    if (!row || row.id == null) continue;
    if (row.displayName) {
      addEntry(entries, `${row.id}.displayName`, row.displayName, { type: 'mapInfo', field: 'displayName' });
    }
  }
}

function extractFile(dataFileName, data) {
  const entries = {};

  if (dataFileName === 'System.json') {
    extractFromSystem(data, entries);
  } else if (dataFileName === 'MapInfos.json') {
    extractFromMapInfos(data, entries);
  } else if (dataFileName.startsWith('Map') || dataFileName === 'CommonEvents.json') {
    extractFromMapLike(data, entries);
  } else {
    extractFromDatabaseArray(data, entries);
  }

  return entries;
}

function mergeEntries(existingEntries, newEntries, mergeOnExtract) {
  const stats = {
    preservedByKey: 0,
    preservedBySource: 0,
    orphaned: 0,
  };

  if (!mergeOnExtract || !existingEntries) {
    return { entries: { ...newEntries }, stats };
  }

  const targetBySource = new Map();
  for (const oldEntry of Object.values(existingEntries)) {
    if (!oldEntry?.target || !String(oldEntry.target).trim()) continue;
    const src = oldEntry.source;
    if (typeof src !== 'string' || !src.trim()) continue;
    if (!targetBySource.has(src)) {
      targetBySource.set(src, oldEntry.target);
    }
  }

  const merged = {};

  for (const [key, newEntry] of Object.entries(newEntries)) {
    const oldEntry = existingEntries[key];
    const entry = { ...newEntry };

    if (oldEntry?.target && String(oldEntry.target).trim()) {
      entry.target = oldEntry.target;
      stats.preservedByKey += 1;
    } else {
      const fromSource = targetBySource.get(newEntry.source);
      if (fromSource) {
        entry.target = fromSource;
        stats.preservedBySource += 1;
      } else {
        entry.target = entry.target ?? '';
      }
    }

    if (oldEntry?.note) entry.note = oldEntry.note;
    if (oldEntry?.manual) entry.manual = oldEntry.manual;

    merged[key] = entry;
  }

  // 旧条目有译文但新提取中 key 消失（例如曾过滤、事件改版）——保留译文不丢
  for (const [key, oldEntry] of Object.entries(existingEntries)) {
    if (merged[key]) continue;
    if (!oldEntry?.target || !String(oldEntry.target).trim()) continue;

    merged[key] = {
      ...oldEntry,
      orphaned: true,
      orphanReason: 'not-in-new-extract',
    };
    delete merged[key].previousSource;
    stats.orphaned += 1;
  }

  return { entries: merged, stats };
}

function applyEntry(entries, key, setter, stats, allowedTiers) {
  const entry = entries[key];
  if (!entry || !entry.target || !String(entry.target).trim()) return;
  if (allowedTiers && entry.tier && !allowedTiers.includes(entry.tier)) {
    stats.skippedTier += 1;
    return;
  }
  setter(entry.target);
  stats.applied += 1;
}

function tagEventList(list, eventId, pageIdx) {
  if (!Array.isArray(list)) return;
  for (const cmd of list) {
    if (!cmd) continue;
    cmd._eventId = eventId;
    cmd._pageIdx = pageIdx;
  }
}

function cleanupEventList(list) {
  if (!Array.isArray(list)) return;
  for (const cmd of list) {
    if (!cmd) continue;
    delete cmd._eventId;
    delete cmd._pageIdx;
  }
}

function applyToEventList(list, entries, stats, allowedTiers) {
  if (!Array.isArray(list)) return;

  for (let ci = 0; ci < list.length; ci++) {
    const cmd = list[ci];
    if (!cmd || !cmd.parameters) continue;

    const baseKey = `e${cmd._eventId}.p${cmd._pageIdx}.c${ci}`;

    if (cmd.code === 405 || cmd.code === 401) {
      applyEntry(entries, `${baseKey}.${cmd.code}`, (target) => {
        cmd.parameters[0] = target;
      }, stats, allowedTiers);
    }

    if (cmd.code === 102 && Array.isArray(cmd.parameters[0])) {
      cmd.parameters[0].forEach((_, idx) => {
        applyEntry(entries, `${baseKey}.102.${idx}`, (target) => {
          cmd.parameters[0][idx] = target;
        }, stats, allowedTiers);
      });
    }

    if (cmd.code === 108) {
      applyEntry(entries, `${baseKey}.108t`, (target) => {
        cmd.parameters[0] = `t; ${target}`;
      }, stats, allowedTiers);
    }

    if (cmd.code === 320) {
      applyEntry(entries, `${baseKey}.320`, (target) => {
        cmd.parameters[1] = target;
      }, stats, allowedTiers);
    }

    if (cmd.code === 122 && cmd.parameters[3] === VARIABLE_SCRIPT_OPERAND) {
      applyEntry(entries, `${baseKey}.122`, (target) => {
        cmd.parameters[4] = serializeVariableScriptOperand(target);
      }, stats, allowedTiers);
    }
  }
}

function applyToMapLike(data, entries, stats, allowedTiers) {
  if (data.events) {
    for (const ev of data.events) {
      if (!ev || !ev.pages) continue;
      for (let pi = 0; pi < ev.pages.length; pi++) {
        tagEventList(ev.pages[pi].list, ev.id, pi);
        applyToEventList(ev.pages[pi].list, entries, stats, allowedTiers);
        cleanupEventList(ev.pages[pi].list);
      }
    }
    return;
  }

  if (Array.isArray(data)) {
    for (const ev of data) {
      if (!ev || !ev.list) continue;
      tagEventList(ev.list, ev.id, 0);
      applyToEventList(ev.list, entries, stats, allowedTiers);
      cleanupEventList(ev.list);
    }
  }
}

function applyToDatabaseArray(data, entries, stats, allowedTiers) {
  if (!Array.isArray(data)) return;
  for (const row of data) {
    if (!row || row.id == null) continue;
    for (const field of ['name', 'description', 'nickname', 'profile']) {
      applyEntry(entries, `${row.id}.${field}`, (target) => {
        row[field] = target;
      }, stats, allowedTiers);
    }
    for (const field of ['message1', 'message2', 'message3', 'message4']) {
      if (!Array.isArray(row[field])) continue;
      row[field].forEach((_, idx) => {
        applyEntry(entries, `${row.id}.${field}.${idx}`, (target) => {
          row[field][idx] = target;
        }, stats, allowedTiers);
      });
    }
  }
}

function applyToSystem(data, entries, stats, allowedTiers) {
  applyEntry(entries, 'gameTitle', (t) => { data.gameTitle = t; }, stats, allowedTiers);
  applyEntry(entries, 'currencyUnit', (t) => { data.currencyUnit = t; }, stats, allowedTiers);

  for (const field of ['weaponTypes', 'armorTypes', 'equipTypes', 'skillTypes', 'elements']) {
    if (!Array.isArray(data[field])) continue;
    data[field].forEach((_, idx) => {
      applyEntry(entries, `${field}.${idx}`, (t) => { data[field][idx] = t; }, stats, allowedTiers);
    });
  }

  if (!data.terms) return;
  for (const [group, obj] of Object.entries(data.terms)) {
    if (Array.isArray(obj)) {
      obj.forEach((_, idx) => {
        applyEntry(entries, `terms.${group}.${idx}`, (t) => { data.terms[group][idx] = t; }, stats, allowedTiers);
      });
    } else if (obj && typeof obj === 'object') {
      for (const key of Object.keys(obj)) {
        applyEntry(entries, `terms.${group}.${key}`, (t) => { data.terms[group][key] = t; }, stats, allowedTiers);
      }
    }
  }
}

function applyToMapInfos(data, entries, stats, allowedTiers) {
  if (!Array.isArray(data)) return;
  for (const row of data) {
    if (!row || row.id == null) continue;
    applyEntry(entries, `${row.id}.displayName`, (t) => { row.displayName = t; }, stats, allowedTiers);
  }
}

function applyFile(dataFileName, data, entries, allowedTiers) {
  const stats = { applied: 0, skippedTier: 0 };

  if (dataFileName === 'System.json') {
    applyToSystem(data, entries, stats, allowedTiers);
  } else if (dataFileName === 'MapInfos.json') {
    applyToMapInfos(data, entries, stats, allowedTiers);
  } else if (dataFileName.startsWith('Map') || dataFileName === 'CommonEvents.json') {
    applyToMapLike(data, entries, stats, allowedTiers);
  } else {
    applyToDatabaseArray(data, entries, stats, allowedTiers);
  }

  return stats;
}

function countTranslated(entries) {
  let total = 0;
  let translated = 0;
  const byTier = {};
  for (const entry of Object.values(entries)) {
    total += 1;
    const tier = entry.tier || 'unknown';
    byTier[tier] = byTier[tier] || { total: 0, translated: 0 };
    byTier[tier].total += 1;
    if (entry.target && String(entry.target).trim()) {
      translated += 1;
      byTier[tier].translated += 1;
    }
  }
  return { total, translated, byTier };
}

module.exports = {
  extractFile,
  mergeEntries,
  applyFile,
  countTranslated,
};
