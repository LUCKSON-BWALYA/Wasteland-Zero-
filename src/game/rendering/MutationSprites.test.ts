import test from 'node:test';
import assert from 'node:assert/strict';
import { MUTATION_LIST } from '../data/mutations';
import { MUTATION_GRIDS, MUTATION_PALETTE } from './MutationSprites';

test('Phase 3 mutation artwork covers all 10 mutations with valid 16x16 pixel grids', () => {
  assert.equal(MUTATION_LIST.length, 10);

  for (const m of MUTATION_LIST) {
    assert.ok(['Combat', 'Survival', 'Utility'].includes(m.category), `Invalid category for ${m.id}`);
    const grid = MUTATION_GRIDS[m.id];
    assert.ok(grid, `Missing MUTATION_GRIDS entry for ${m.id}`);
    assert.equal(grid.length, 16, `${m.id} must have 16 rows`);
    let paintedPixels = 0;

    for (let y = 0; y < grid.length; y++) {
      assert.equal(grid[y].length, 16, `${m.id} row ${y} must have 16 cols`);
      for (const ch of grid[y]) {
        if (ch !== '.' && ch !== ' ') {
          assert.ok(MUTATION_PALETTE[ch], `${m.id} uses unknown palette token '${ch}'`);
          paintedPixels++;
        }
      }
    }
    assert.ok(paintedPixels >= 40, `${m.id} sprite should contain rich pixel detail`);
  }
});
