/**
 * 中文 UI 适配：locale / 字号 / 换行 / 菜单列对齐
 * 由 js/apply.js 在一键汉化后自动调用
 */

const fs = require('fs');
const path = require('path');
const { ensureDir, readJson, writeJsonCompact } = require('./paths');

const MARKER = '[LDP-ZH-UI]';

const DEFAULTS = {
  enabled: true,
  locale: 'zh_CN',
  fontSize: 19,
  lineHeight: 34,
  messageFontSize: 19,
  eventTextFontSize: 16,
  wordWrapSlack: 36,
  messageRightMargin: 2,
};

function uiAdaptBackupDir(config) {
  return path.join(config.backupDir, 'uiAdapt');
}

function uiAdaptBackupPath(config, fileName) {
  return path.join(uiAdaptBackupDir(config), fileName);
}

function backupUiFile(config, srcPath, fileName, force) {
  if (!fs.existsSync(srcPath)) return false;
  const dest = uiAdaptBackupPath(config, fileName);
  ensureDir(uiAdaptBackupDir(config));
  if (fs.existsSync(dest) && !force) return false;
  fs.copyFileSync(srcPath, dest);
  return true;
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function writeText(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
}

function replaceOnce(content, search, replacement, label) {
  if (!content.includes(search)) {
    if (content.includes(replacement)) return { content, applied: 0, note: `${label}: 已是目标内容` };
    return { content, applied: 0, note: `${label}: 未找到原文，跳过` };
  }
  return { content: content.replace(search, replacement), applied: 1 };
}

function patchSystemLocale(config, settings, forceBackup) {
  const gamePath = path.join(config.gameDataDir, 'System.json');
  if (!fs.existsSync(gamePath)) return { applied: 0, files: [] };

  backupUiFile(config, gamePath, 'System.json', forceBackup);

  const data = readJson(gamePath);
  if (data.locale === settings.locale) {
    return { applied: 0, files: [], note: `locale 已是 ${settings.locale}` };
  }
  data.locale = settings.locale;
  writeJsonCompact(gamePath, data);
  return { applied: 1, files: ['System.json'], note: `locale → ${settings.locale}` };
}

function patchPluginsJs(config, settings, forceBackup) {
  const pluginsPath = path.join(config.packRoot, '../www/js/plugins.js');
  if (!fs.existsSync(pluginsPath)) return { applied: 0, files: [] };

  backupUiFile(config, pluginsPath, 'plugins.js', forceBackup);

  const fsz = String(settings.fontSize);
  const mfsz = String(settings.messageFontSize);
  const lh = String(settings.lineHeight);
  const efsz = String(settings.eventTextFontSize);

  let content = readText(pluginsPath);
  let applied = 0;
  const lines = content.split('\n');
  const out = [];

  for (const line of lines) {
    let next = line;
    if (line.includes('"name":"YEP_CoreEngine"')) {
      next = next
        .replace('"Gold Font Size":"22"', `"Gold Font Size":"${fsz}"`)
        .replace('"Quantity Text Size":"22"', `"Quantity Text Size":"${fsz}"`)
        .replace('"Font Size":"22"', `"Font Size":"${fsz}"`)
        .replace('"Line Height":"36"', `"Line Height":"${lh}"`);
      if (next !== line) applied += 1;
    } else if (line.includes('"name":"YEP_MessageCore"')) {
      next = next.replace('"Font Size":"22"', `"Font Size":"${mfsz}"`);
      if (next !== line) applied += 1;
    } else if (line.includes('"name":"MOG_EventText"')) {
      next = next.replace('"Font Size":"18"', `"Font Size":"${efsz}"`);
      if (next !== line) applied += 1;
    } else if (line.includes('"name":"YEP_KeyNameEntry"')) {
      const zhMsg =
        '"KeyboardMsg":"\\"请使用键盘输入。\\\\n输入完成后按 [Enter] 键。\\\\n\\\\n按 [←][↑][→][↓] 或点击鼠标\\\\n可切换为手动选字输入。\\\\n\\\\n在手动选字模式下，\\\\n可按 [Esc] 返回键盘输入。\\\\n\\""';
      if (!next.includes('请使用键盘输入')) {
        next = next.replace(/"KeyboardMsg":"\\"[^"]*\\""/, zhMsg);
        if (next !== line) applied += 1;
      }
    }
    out.push(next);
  }

  if (applied > 0) {
    writeText(pluginsPath, out.join('\n'));
  }
  return {
    applied,
    files: applied > 0 ? ['plugins.js'] : [],
    note: applied > 0 ? `plugins.js 字号 ${fsz}/${mfsz}` : 'plugins.js 无需修改',
  };
}

function patchMessageFontOutline(config, settings, forceBackup) {
  const pluginsPath = path.join(config.packRoot, '../www/js/plugins.js');
  if (!fs.existsSync(pluginsPath)) return { applied: 0, files: [] };

  const outline = String(settings.messageFontOutline != null ? settings.messageFontOutline : 2);
  backupUiFile(config, pluginsPath, 'plugins.js', forceBackup);

  const lines = readText(pluginsPath).split('\n');
  let applied = 0;
  const out = lines.map((line) => {
    if (!line.includes('"name":"YEP_MessageCore"')) return line;
    const next = line.replace('"Font Outline":"4"', `"Font Outline":"${outline}"`);
    if (next !== line) applied += 1;
    return next;
  });

  if (applied > 0) writeText(pluginsPath, out.join('\n'));
  return {
    applied,
    files: applied > 0 ? ['plugins.js'] : [],
    note: applied > 0 ? `消息描边 → ${outline}` : '消息描边无需修改',
  };
}

function stripPatchBlock(content) {
  const start = content.indexOf(`// ===== ${MARKER}`);
  if (start < 0) return content;
  return content.slice(0, start).replace(/\s+$/, '');
}

function replaceOrAppendPatch(config, relPath, patchBody, forceBackup) {
  const filePath = path.join(config.packRoot, relPath);
  const baseName = path.basename(relPath);
  if (!fs.existsSync(filePath)) return { applied: 0, files: [], note: `${relPath} 不存在` };

  backupUiFile(config, filePath, baseName, forceBackup);

  let content = readText(filePath);
  const hadPatch = content.includes(MARKER);
  content = stripPatchBlock(content);
  const block = `\n// ===== ${MARKER} Chinese UI layout =====\n${patchBody}\n`;
  writeText(filePath, content + block);
  return {
    applied: 1,
    files: [baseName],
    note: hadPatch ? `${baseName} 已更新 UI 补丁` : `${baseName} 已应用 UI 补丁`,
  };
}

function buildMessageSystemPatch(settings) {
  const margin = settings.messageRightMargin != null
    ? settings.messageRightMargin
    : 2;
  return `
(function() {
    var MSG_RIGHT_MARGIN = ${margin};

    // 可用行宽 = 内容区宽度 - 对话框皮肤内边距（描边在判定时单独加）
    Window_Message.prototype.ldpWrapLimit = function() {
        return this.contents.width - MSG_RIGHT_MARGIN;
    };

    Window_Message.prototype.ldpCharRight = function(textState, ch) {
        var ow = this.contents.outlineWidth || 0;
        return textState.x + this.textWidth(ch) + ow;
    };

    var _yepMsgWordWrapWidth = Window_Message.prototype.wordwrapWidth;
    Window_Message.prototype.wordwrapWidth = function() {
        if (typeof Yanfly !== 'undefined' && Yanfly.Param && Yanfly.Param.MSGTightWrap && $gameMessage.faceName() !== '') {
            return _yepMsgWordWrapWidth.call(this) - MSG_RIGHT_MARGIN;
        }
        return this.ldpWrapLimit();
    };

    var _ldpDrawNormalCharacter = Yanfly.Message.Window_Base_processNormalCharacter;
    var _yepCheckWordWrap = Window_Base.prototype.checkWordWrap;
    var _yepProcessNormalCharacter = Window_Base.prototype.processNormalCharacter;

    Window_Message.prototype.checkWordWrap = function(textState) {
        if (!textState || !this._wordWrap) return false;
        var ch = textState.text[textState.index];
        if (!ch || ch === '\\n') return false;
        var right = this.ldpWrapLimit();
        if (this.ldpCharRight(textState, ch) > right) return true;
        if (ch === ' ') {
            var nextSpace = textState.text.indexOf(' ', textState.index + 1);
            var nextBreak = textState.text.indexOf('\\n', textState.index + 1);
            if (nextSpace < 0) nextSpace = textState.text.length + 1;
            if (nextBreak > 0) nextSpace = Math.min(nextSpace, nextBreak);
            var word = textState.text.substring(textState.index, nextSpace);
            var ow = this.contents.outlineWidth || 0;
            if (textState.x + this.textWidth(word) + ow > right) return true;
        }
        return false;
    };

    // 仅对话框软换行；不可改 Window_Base，否则选项窗/测量文本会死循环
    Window_Message.prototype.processNormalCharacter = function(textState) {
        if (this.checkWordWrap(textState)) {
            if (textState.x > textState.left) {
                textState.x = textState.left;
                textState.y += textState.height;
                var h = this.calcTextHeight(textState, false);
                textState.height = h > 0 ? h : this.lineHeight();
                return;
            }
        }
        _ldpDrawNormalCharacter.call(this, textState);
    };

    // 中文软换行不走 processNewLine，Indivi 又强制快进，会在一帧内连翻多页只显示最后一页
    Window_Message.prototype.updateMessage = function() {
        if (this._textState) {
            if ($gameSwitches.value(116)) {
                vset(160, this._textState.text.substr(this._textState.index));
            }
            while (!this.isEndOfText(this._textState)) {
                if (this.needsNewPage(this._textState)) {
                    this.newPage(this._textState);
                }
                this.updateShowFast();
                this.processCharacter(this._textState);
                if (!this._showFast && !this._lineShowFast) {
                    break;
                }
                if (this.pause || this._waitCount > 0) {
                    break;
                }
                // 写满当前页后再暂停；若 newPage 后立刻暂停会显示空白页
                if (this.needsNewPage(this._textState)) {
                    this.startPause();
                    break;
                }
            }
            if (this.isEndOfText(this._textState)) {
                this.onEndOfText();
            }
            return true;
        }
        return false;
    };

    Window_Base.prototype.checkWordWrap = _yepCheckWordWrap;
    Window_Base.prototype.processNormalCharacter = _yepProcessNormalCharacter;

    Window_MsgHistory.prototype.calcTextHeight2 = function(texts) {
        if (texts.charAt(0) === ' ' && texts.length > 1) texts = texts.substring(1);
        texts = texts.replace(/\\\\c\\[\\d+\\]/gm, '');
        texts = this.nkConvertMsg(texts);
        texts = this.convertEscapeCharacters(texts);

        var lastFontSize = this.contents.fontSize;
        var textHeight = 0;
        var ow = this.contents.outlineWidth || 0;
        var maxWidth = this.contents
            ? this.contents.width - MSG_RIGHT_MARGIN
            : 720;
        var lines = texts.split('\\n');

        for (var li = 0; li < lines.length; li++) {
            var line = lines[li];
            var lineW = 0;
            var maxFontSize = this.contents.fontSize;
            var regExp = /\\x1b[\\{\\}]/g;
            for (;;) {
                var array = regExp.exec(line);
                if (!array) break;
                if (array[0] === '\\x1b{') this.makeFontBigger();
                if (array[0] === '\\x1b}') this.makeFontSmaller();
                if (maxFontSize < this.contents.fontSize) maxFontSize = this.contents.fontSize;
            }
            for (var i = 0; i < line.length; i++) {
                var cw = this.textWidth(line[i]);
                if (lineW + cw + ow > maxWidth && lineW > 0) {
                    textHeight += maxFontSize + 8;
                    lineW = 0;
                }
                lineW += cw;
            }
            textHeight += maxFontSize + 8;
        }
        this.contents.fontSize = lastFontSize;
        return textHeight;
    };
})();
`.trim();
}

const MAIN_MENU_PATCH = `
(function() {
    var NAME_X = 12;
    var NAME_W = 148;
    var STAT_COLS = [168, 233, 298, 363, 428, 493, 558, 623];
    var STAT_LABELS = ['力量', '敏捷', '口才', '感知', '神秘', '韧性', '洞察', '色欲'];
    var STAT_COL_W = 65;

    function drawStatMods(win, parts, y, sign) {
        for (var j = 0; j < 8; j++) {
            if (!parts[j] || parts[j] === '0' || parts[j] === 0) continue;
            win.drawText(sign + parts[j] + '%', STAT_COLS[j], y, STAT_COL_W, 'center');
        }
    }

    Window_MenuStates.prototype.drawItem = function(index) {
        var stateid = $gameActors.actor(1)._states[index];
        var rect = this.itemRect(index);
        this.changeTextColor(this.textColor(4));
        this.drawText(index + 1 + ') ' + $dataStates[stateid].name, rect.x + NAME_X, rect.y + 76, NAME_W, 'left');
        this.changeTextColor(this.textColor(0));

        if ($dataStates[stateid].message1 !== '') {
            this.changeTextColor(this.textColor(4));
            drawStatMods(this, $dataStates[stateid].message1.split(' '), rect.y + 102, '+');
        }
        if ($dataStates[stateid].message2 !== '') {
            this.changeTextColor(this.textColor(2));
            drawStatMods(this, $dataStates[stateid].message2.split(' '), rect.y + 102, '-');
        }
        this.changeTextColor(this.textColor(0));
    };

    Window_MenuStates.prototype.drawAllItems = function() {
        var y = 0;
        var x = 4;
        if (Utils.isMobileDevice()) this.contents.fontSize = 22;
        this.drawText('当前状态', x - 6, y, 680, 'center');
        this.contents.fillRect(19, y + 35, 638, 3, 'black');
        this.contents.fillRect(20, y + 36, 636, 1, 'white');
        y += 38;
        var headerSize = this.contents.fontSize;
        this.contents.fontSize = Math.min(headerSize, 18);
        for (var i = 0; i < STAT_LABELS.length; i++) {
            this.drawText(STAT_LABELS[i], STAT_COLS[i], y, STAT_COL_W, 'center');
        }
        this.contents.fontSize = headerSize;
        var topIndex = this.topIndex();
        for (var k = 0; k < this.maxPageItems(); k++) {
            var index = topIndex + k;
            if (index < this.maxItems()) this.drawItem(index);
        }
    };
})();
`.trim();

function patchNumberInputMods(config, forceBackup) {
  const relPath = '../www/js/plugins/!Indivi-NumberInputMods.js';
  const filePath = path.join(config.packRoot, relPath);
  if (!fs.existsSync(filePath)) return { applied: 0, files: [] };

  backupUiFile(config, filePath, '!Indivi-NumberInputMods.js', forceBackup);

  const en =
    'Use numpad to input numbers. Press [Enter] when finished.\\n\\nPress [←][↑][→][↓] or mouse-click for manual character entry.\\n\\nWhile in manual character entry, you may press [Esc] to return to numpad input.';
  const zh =
    '请使用小键盘输入数字，完成后按 [Enter]。\\n\\n按 [←][↑][→][↓] 或点击鼠标可切换手动输入。\\n\\n手动输入时按 [Esc] 可返回小键盘。';

  let content = readText(filePath);
  if (content.includes(zh.slice(0, 8))) {
    return { applied: 0, files: [], note: 'NumberInput 已汉化' };
  }
  const r = replaceOnce(content, en, zh, 'NumberInput');
  if (r.applied > 0) writeText(filePath, r.content);
  return { applied: r.applied, files: r.applied > 0 ? ['!Indivi-NumberInputMods.js'] : [] };
}

function applyChineseUiAdapt(config, opts = {}) {
  const settings = { ...DEFAULTS, ...(config.chineseUiAdapt || {}) };
  if (!settings.enabled) {
    return { applied: 0, steps: [], enabled: false };
  }

  const forceBackup = !!opts.forceBackup;
  const steps = [];
  let totalApplied = 0;
  const files = new Set();

  const messagePatch = buildMessageSystemPatch(settings);

  const runners = [
    () => patchSystemLocale(config, settings, forceBackup),
    () => patchPluginsJs(config, settings, forceBackup),
    () => patchMessageFontOutline(config, settings, forceBackup),
    () => replaceOrAppendPatch(config, '../www/js/plugins/!Indivi-MessageSystem.js', messagePatch, forceBackup),
    () => replaceOrAppendPatch(config, '../www/js/plugins/!Indivi-MainMenu.js', MAIN_MENU_PATCH, forceBackup),
    () => patchNumberInputMods(config, forceBackup),
  ];

  for (const run of runners) {
    const result = run();
    totalApplied += result.applied || 0;
    (result.files || []).forEach((f) => files.add(f));
    if (result.applied || result.note) {
      steps.push(result.note || result.files.join(', '));
    }
  }

  return { applied: totalApplied, steps, files: [...files], enabled: true };
}

module.exports = {
  MARKER,
  DEFAULTS,
  uiAdaptBackupDir,
  uiAdaptBackupPath,
  applyChineseUiAdapt,
};
