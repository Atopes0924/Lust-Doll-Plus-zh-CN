/** 命令行参数解析（各入口脚本共用） */

function parseCommonArgs(argv, defaults = {}) {
  const opts = {
    file: null,
    forceBackup: false,
    scope: 'all', // all | data | plugins
    quiet: false,
    ...defaults,
  };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--file' && argv[i + 1]) {
      opts.file = argv[i + 1];
      i += 1;
    } else if (arg === '--force-backup') {
      opts.forceBackup = true;
    } else if (arg === '--data-only' || arg === '--data') {
      opts.scope = 'data';
    } else if (arg === '--plugins-only' || arg === '--plugins') {
      opts.scope = 'plugins';
    } else if (arg === '--quiet' || arg === '-q') {
      opts.quiet = true;
    } else if (!arg.startsWith('-') && !opts.file && (arg.endsWith('.json') || arg.endsWith('.js'))) {
      opts.file = arg;
    }
  }

  if (opts.file) {
    if (opts.file.endsWith('.js')) opts.scope = 'plugins';
    else if (opts.scope === 'all') opts.scope = 'data';
  }
  return opts;
}

function runData(opts) {
  return opts.scope === 'all' || opts.scope === 'data';
}

function runPlugins(opts) {
  return opts.scope === 'all' || opts.scope === 'plugins';
}

function banner(title) {
  console.log('========================================');
  console.log(`  LDP 汉化包 - ${title}`);
  console.log('========================================');
}

module.exports = { parseCommonArgs, runData, runPlugins, banner };
