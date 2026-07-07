#!/usr/bin/env node
/**
 * 一键汉化：游戏数据 + 插件 UI + 中文 UI 适配
 * 用法:
 *   node js/apply.js [--force-backup]
 *   node js/apply.js --file Map208.json
 *   node js/apply.js --file !Indivi-MainMenu.js
 *   node js/apply.js --data-only | --plugins-only
 */

const fs = require('fs');
const path = require('path');
const {
  loadConfig,
  ensureDir,
  readJson,
  writeJsonCompact,
  listGameDataFiles,
  translationFilePath,
  gameDataFilePath,
  backupFilePath,
  pluginFilePath,
  pluginTranslationFilePath,
  pluginBackupFilePath,
  listPluginFiles,
} = require('./lib/paths');
const { applyFile, countTranslated } = require('./lib/textEngine');
const { applyPluginFile } = require('./lib/pluginEngine');
const { applyChineseUiAdapt } = require('./lib/uiAdapt');
const { parseCommonArgs, runData, runPlugins, banner } = require('./lib/cli');

function backupGameFile(config, fileName, force) {
  const src = gameDataFilePath(config, fileName);
  const dest = backupFilePath(config, fileName);
  ensureDir(config.backupDir);
  if (fs.existsSync(dest) && !force) return false;
  fs.copyFileSync(src, dest);
  return true;
}

function backupPlugin(config, fileName, force) {
  const src = pluginFilePath(config, fileName);
  const dest = pluginBackupFilePath(config, fileName);
  ensureDir(config.pluginsBackupDir);
  if (fs.existsSync(dest) && !force) return false;
  fs.copyFileSync(src, dest);
  return true;
}

function writeRestoreMeta(config, fileNames, uiAdapt) {
  const meta = {
    restoredAt: null,
    appliedAt: new Date().toISOString(),
    files: fileNames,
    gameDataDir: config.gameDataDir,
    uiAdapt: uiAdapt || null,
  };
  fs.writeFileSync(
    path.join(config.backupDir, '_restore_meta.json'),
    JSON.stringify(meta, null, 2),
    'utf8'
  );
}

function applyGameData(config, opts) {
  let files = listGameDataFiles(config);
  if (opts.file && opts.scope === 'data') {
    files = files.filter((f) => f === opts.file);
    if (!files.length) {
      console.error(`未找到数据文件: ${opts.file}`);
      process.exit(1);
    }
  }

  const appliedFiles = [];
  let totalApplied = 0;

  console.log('[游戏数据]');
  for (const fileName of files) {
    const transPath = translationFilePath(config, fileName);
    if (!fs.existsSync(transPath)) continue;

    const trans = readJson(transPath);
    const entries = trans.entries || {};
    const counts = countTranslated(entries);
    if (counts.translated === 0) continue;

    backupGameFile(config, fileName, opts.forceBackup);

    const gamePath = gameDataFilePath(config, fileName);
    const data = readJson(gamePath);
    const stats = applyFile(fileName, data, entries, config.applyTiers);

    writeJsonCompact(gamePath, data);
    appliedFiles.push(fileName);
    totalApplied += stats.applied;

    const skipNote = stats.skippedTier ? `, 跳过 meta ${stats.skippedTier} 条` : '';
    console.log(`  ${fileName}: ${stats.applied} 处 (已译 ${counts.translated}${skipNote})`);
  }

  if (!appliedFiles.length) {
    console.log('  无可应用的游戏数据译文');
  } else {
    console.log(`  小计 ${totalApplied} 处`);
  }
  return appliedFiles;
}

function applyPlugins(config, opts) {
  let files = listPluginFiles(config);
  if (opts.file && opts.scope === 'plugins') {
    files = files.filter((f) => f === opts.file);
    if (!files.length) {
      console.error(`未找到插件: ${opts.file}`);
      process.exit(1);
    }
  }

  let totalApplied = 0;
  let fileCount = 0;
  let alreadyChinese = 0;
  let noTranslation = 0;

  console.log('[插件 UI]');
  for (const fileName of files) {
    const transPath = pluginTranslationFilePath(config, fileName);
    if (!fs.existsSync(transPath)) {
      noTranslation += 1;
      continue;
    }

    const trans = readJson(transPath);
    const entries = trans.entries || {};
    const counts = countTranslated(entries);
    if (counts.translated === 0) {
      noTranslation += 1;
      continue;
    }

    const srcPath = pluginFilePath(config, fileName);
    const content = fs.readFileSync(srcPath, 'utf8');
    const result = applyPluginFile(content, entries);

    if (result.applied > 0) {
      backupPlugin(config, fileName, opts.forceBackup);
      fs.writeFileSync(srcPath, result.content, 'utf8');
      fileCount += 1;
      totalApplied += result.applied;
      console.log(`  ${fileName}: ${result.applied} 处 (包内 ${counts.translated} 条)`);
    } else {
      alreadyChinese += 1;
    }
  }

  if (fileCount === 0) {
    if (alreadyChinese > 0 || noTranslation === files.length) {
      console.log('  插件已是中文，无需更新');
      console.log('  （主菜单/对话框等由 uiAdapt 直接写入插件，不走 translations/plugins）');
    } else {
      console.log('  无可应用的插件译文');
    }
  } else {
    console.log(`  小计 ${fileCount} 个插件，${totalApplied} 处`);
  }
  return fileCount;
}

function main() {
  const config = loadConfig();
  const opts = parseCommonArgs(process.argv);

  banner('一键汉化');
  console.log('写入游戏数据、插件 UI、中文 UI 适配。\n');

  let appliedFiles = [];
  if (runData(opts)) {
    appliedFiles = applyGameData(config, opts);
  }

  let uiAdaptResult = null;
  if (runData(opts) && config.chineseUiAdapt && config.chineseUiAdapt.enabled !== false) {
    console.log('');
    console.log('[中文 UI 适配]');
    uiAdaptResult = applyChineseUiAdapt(config, { forceBackup: opts.forceBackup });
    for (const step of uiAdaptResult.steps) {
      console.log(`  ${step}`);
    }
    if (uiAdaptResult.applied === 0) {
      console.log('  已是最新');
    }
  }

  if (runPlugins(opts)) {
    console.log('');
    applyPlugins(config, opts);
  }

  if (runData(opts)) {
    writeRestoreMeta(config, appliedFiles, uiAdaptResult);
  }

  console.log('');
  console.log(`备份: ${config.backupDir}`);
  if (runPlugins(opts)) console.log(`插件备份: ${config.pluginsBackupDir}`);
  if (uiAdaptResult && uiAdaptResult.enabled) {
    console.log(`UI 备份: ${path.join(config.backupDir, 'uiAdapt')}`);
  }
  console.log('恢复: 一键恢复.bat');
}

main();
