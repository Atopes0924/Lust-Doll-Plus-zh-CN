#!/usr/bin/env node
/**
 * 从 backup 恢复游戏原始文件
 * 用法:
 *   node js/restore.js              恢复全部（含 UI 适配）
 *   node js/restore.js Map208.json    恢复单个数据文件
 */

const fs = require('fs');
const path = require('path');
const {
  loadConfig,
  ensureDir,
  backupFilePath,
  gameDataFilePath,
  pluginBackupFilePath,
  pluginFilePath,
} = require('./lib/paths');
const { uiAdaptBackupDir, uiAdaptBackupPath } = require('./lib/uiAdapt');
const { parseCommonArgs, banner } = require('./lib/cli');

function restoreGameFile(config, fileName) {
  const src = backupFilePath(config, fileName);
  const dest = gameDataFilePath(config, fileName);
  if (!fs.existsSync(src)) {
    console.warn(`  跳过 (备份不存在): ${fileName}`);
    return false;
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  console.log(`  已恢复: ${fileName}`);
  return true;
}

function restoreUiAdapt(config) {
  const uiDir = uiAdaptBackupDir(config);
  if (!fs.existsSync(uiDir)) return;

  const uiFiles = fs.readdirSync(uiDir).filter((f) => !f.startsWith('_'));
  if (!uiFiles.length) return;

  console.log('');
  console.log(`正在恢复 UI 适配 (${uiFiles.length} 个)...`);
  for (const fileName of uiFiles) {
    const src = uiAdaptBackupPath(config, fileName);
    const dest = fileName === 'plugins.js'
      ? path.join(config.packRoot, '../www/js/plugins.js')
      : path.join(config.pluginsDir, fileName);
    if (!fs.existsSync(src)) continue;
    ensureDir(path.dirname(dest));
    fs.copyFileSync(src, dest);
    console.log(`  已恢复 UI: ${fileName}`);
  }
}

function restorePlugins(config) {
  if (!fs.existsSync(config.pluginsBackupDir)) return;

  const files = fs.readdirSync(config.pluginsBackupDir).filter((f) => !f.startsWith('_'));
  if (!files.length) return;

  console.log('');
  console.log(`正在恢复插件 UI (${files.length} 个)...`);
  for (const fileName of files) {
    const src = pluginBackupFilePath(config, fileName);
    const dest = pluginFilePath(config, fileName);
    if (!fs.existsSync(src)) continue;
    ensureDir(path.dirname(dest));
    fs.copyFileSync(src, dest);
    console.log(`  已恢复插件: ${fileName}`);
  }
}

function main() {
  const config = loadConfig();
  const opts = parseCommonArgs(process.argv);
  const metaPath = path.join(config.backupDir, '_restore_meta.json');

  if (!fs.existsSync(config.backupDir)) {
    console.error('未找到 backup 目录。');
    process.exit(1);
  }

  banner('一键恢复（还原原文）');

  if (opts.file) {
    console.log(`恢复单个文件: ${opts.file}\n`);
    if (opts.file.endsWith('.js')) {
      const src = pluginBackupFilePath(config, opts.file);
      const dest = pluginFilePath(config, opts.file);
      if (!fs.existsSync(src)) {
        console.error(`插件备份不存在: ${opts.file}`);
        process.exit(1);
      }
      fs.copyFileSync(src, dest);
      console.log(`  已恢复插件: ${opts.file}`);
      return;
    }
    if (!restoreGameFile(config, opts.file)) {
      process.exit(1);
    }
    return;
  }

  console.log('从 backup 恢复全部已应用文件。\n');

  let files = fs.readdirSync(config.backupDir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (Array.isArray(meta.files) && meta.files.length) {
      files = meta.files.filter((f) => fs.existsSync(backupFilePath(config, f)));
    }
  }

  if (!files.length) {
    console.error('backup 中没有可恢复的文件。');
    process.exit(1);
  }

  console.log(`正在恢复 ${files.length} 个数据文件...`);
  for (const fileName of files) {
    restoreGameFile(config, fileName);
  }

  restoreUiAdapt(config);
  restorePlugins(config);

  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    meta.restoredAt = new Date().toISOString();
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
  }

  console.log('\n恢复完成。');
}

main();
