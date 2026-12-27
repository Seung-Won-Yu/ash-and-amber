// One rule joins every fight: an enemy's attack strikes whatever stands in it,
// not only the player. A creature that has just finished an attack, had one cut
// short, or been struck by another is open for a moment, and every weapon cuts
// deeper. Dodging therefore aims the forest at itself instead of only escaping.
import { huntRule } from './enemies.js';
import { BOSS, strikeEnd } from './boss.js';

export const OPENING = { damage: 1.75, struck: 1.6, cut: 1.2, runes: 1.4 };
export const NEEDLE = { damage: 2.2, longer: .8 };
const needled = game => game.relics.includes('needle');
export const openingDamage = game => needled(game) ? NEEDLE.damage : OPENING.damage;
// The player's own doing opens a creature: baited, cut short, or worn by runes.
export function openUp(game, enemy, kind) {
  enemy.openUntil = Math.max(enemy.openUntil ?? 0, game.time + OPENING[kind] + (needled(game) ? NEEDLE.longer : 0));
}
// Runes wear down whatever is too big to fall at once. It is why a rune is worth
// carrying beside another weapon: it makes the moment the other one waits for.
export const RUNE_WEAR = { touches: 5, rest: 4 };
export function wearDown(game, enemy) {
  if (enemy.hp <= 0 || !(enemy.type === 2 || enemy.elite || enemy.boss) || game.time < (enemy.wornUntil ?? 0) || openLeft(enemy, game.time) > 0) return;
  enemy.worn = (enemy.worn ?? 0) + 1;
  if (enemy.worn < RUNE_WEAR.touches) return;
  enemy.worn = 0;
  enemy.wornUntil = game.time + OPENING.runes + RUNE_WEAR.rest;
  openUp(game, enemy, 'runes');
  game.events.push('rune-open');
}
// Bark turns weapons aside until its wearer is open. It is why a slam is worth
// waiting for, and why cutting blindly at a giant is slow work.
export const BARK = .65;
export const barkOf = enemy => enemy.type === 2 && !enemy.boss ? BARK : 1;
// Damage dealt to other creatures. It grows with the minute as their health does.
const BLOW = { hunt: 20, fang: 60, slam: 70, root: 110, charge: 120, quake: 90 };
export const blowDamage = (kind, time) => BLOW[kind] * (1 + time / 270);

// Seconds left of the opening, or 0. Drawing and damage read the same answer.
export function openLeft(enemy, time) {
  let left = (enemy.openUntil ?? 0) - time;
  const { hunt, slam, pattern } = enemy;
  if (hunt) {
    const rule = huntRule(enemy), landed = rule.windup + rule.duration;
    if (hunt.age >= landed) left = Math.max(left, landed + rule.recovery - hunt.age);
  }
  if (slam?.hit) left = Math.max(left, slam.windup + slam.recovery - slam.age);
  if (enemy.champion === 'bloom') left = Math.max(left, enemy.bloomUntil - time);
  if (enemy.boss && pattern) {
    const landed = strikeEnd(pattern);
    if (pattern.age >= landed) left = Math.max(left, landed + BOSS.recovery - pattern.age);
  }
  return Math.max(0, left);
}
// A strip swept by a body moving from `from` to `to` along `angle`.
export function sweeps(origin, angle, from, to, half, target) {
  const x = target.x - origin.x, y = target.y - origin.y, c = Math.cos(angle), s = Math.sin(angle);
  const along = x * c + y * s, across = -x * s + y * c;
  return Math.hypot(along - Math.max(from, Math.min(to, along)), across) <= half + target.radius * .7;
}
