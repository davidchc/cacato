import { BASKETS, HATS, SAFE_CORRIDOR_WIDTH, SCARVES, WORLD_WIDTH } from './config';
import type { AABB, PositiveItemType, SaveData } from './types';

export function clampScore(score: number): number {
  return Math.max(0, Math.round(score));
}

export function computeComboMultiplier(combo: number): number {
  if (combo >= 12) return 2.0;
  if (combo >= 8) return 1.6;
  if (combo >= 4) return 1.3;
  return 1.0;
}

export function computeCollectScore(
  basePoints: number,
  combo: number,
  difficultyMult: number
): number {
  return Math.round(basePoints * computeComboMultiplier(combo) * difficultyMult);
}

export function intersectsAABB(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Checks whether a falling object traveling from (prevX, prevY) to (nextX, nextY)
 * hits the target AABB to prevent fast objects from tunneling through the basket.
 */
export function sweptCircleIntersectsAABB(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  radius: number,
  box: AABB
): boolean {
  const minX = Math.min(prevX, nextX) - radius;
  const maxX = Math.max(prevX, nextX) + radius;
  const minY = Math.min(prevY, nextY) - radius;
  const maxY = Math.max(prevY, nextY) + radius;
  return (
    maxX > box.x &&
    minX < box.x + box.w &&
    maxY > box.y &&
    minY < box.y + box.h
  );
}

export function calculateStars(
  livesRemaining: number,
  maxLives: number,
  maxComboRun: number
): number {
  if (livesRemaining <= 0) return 0;
  const ratio = livesRemaining / Math.max(1, maxLives);
  if (ratio >= 0.99 || (ratio >= 0.65 && maxComboRun >= 5)) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

export function pickWeightedItem<T extends string>(
  weights: Partial<Record<T, number>>,
  rng: () => number = Math.random
): T {
  const entries = Object.entries(weights) as Array<[T, number]>;
  let total = 0;
  for (let i = 0; i < entries.length; i++) {
    total += Math.max(0, entries[i][1] ?? 0);
  }
  if (total <= 0) {
    return entries[0][0];
  }
  let roll = rng() * total;
  for (let i = 0; i < entries.length; i++) {
    roll -= Math.max(0, entries[i][1] ?? 0);
    if (roll <= 0) return entries[i][0];
  }
  return entries[entries.length - 1][0];
}

export function adjustPowerupWeights(
  base: Partial<Record<PositiveItemType, number>>,
  powerupMult: number,
  needsHeart: boolean
): Partial<Record<PositiveItemType, number>> {
  const out: Partial<Record<PositiveItemType, number>> = { ...base };
  if (out.shield) out.shield = out.shield * powerupMult;
  if (out.clock) out.clock = out.clock * powerupMult;
  if (out.basket) out.basket = out.basket * powerupMult;
  if (out.heart) {
    out.heart = needsHeart ? out.heart * powerupMult * 1.45 : out.heart * 0.2;
  }
  return out;
}

/**
 * Ensures there is always a safe navigable corridor for Cacato when spawning
 * a new hazard from Caquito. Returns a safe target X or null if this wave is already full.
 */
export function findSafeHazardTargetX(
  desiredX: number,
  activeHazardTargets: Array<{ targetX: number; timeToGround: number }>,
  estimatedTimeToGround: number,
  corridorWidth: number = SAFE_CORRIDOR_WIDTH,
  margin = 44
): number | null {
  const clamped = Math.max(margin, Math.min(WORLD_WIDTH - margin, desiredX));
  const nearHazards = activeHazardTargets.filter(
    (h) => Math.abs(h.timeToGround - estimatedTimeToGround) < 0.72
  );

  // Too many simultaneous hazards reaching ground together
  if (nearHazards.length >= 2) {
    // Verify at least one safe gap still exists even after adding desiredX
    const sorted = [...nearHazards.map((h) => h.targetX), clamped].sort((a, b) => a - b);
    let maxGap = Math.max(sorted[0] - 0, WORLD_WIDTH - sorted[sorted.length - 1]);
    for (let i = 1; i < sorted.length; i++) {
      maxGap = Math.max(maxGap, sorted[i] - sorted[i - 1]);
    }
    if (maxGap < corridorWidth) {
      return null;
    }
  }

  return clamped;
}

export function evaluateAchievements(save: SaveData): string[] {
  const unlocked = new Set(save.achievements);
  const newly: string[] = [];

  const grant = (id: string, condition: boolean) => {
    if (condition && !unlocked.has(id)) {
      unlocked.add(id);
      newly.push(id);
    }
  };

  const completedCount = Object.values(save.phases).filter((p) => p.completed).length;
  const totalStars = Object.values(save.phases).reduce((sum, p) => sum + p.stars, 0);

  grant('first_banana', save.stats.totalBananas >= 1);
  grant('banana_master', save.stats.totalBananas >= 150);
  grant('dodger', save.stats.totalDodged >= 25);
  grant('golden_collector', save.stats.totalGolden >= 5);
  grant('forest_adventurer', completedCount >= 4);
  grant('caquito_champion', Boolean(save.phases[8]?.completed));
  grant('combo_king', save.stats.maxCombo >= 8);
  grant('infinite_explorer', save.stats.infiniteBest >= 400);
  grant('perfect_run', save.stats.noHitLevel);
  grant('star_hunter', totalStars >= 15);

  if (newly.length > 0) {
    save.achievements = Array.from(unlocked);
  }
  return newly;
}

export function sanitizeCustomization(save: SaveData): void {
  const hatOk = HATS.some((h) => h.id === save.customization.hat && h.isUnlocked(save));
  const scarfOk = SCARVES.some((s) => s.id === save.customization.scarf && s.isUnlocked(save));
  const basketOk = BASKETS.some((b) => b.id === save.customization.basket && b.isUnlocked(save));
  if (!hatOk) save.customization.hat = 'none';
  if (!scarfOk) save.customization.scarf = 'green';
  if (!basketOk) save.customization.basket = 'vine';
}
