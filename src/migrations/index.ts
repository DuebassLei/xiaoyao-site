import * as migration_20261204_103907_initial from './20261204_103907_initial';
import * as migration_20261204_132642_add_resources from './20261204_132642_add_resources';
import * as migration_20261205_051721_add_wechat_accounts from './20261205_051721_add_wechat_accounts';
import * as migration_20261210_084340 from './20261210_084340';

export const migrations = [
  {
    up: migration_20261204_103907_initial.up,
    down: migration_20261204_103907_initial.down,
    name: '20261204_103907_initial',
  },
  {
    up: migration_20261204_132642_add_resources.up,
    down: migration_20261204_132642_add_resources.down,
    name: '20261204_132642_add_resources',
  },
  {
    up: migration_20261205_051721_add_wechat_accounts.up,
    down: migration_20261205_051721_add_wechat_accounts.down,
    name: '20261205_051721_add_wechat_accounts',
  },
  {
    up: migration_20261210_084340.up,
    down: migration_20261210_084340.down,
    name: '20261210_084340'
  },
];
