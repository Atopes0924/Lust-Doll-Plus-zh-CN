/**
 * 判断文本是否属于「玩家可见、值得翻译」的内容
 * tier: core | ui | label | meta | skip
 *
 * playerOnlyExtract=true（默认）时：
 *   - 提取对话/UI/地图浮字等玩家可见文本，尽量多收
 *   - 跳过 meta、插件指令、JS 脚本、事件编号、纯占位符
 */

const NOISE_PATTERNS = [
  /^EV\d+$/i,
  /^evt\s+\d+/i,
  /^(osa|osb|osc|osd|sa|sb|sc|sd|tsa|tsb|tsc|tsd|load|re|e|hc|rc|sac)\s+\d/i,
  /^Map\d+$/i,
  /^PD\s/i,
  /^DB\s+\d+$/i,
  /^UNA\s+\d+/i,
  /^\d+$/,
  /^[A-Z]$/,
];

const PLUGIN_COMMAND = /^(evt|load|re|sa|sb|sc|sd|osa|osb|osc|osd|tsa|tsb|tsc|tsd|hc|rc|sac|e|s)\s+\d/i;

const INTERNAL_PATTERNS = [
  /^ConfigManager\./,
  /^\$game[A-Z]\w*/,
  /^[\w.]+\([^)]*\)\s*;?$/,          // JS 函数调用 nudify() resetbody()
  /^(tsc|tsa|tsb|tsc)\([^)]*\)/i,     // 插件条件表达式
  /^[\w.]+\s*=\s*.+/,                // JS 赋值 ConfigManager.port = true
  /^\/\//,                            // JS 注释
  /^[a-z]+\s+\d+\s+\d+\s*\/\//i,     // evt 9 415 //comment
];

/** 仅符号、无中文/字母的噪音（纯中文菜单项不应跳过） */
function isSymbolOnlyNoise(text) {
  const t = text.trim();
  if (!/^[\W_]+$/.test(t)) return false;
  if (/[\u4e00-\u9fff]/.test(t)) return false;
  if (/[A-Za-z]/.test(t)) return false;
  return true;
}

let filterOptions = {
  playerOnlyExtract: true,
  skipEmptySource: true,
};

function configureFilters(options = {}) {
  filterOptions = { ...filterOptions, ...options };
}

function isTooShortText(text) {
  const trimmed = text.trim();
  // 仅跳过 1 字符及以下（W/A/S/D 单键）；No、Yes 等 2 字符 UI/选项保留
  return trimmed.length <= 1 && !/[\u4e00-\u9fff]/.test(trimmed);
}

function isPlaceholderText(text) {
  const t = text.trim();
  if (!t) return true;
  if (/^[`\\^]+$/.test(t)) return true;
  if (/^[`]{1,3}$/.test(t)) return true;
  if (/^"\.{2,}"$/.test(t)) return true;
  if (/^\.{3,}$/.test(t)) return true;
  return false;
}

function isInternalText(text) {
  const trimmed = text.trim();
  for (const re of INTERNAL_PATTERNS) {
    if (re.test(trimmed)) return true;
  }
  if (PLUGIN_COMMAND.test(trimmed)) return true;
  if (isSymbolOnlyNoise(trimmed)) return true;
  for (const re of NOISE_PATTERNS) {
    if (re.test(trimmed)) return true;
  }
  return false;
}

function isTranslatableText(text) {
  if (typeof text !== 'string') return false;
  if (filterOptions.skipEmptySource && !text.trim()) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/^[\s`\\^[\]CNGVN\d]+$/i.test(trimmed)) return false;
  if (/^[\\^`]+$/.test(trimmed)) return false;
  return /[A-Za-z]/.test(text) || /[\u4e00-\u9fff]/.test(text);
}

function classifyText(text, context = {}) {
  if (typeof text !== 'string') return { tier: 'skip', reason: 'not-string' };

  const trimmed = text.trim();
  if (!trimmed) return { tier: 'skip', reason: 'empty' };

  if (isInternalText(trimmed)) {
    return { tier: 'skip', reason: 'internal' };
  }

  if (context.type === 'mapLabel') {
    return { tier: 'label', reason: 'map-float-text' };
  }

  if (context.type === 'actorName') {
    return { tier: 'ui', reason: 'actor-name-change' };
  }

  if (context.type === 'database' || context.type === 'system' || context.type === 'systemArray' || context.type === 'systemTerms' || context.type === 'stateMessage') {
    if (isTooShortText(trimmed)) {
      return { tier: 'skip', reason: 'too-short-ui' };
    }
    return { tier: 'ui', reason: 'database-or-system' };
  }

  if (context.type === 'mapInfo') {
    if (context.field === 'name') {
      return { tier: 'meta', reason: 'map-editor-name' };
    }
    if (context.field === 'displayName' && trimmed) {
      return { tier: 'ui', reason: 'map-display-name' };
    }
    return { tier: 'meta', reason: 'map-info' };
  }

  if (context.type === 'choice') {
    if (isTooShortText(trimmed)) {
      return { tier: 'skip', reason: 'short-choice' };
    }
    return { tier: 'core', reason: 'choice' };
  }

  if (context.type === 'variableText') {
    if (isPlaceholderText(trimmed)) {
      return { tier: 'skip', reason: 'placeholder' };
    }
    return { tier: 'core', reason: 'variable-script-text' };
  }

  if (context.type === 'dialogue') {
    if (isPlaceholderText(trimmed)) {
      return { tier: 'skip', reason: 'placeholder' };
    }

    if (filterOptions.playerOnlyExtract) {
      // 玩家模式：短句也保留（You、OK 等），只排除占位符和内部指令
      return { tier: 'core', reason: 'dialogue' };
    }

    const isRealDialogue =
      trimmed.length >= 15 ||
      /[.!?"'`]/.test(trimmed) ||
      /\s/.test(trimmed) ||
      /[\u4e00-\u9fff]/.test(trimmed) ||
      trimmed.startsWith('\\');

    if (!isRealDialogue && trimmed.length < 12) {
      return { tier: 'skip', reason: 'short-dialogue' };
    }
    return { tier: 'core', reason: 'dialogue' };
  }

  const result = { tier: 'core', reason: 'default' };

  if (filterOptions.playerOnlyExtract && result.tier === 'meta') {
    return { tier: 'skip', reason: 'meta-not-player-visible' };
  }

  return result;
}

function shouldExtract(text, context) {
  const { tier } = classifyText(text, context);
  if (tier === 'skip') return false;
  if (filterOptions.playerOnlyExtract && tier === 'meta') return false;
  return true;
}

function tierRank(tier) {
  const order = { core: 0, label: 1, ui: 2, meta: 3, skip: 4 };
  return order[tier] ?? 9;
}

const PLACEHOLDER_RE = /`[A-Za-z0-9_]+/g;
/** 译文中可能被 AI 改成中文的反引号标记（如 `他、`她、`e它们） */
const TARGET_BACKTICK_RE = /`[^\s`]+/g;

function extractPlaceholders(source) {
  if (typeof source !== 'string') return [];
  return source.match(PLACEHOLDER_RE) || [];
}

/**
 * AI 常把 `he 译成 `他、`Does 译成 `她 等；按出现顺序用原文占位符覆盖译文中的反引号标记。
 */
function repairPlaceholders(source, target) {
  if (typeof source !== 'string' || typeof target !== 'string') return target;

  const srcPh = extractPlaceholders(source);
  if (!srcPh.length) return target;
  if (srcPh.every((ph) => target.includes(ph))) return target;

  const tgtPh = target.match(TARGET_BACKTICK_RE) || [];
  if (!tgtPh.length || tgtPh.length !== srcPh.length) return target;

  let i = 0;
  return target.replace(TARGET_BACKTICK_RE, () => srcPh[i++]);
}

function validateTarget(source, target) {
  const issues = [];
  if (!target || !String(target).trim()) return issues;

  const srcPlaceholders = extractPlaceholders(source);
  for (const ph of srcPlaceholders) {
    if (!target.includes(ph)) {
      issues.push({ level: 'error', code: 'missing-placeholder', detail: ph });
    }
  }

  if (/\\C\[\d+\]/.test(source) && !/\\C\[\d+\]/.test(target)) {
    issues.push({ level: 'warn', code: 'missing-color-code' });
  }

  if (PLUGIN_COMMAND.test(target)) {
    issues.push({ level: 'error', code: 'target-looks-like-command' });
  }

  if (/^(EV\d+|evt\s+\d)/i.test(target)) {
    issues.push({ level: 'error', code: 'target-looks-like-noise' });
  }

  return issues;
}

module.exports = {
  configureFilters,
  isTranslatableText,
  isInternalText,
  isPlaceholderText,
  isTooShortText,
  classifyText,
  shouldExtract,
  tierRank,
  validateTarget,
  extractPlaceholders,
  repairPlaceholders,
  PLACEHOLDER_RE,
  NOISE_PATTERNS,
};
