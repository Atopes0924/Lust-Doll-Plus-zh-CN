const fs = require('fs');
const path = require('path');

const PACK_ROOT = path.resolve(__dirname, '../..');

function loadConfig() {
  const configPath = path.join(PACK_ROOT, 'config.json');
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return {
    ...raw,
    packRoot: PACK_ROOT,
    gameDataDir: path.resolve(PACK_ROOT, raw.gameDataDir),
    translationsDir: path.resolve(PACK_ROOT, raw.translationsDir),
    backupDir: path.resolve(PACK_ROOT, raw.backupDir),
    manifestFile: path.resolve(PACK_ROOT, raw.manifestFile),
    mapFilePattern: new RegExp(raw.mapFilePattern),
    pluginsDir: path.resolve(PACK_ROOT, raw.pluginsDir || '../www/js/plugins'),
    pluginsTranslationsDir: path.resolve(PACK_ROOT, raw.pluginsTranslationsDir || './translations/plugins'),
    pluginsBackupDir: path.resolve(PACK_ROOT, raw.pluginsBackupDir || './backup/plugins'),
    pluginFiles: raw.pluginFiles || [],
  };
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function writeJsonCompact(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
}

function listGameDataFiles(config) {
  const names = fs.readdirSync(config.gameDataDir);
  const files = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    if (config.databaseFiles.includes(name) || config.mapFilePattern.test(name)) {
      files.push(name);
    }
  }
  return files.sort();
}

function translationFilePath(config, dataFileName) {
  return path.join(config.translationsDir, dataFileName);
}

function gameDataFilePath(config, dataFileName) {
  return path.join(config.gameDataDir, dataFileName);
}

function backupFilePath(config, dataFileName) {
  return path.join(config.backupDir, dataFileName);
}

function pluginFilePath(config, pluginFileName) {
  return path.join(config.pluginsDir, pluginFileName);
}

function pluginTranslationFilePath(config, pluginFileName) {
  return path.join(config.pluginsTranslationsDir, pluginFileName + '.json');
}

function pluginBackupFilePath(config, pluginFileName) {
  return path.join(config.pluginsBackupDir, pluginFileName);
}

function listPluginFiles(config) {
  return (config.pluginFiles || []).filter((name) =>
    fs.existsSync(pluginFilePath(config, name))
  );
}

module.exports = {
  PACK_ROOT,
  loadConfig,
  ensureDir,
  readJson,
  writeJson,
  writeJsonCompact,
  listGameDataFiles,
  translationFilePath,
  gameDataFilePath,
  backupFilePath,
  pluginFilePath,
  pluginTranslationFilePath,
  pluginBackupFilePath,
  listPluginFiles,
};
