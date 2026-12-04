import * as migration_20261204_103907_initial from './20261204_103907_initial';

export const migrations = [
  {
    up: migration_20261204_103907_initial.up,
    down: migration_20261204_103907_initial.down,
    name: '20261204_103907_initial',
  },
];
