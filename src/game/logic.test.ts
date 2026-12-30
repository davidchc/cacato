import assert from 'node:assert/strict';
import { createDefaultSave, SAFE_CORRIDOR_WIDTH } from './config';
import {
  calculateStars,
  clampScore,
  computeCollectScore,
  computeComboMultiplier,
  evaluateAchievements,
  findSafeHazardTargetX,
  sweptCircleIntersectsAABB,
} from './logic';
import { ObjectPool } from './pool';

function run(name: string, fn: () => void) {
  fn();
  console.log(`PASS: ${name}`);
}

run('clampScore never allows negative values', () => {
  assert.equal(clampScore(-25), 0);
  assert.equal(clampScore(0), 0);
  assert.equal(clampScore(142.6), 143);
});

run('combo multiplier scales progressively', () => {
  assert.equal(computeComboMultiplier(1), 1.0);
  assert.equal(computeComboMultiplier(4), 1.3);
  assert.equal(computeComboMultiplier(8), 1.6);
  assert.equal(computeComboMultiplier(12), 2.0);
  assert.equal(computeCollectScore(10, 8, 1.0), 16);
});

run('sweptCircleIntersectsAABB catches fast falling items without tunneling', () => {
  const basket = { x: 200, y: 680, w: 80, h: 36 };
  // Skips right across basket between frames
  assert.equal(sweptCircleIntersectsAABB(240, 620, 240, 760, 18, basket), true);
  // Completely misses to the left
  assert.equal(sweptCircleIntersectsAABB(100, 620, 100, 760, 18, basket), false);
});

run('calculateStars rewards full lives and strong combos', () => {
  assert.equal(calculateStars(0, 3, 10), 0);
  assert.equal(calculateStars(3, 3, 1), 3);
  assert.equal(calculateStars(2, 3, 6), 3);
  assert.equal(calculateStars(2, 3, 2), 2);
  assert.equal(calculateStars(1, 3, 2), 1);
});

run('findSafeHazardTargetX blocks impossible hazard walls', () => {
  const active = [
    { targetX: 160, timeToGround: 1.5 },
    { targetX: 320, timeToGround: 1.5 },
  ];
  // Check wide gap stays safe
  const res = findSafeHazardTargetX(240, active, 1.5, SAFE_CORRIDOR_WIDTH);
  assert.equal(res, 240);

  // Tight wall across entire screen should return null
  const tight = [
    { targetX: 90, timeToGround: 1.2 },
    { targetX: 240, timeToGround: 1.2 },
  ];
  const blocked = findSafeHazardTargetX(390, tight, 1.2, 160);
  assert.equal(blocked, null);
});

run('evaluateAchievements unlocks expected milestones', () => {
  const save = createDefaultSave();
  save.stats.totalBananas = 1;
  save.stats.totalGolden = 5;
  save.stats.maxCombo = 8;
  save.phases[8] = { completed: true, stars: 3, bestScore: 900 };
  const unlocked = evaluateAchievements(save);
  assert.ok(unlocked.includes('first_banana'));
  assert.ok(unlocked.includes('golden_collector'));
  assert.ok(unlocked.includes('combo_king'));
  assert.ok(unlocked.includes('caquito_champion'));
});

run('ObjectPool reuses released objects without extra allocations', () => {
  let created = 0;
  const pool = new ObjectPool(
    () => ({ id: ++created, val: 0 }),
    (obj) => {
      obj.val = 0;
    },
    2
  );
  const a = pool.acquire();
  a.val = 42;
  pool.release(a);
  const b = pool.acquire();
  assert.equal(b.id, a.id);
  assert.equal(b.val, 0);
  assert.equal(created, 2);
});

console.log('All Cacato unit tests passed.');
