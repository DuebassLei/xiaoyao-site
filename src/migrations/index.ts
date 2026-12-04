import * as migration_20261204_103907_initial from './20261204_103907_initial';
import * as migration_20261204_132642_add_resources from './20261204_132642_add_resources';

export const migrations = [
  {
    up: migration_20261204_103907_initial.up,
    down: migration_20261204_103907_initial.down,
    name: '20261204_103907_initial',
  },
  {
    up: migration_20261204_132642_add_resources.up,
    down: migration_20261204_132642_add_resources.down,
    name: '20261204_132642_add_resources'
  },
];
