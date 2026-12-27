import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, startGame, updateGame, spawnEnemy, spawnBoss } from '../src/rules/game.js';
import { HOUND, GIANT, ECHO, RESOLVE, SHADE, activeThreats } from '../src/rules/enemies.js';
import { OPENING, NEEDLE, RUNE_WEAR, blowDamage, openLeft } from '../src/rules/openings.js';
import { NIGHTS, createNight, deepenNight } from '../src/rules/nights.js';
import { VOWS, vowIds, vowKey, canTakeVow, openDepth } from '../src/rules/progression.js';
import { createProfile, normalizeProfile, recordRun } from '../src/rules/profile.js';
import { campMission } from '../src/screens/camp.js';
import { resultTakeaway } from '../src/screens/result.js';
import { collectionArt } from '../src/screens/collection-art.js';

const near = (a, b, slack = 1e-6) => assert.ok(Math.abs(a - b) < slack, `${a} ≈ ${b}`);
// A quiet field: nothing arrives, nothing swings, the player cannot be hurt.
function field(vow = 'none', relics = [], character = 'ash') {
  const g = createGame(5, character, 'none', null, { vow, night: 'moon' });
  startGame(g);
  Object.assign(g, { spawnClock: 999, nextElite: 999, xpNeed: 1e9, time: 100, swordClock: 999, emberClock: 999, relics, enemies: [] });
  g.swarms.next = 99; g.ranks.sword = g.ranks.ember = g.ranks.orbit = 0; g.player.invincible = 999;
  return g;
}
const run = (g, seconds, move = { x: 0, y: 0 }, each) => { for (let i = 0; i < seconds * 60; i++) { updateGame(g, 1 / 60, move); each?.(g); } };
const creature = (g, type, x, y, more = {}) => Object.assign(spawnEnemy(g, type, false, { x, y }), { speed: 0, hp: 5000, maxHp: 5000, huntClock: 999, attackClock: 999 }, more);
const won = (vow, runId = `win-${vow}`, character = 'ash') => Object.assign(createGame(3, character, 'none', null, { vow }), { phase: 'ended', outcome: 'victory', runId });

test('each vow opens the next one, and choosing a darker night is always the player\'s own', () => {
  let profile = createProfile();
  assert.deepEqual(vowIds, ['none', 'mist', 'pack', 'echo', 'crown']);
  for (const [step, vow] of vowIds.entries()) {
    assert.deepEqual(vowIds.filter(id => canTakeVow(profile, id)), vowIds.slice(0, step + 1));
    const saved = recordRun(profile, won(vow)); profile = saved.profile;
    assert.equal(saved.vow, vowIds[step + 1] ?? null);
    assert.equal(profile.vow, 'none'); // Winning never moves the choice.
    assert.equal(profile.characters.ash.deepest, step);
  }
  assert.equal(profile.characters.ash.vowWins, 4);
  assert.equal(recordRun(profile, won('mist', 'again')).vow, null);
  assert.equal(recordRun(profile, Object.assign(won('crown', 'lost'), { outcome: 'defeat' })).profile.characters.ash.vowWins, 4);
  assert.match(vowKey('mist'), /군주를 한 번/); assert.match(vowKey('echo'), /포위하는 밤에서/);
});

test('saves from before the deeper nights keep their records and open what they earned', () => {
  const row = { runs: 4, wins: 2, bestKills: 700, bestTime: 300 };
  const older = (wins, vowWins) => normalizeProfile({ version: 1, wins, vow: 'mist', runs: 4, characters: { ember: { ...row, wins, vowWins } }, history: [{ character: 'ember', vow: 'mist', outcome: 'victory' }] });
  assert.equal(openDepth(older(0, 0)), 0); assert.equal(older(0, 0).vow, 'none');
  assert.equal(openDepth(older(2, 0)), 1); assert.equal(older(2, 0).vow, 'mist'); assert.equal(older(2, 0).characters.ember.deepest, 0);
  assert.equal(openDepth(older(2, 1)), 2); assert.equal(older(2, 1).characters.ember.deepest, 1); assert.equal(older(2, 1).history[0].vow, 'mist');
  const kept = older(2, 1); assert.deepEqual(normalizeProfile(JSON.parse(JSON.stringify(kept))), kept);
  assert.equal(normalizeProfile({ version: 1, wins: 1, depth: 99 }).depth, 4);
  assert.equal(normalizeProfile({ version: 1, wins: 0, depth: 'x', vow: 'crown' }).vow, 'none');
});

test('bodies stop growing tougher after the mist; only the attacks multiply', () => {
  for (const id of ['pack', 'echo', 'crown']) for (const key of ['hp', 'damage', 'xpBonus']) assert.equal(VOWS[id][key], VOWS.mist[key]);
  for (const id of Object.keys(NIGHTS)) {
    const night = createNight(id, () => .5), calm = deepenNight(night, VOWS.none), mist = deepenNight(night, VOWS.mist);
    assert.deepEqual(mist, calm); assert.equal(calm.threats, 3); assert.equal(calm.slams, night.slams); assert.equal(calm.waves, night.waves); assert.equal(calm.resolve, false);
    const pack = deepenNight(night, VOWS.pack), crown = deepenNight(night, VOWS.crown);
    assert.ok(pack.hunts > calm.hunts && pack.slams > calm.slams && pack.threats > calm.threats);
    assert.ok(crown.sovereign); assert.equal(crown.waves[0].mushroom, (night.waves ?? crown.waves)[0].mushroom);
    for (const wave of crown.waves) assert.ok(wave.mushroom > 0 && wave.mushroom + wave.hound <= 1 + 1e-9);
  }
  const attackers = vow => { const g = field(vow); for (let i = 0; i < 10; i++) creature(g, 1, Math.cos(i) * 150, Math.sin(i) * 150, { huntClock: 0 }); updateGame(g, 1 / 60); return activeThreats(g); };
  assert.equal(attackers('none'), HOUND.limit); assert.equal(attackers('pack'), HOUND.limit + 2);
});

test('on a deeper night a creature that is taking aim holds, but a baited blow or a breakthrough still stops it', () => {
  const struck = vow => {
    const g = field(vow, [], 'ash'); Object.assign(g.ranks, { sword: 1 }); g.swordClock = 0;
    const hound = creature(g, 1, 60, 0, { hunt: { x: 60, y: 0, angle: Math.PI, age: .01, hit: true, tally: { ids: [], fallen: 0 } } });
    run(g, .35); return 5000 - hound.hp;
  };
  near(struck('pack') / struck('mist'), RESOLVE);
  // A gold ring keeps its promise even when its creature is already aiming again.
  const ringed = field('pack', [], 'ash'); ringed.ranks.sword = 1; ringed.swordClock = 0;
  const open = creature(ringed, 1, 60, 0, { openUntil: ringed.time + 9, hunt: { x: 60, y: 0, angle: Math.PI, age: .01, hit: true, tally: { ids: [], fallen: 0 } } });
  run(ringed, .35); near((5000 - open.hp) / struck('mist'), OPENING.damage, .01);
  const g = field('pack'), giant = creature(g, 2, 60, 0, { slam: { x: 0, y: 0, age: .1, hit: false, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery } });
  updateGame(g, 1 / 60, { x: 0, y: 0, burst: { x: 1, y: 0 } }); run(g, .25);
  assert.equal(giant.slam, null); assert.ok(openLeft(giant, g.time) > 0);
});

test('an echoing lunge and slam come exactly once more, warned again and aimed at where the player is now', () => {
  const g = field('echo'), hound = creature(g, 1, -120, 0, { huntClock: 0 });
  run(g, HOUND.windup + HOUND.duration + .05);
  assert.ok(hound.hunt.echo); near(hound.hunt.angle, Math.atan2(g.player.y - hound.hunt.y, g.player.x - hound.hunt.x), .3);
  assert.ok(HOUND.windup * (1 - ECHO.from) >= .5, 'the second lunge is still warned for half a second');
  assert.equal(openLeft(hound, g.time), 0);
  run(g, HOUND.windup * (1 - ECHO.from) + HOUND.duration + .1); assert.ok(openLeft(hound, g.time) > 0, 'the rest comes after the second');
  run(g, HOUND.recovery); assert.equal(hound.hunt, null);

  const h = field('echo'), giant = creature(h, 2, 60, -60, { attackClock: 0 }); let slams = 0;
  run(h, GIANT.windup + .05, { x: 1, y: 0 }, () => { slams += h.events.filter(e => e === 'slam').length; h.events.length = 0; });
  assert.ok(giant.slam.echo && !giant.slam.hit); assert.ok(giant.slam.x > 100, 'the second follows the player');
  run(h, 3, { x: 0, y: 0 }, () => { slams += h.events.filter(e => e === 'slam').length; h.events.length = 0; }); assert.equal(slams, 2);
  // Getting well away earns the rest early: nothing lands where its owner could not reach.
  const far = field('echo'), slow = creature(far, 2, 60, -60, { attackClock: 0 }); far.player.x = 0;
  run(far, .1); far.player.y = 400; run(far, GIANT.windup); assert.ok(slow.slam.hit && !slow.slam.echo); assert.ok(openLeft(slow, far.time) > 0);
  const calm = field('pack'); creature(calm, 1, -120, 0, { huntClock: 0 }); run(calm, HOUND.windup + HOUND.duration + .05); assert.ok(!calm.enemies[0].hunt.echo);
});

test('under the crown the sovereign wakes enraged with a rite, even on the plain moon', () => {
  const g = field('crown'), boss = spawnBoss(g); g.bossSpawned = true;
  run(g, 2); assert.ok(boss.enraged); assert.ok(g.events.includes('boss-rite')); assert.equal(g.night.sovereign, 'giant');
  const calm = field('echo'), other = spawnBoss(calm); calm.bossSpawned = true; run(calm, 2); assert.ok(!other.enraged);
});

test('the pipe doubles baited blows, and the needle widens and deepens every opening the player makes', () => {
  const baited = relics => {
    const g = field('none', relics); g.player.x = 300;
    creature(g, 2, 0, -90, { slam: { x: 0, y: 0, age: GIANT.windup - .01, hit: false, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery } });
    const victim = creature(g, 0, 10, 0); run(g, .05); return { g, victim };
  };
  const plain = baited([]), pipe = baited(['pipe']), needle = baited(['needle']);
  near(5000 - plain.victim.hp, blowDamage('slam', plain.g.time - .02), 1); near((5000 - pipe.victim.hp) / (5000 - plain.victim.hp), 2, .01);
  near(needle.victim.openUntil - plain.victim.openUntil, NEEDLE.longer);
  assert.ok(NEEDLE.damage > OPENING.damage);
});

test('a breakthrough leaves a shade that hunters and giants strike instead of the player, but never the sovereign', () => {
  const g = field('none', ['shade']), hound = creature(g, 1, -150, 0), giant = creature(g, 2, 0, -100), boss = spawnBoss(g);
  Object.assign(boss, { x: 200, y: 200, entrance: 0, attackClock: 0 });
  updateGame(g, 1 / 60, { x: 0, y: 0, burst: { x: 0, y: 1 } });
  assert.deepEqual([g.shade.x, g.shade.y], [0, 0]); run(g, .6);
  assert.ok(g.player.y > 100); near(hound.hunt.angle, 0, .01); assert.deepEqual([giant.slam.x, giant.slam.y], [0, 0]);
  const bloom = field('none', ['shade']); Object.assign(creature(bloom, 0, 60, -120), { elite: true, champion: 'bloom', bloomClock: 0 });
  bloom.shade = { x: 0, y: 0, facing: 1, from: 100, until: 102 }; bloom.player.y = 160; run(bloom, .05);
  assert.ok(bloom.spores.some(s => Math.hypot(s.x, s.y) < 1), 'the spore crown sows around the shade as well');
  near(boss.pattern.angle, Math.atan2(g.player.y - boss.pattern.y, g.player.x - boss.pattern.x), .6);
  run(g, SHADE.seconds); const late = creature(g, 1, -150, 100, { huntClock: 0 }); hound.hunt = giant.slam = null; run(g, .05);
  near(late.hunt.angle, Math.atan2(g.player.y - 100, 150), .05);
  const without = field('none', []); updateGame(without, 1 / 60, { x: 0, y: 0, burst: { x: 0, y: 1 } }); assert.equal(without.shade, null);
});

test('five rune touches open whatever is too big to fall at once, then it needs a rest', () => {
  const g = field('none', [], 'grove'); Object.assign(g.ranks, { orbit: 3 });
  const giant = creature(g, 2, 74, 0), mushroom = creature(g, 0, -74, 0); let opened = 0, before = 0;
  run(g, 14, { x: 0, y: 0 }, () => { opened += g.events.filter(e => e === 'rune-open').length; g.events.length = 0; before = Math.max(before, openLeft(mushroom, g.time)); giant.x = 74; mushroom.x = -74; giant.y = mushroom.y = 0; });
  assert.ok(opened >= 1 && opened <= 14 / RUNE_WEAR.rest + 1, `${opened}`); assert.equal(before, 0); assert.ok(giant.wornUntil > 0);
});

test('the lobby points at the next night and the result offers the one a victory has opened', () => {
  const profile = createProfile(); Object.assign(profile, { wins: 3, depth: 2, bestTime: 300, totalKills: 9000, altarRuns: 4, runs: 9, buildDiscoveries: ['sweep', 'wildfire'], relicDiscoveries: ['dew'] }); profile.characters.ash.wins = 3; profile.characters.ash.deepest = 1;
  assert.equal(new Set(vowIds.map((_, i) => collectionArt(`moon${i}`))).size, vowIds.length);
  assert.equal(campMission(profile).vow, 'pack');
  const game = won('pack'), saved = recordRun(profile, game), { feature, counts } = resultTakeaway(game, saved.profile, saved);
  assert.equal(feature.vow, 'echo'); assert.equal(feature.preparation, 'vow'); assert.ok(counts.some(row => row.label === '새 서약'));
});
