// How hard is each vow, played by hands of different skill?
//   node scripts/depth-balance.mjs [seeds] [--vows none,mist] [--hands casual,decent,gamer] [--relics any|lure|plain] [--second sword|ember|orbit] [--carry pipe+shade]
// The hands look a short way ahead a few times a second, see everything a moment
// late and miss some warnings. They compare rules with each other; they do not
// tell how hard or how much fun a run is for a person.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createGame, startGame, updateGame, chooseUpgrade } from '../src/rules/game.js';
import { chooseRelic, chooseCurse, nearbyChest, openChest } from '../src/rules/encounters.js';
import { openLeft } from '../src/rules/openings.js';
import { VOWS } from '../src/rules/progression.js';
import { relicRole } from '../src/rules/expansion.js';
import { nightIds } from '../src/rules/nights.js';
import { createPilot } from '../src/qa/pilot.js';

const HANDS = {
  casual: { every: .45, late: .35, miss: .5, blur: 3.2, skill: .3 },
  decent: { every: .3, late: .25, miss: .25, blur: 1.6, skill: .6 },
  gamer: { every: .2, late: .2, miss: .08, blur: .6, skill: .95 },
  pilot: null // The scripted pilot of the browser tests: sees all, never late.
};
// How close each companion fights, and how close is too close.
const STANCE = { ash: { near: 40, wary: 60 }, ember: { near: 110, wary: 90 }, grove: { near: 14, wary: 14 } };
const ROUTE = { ash: 'blade', ember: 'comet', grove: 'lunar' };

function look(game, hand, held, missed, random) {
  const p = game.player, { near, wary } = STANCE[game.characterId];
  const event = game.encounters.find(e => ['available', 'active'].includes(e.state) && Math.hypot(e.x - p.x, e.y - p.y) < 420);
  let best = -Infinity, way = { x: 0, y: 0 };
  for (let i = 0; i <= 8; i++) {
    const dx = i === 8 ? 0 : Math.cos(i * Math.PI / 4), dy = i === 8 ? 0 : Math.sin(i * Math.PI / 4);
    let score = (random() * 2 - 1) * hand.blur + (dx * held.x + dy * held.y) * .8;
    for (const far of [45, 100]) {
      const x = p.x + dx * far, y = p.y + dy * far;
      for (const e of game.enemies) {
        const d = Math.hypot(x - e.x, y - e.y) - e.radius;
        if (openLeft(e, game.time) > .3) { score += Math.max(0, 1 - Math.abs(d - near) / 130) * (e.elite || e.boss ? 5 : e.type === 2 ? 3 : 1); continue; }
        if (d < wary) score -= (wary - Math.max(0, d)) / 14 * (e.boss ? 2 : 1);
        else if (e.boss && game.characterId === 'grove') score -= Math.min(3, (d - wary) / 40); // Runes reach only what is beside them.
        const threat = e.hunt ?? e.slam;
        if (threat && !missed.has(threat) && Math.hypot(x - (e.slam?.x ?? e.x), y - (e.slam?.y ?? e.y)) < 95) score -= 5;
        if (e.pattern && !missed.has(e.pattern) && Math.hypot(x - e.x, y - e.y) < 160) score -= 5;
      }
      for (const s of game.spores) if (!missed.has(s) && Math.hypot(x - s.x, y - s.y) < 50) score -= 5;
      for (const t of game.thorns) if (Math.hypot(x - t.x, y - t.y) < 40) score -= 4;
    }
    const x = p.x + dx * 80, y = p.y + dy * 80;
    let pull = 0;
    for (const gem of game.gems) { const d = Math.hypot(x - gem.x, y - gem.y); if (d < 160) pull += (1 - d / 160) * .7; }
    score += Math.min(4, pull);
    if (p.hp < p.maxHp * .7) for (const s of game.supplies) score += Math.max(0, 6 - Math.hypot(x - s.x, y - s.y) / 50);
    if (event) score += Math.max(0, 5 - Math.hypot(x - event.x, y - event.y) / 80);
    if (score > best) { best = score; way = { x: dx, y: dy }; }
  }
  return way;
}
function cut(game) {
  if (game.time < game.burst.readyAt || game.burst.active) return null;
  const p = game.player;
  // With the shade in hand, step out of a crowd and leave it the figure to strike.
  if (game.relics.includes('shade')) {
    const crowd = game.enemies.filter(e => e.hp > 0 && !e.boss && Math.hypot(e.x - p.x, e.y - p.y) < 130);
    if (crowd.length >= 5 && crowd.some(e => e.type)) {
      const x = crowd.reduce((sum, e) => sum + p.x - e.x, 0), y = crowd.reduce((sum, e) => sum + p.y - e.y, 0);
      return { x, y };
    }
  }
  const target = game.enemies.filter(e => e.hp > 0 && !e.elite && !e.boss && (e.hunt && e.hunt.age > .25 && e.hunt.age < .75 || e.slam && !e.slam.hit && e.slam.age > .25))
    .map(e => [Math.hypot(e.x - p.x, e.y - p.y), e]).filter(row => row[0] < 135).sort((a, b) => a[0] - b[0])[0]?.[1];
  return target ? { x: target.x - p.x, y: target.y - p.y } : null;
}
function pickRelic(game, relics, random) {
  const lure = game.relicChoices.filter(key => relicRole(key) === 'lure'), plain = game.relicChoices.filter(key => relicRole(key) !== 'lure');
  const pool = relics === 'lure' && lure.length ? lure : relics === 'plain' ? plain : game.relicChoices;
  return pool[Math.floor(random() * pool.length)];
}
function play({ hero, vow, night, handName, seed, relics, second, carry }) {
  const game = createGame(seed * 7 + 5, hero, 'none', null, { night, vow }), pilot = createPilot(ROUTE[hero]), hand = HANDS[handName];
  let state = seed * 9301 + 7;
  const random = () => (state = state * 1103515245 + 12345 & 0x7fffffff) / 0x7fffffff;
  const judged = new Set(), missed = new Set(), queue = [];
  let held = { x: 0, y: 0 }, next = 0, sovereign = null, fell = null;
  if (carry) game.relics = carry.split('+');
  startGame(game);
  for (let step = 0; step < 60 * 400 && game.phase !== 'ended'; step++) {
    if (game.phase === 'upgrade') {
      const wanted = second && game.ranks[second] < 3 && game.choices.includes(second) ? second : pilot.choose(game);
      chooseUpgrade(game, game.choices.includes(wanted) ? wanted : game.choices[0]); game.events.length = 0; continue;
    }
    if (game.phase === 'relic') { chooseRelic(game, pickRelic(game, relics, random)); game.events.length = 0; continue; }
    if (nearbyChest(game)) { openChest(game); chooseCurse(game, random() < .5); }
    if (!hand) held = pilot.move(game);
    else if (game.time >= next) {
      next = game.time + hand.every;
      const way = look(game, hand, held, missed, random);
      for (const e of game.enemies) for (const threat of [e.hunt, e.slam, e.pattern]) if (threat && !judged.has(threat)) { judged.add(threat); if (random() < hand.miss) missed.add(threat); }
      for (const s of game.spores) if (!judged.has(s)) { judged.add(s); if (random() < hand.miss) missed.add(s); }
      const { signature } = pilot.move(game);
      queue.push([game.time + hand.late, { ...way, ...(signature && random() < hand.skill ? { signature } : {}) }]);
    }
    while (queue.length && queue[0][0] <= game.time) held = queue.shift()[1];
    const burst = cut(game), move = burst ? { ...held, burst } : held;
    held = { x: held.x, y: held.y };
    updateGame(game, 1 / 60, move); game.events.length = 0;
    if (game.bossSpawned) sovereign ??= game.time;
    if (game.bossDefeated) fell ??= game.time;
  }
  const total = Object.values(game.damageDealt).reduce((a, b) => a + b, 0) || 1;
  return {
    won: game.outcome === 'victory', lived: game.outcome === 'survived', time: game.time, health: game.outcome === 'defeat' ? 0 : game.player.hp / game.player.maxHp,
    lure: game.damageDealt.lure / total, open: game.lured.open / total, orbit: game.damageDealt.orbit / total, fell: fell ? fell - sovereign : null,
    taken: game.damageTaken, healed: Object.values(game.healing).reduce((a, b) => a + b, 0),
    left: game.enemies.find(e => e.boss) ? game.enemies.find(e => e.boss).hp / game.enemies.find(e => e.boss).maxHp : 0
  };
}

if (!isMainThread) {
  parentPort.on('message', job => parentPort.postMessage({ job, run: play(job) }));
} else {
  const args = process.argv.slice(2), flag = (name, fallback) => { const at = args.indexOf(`--${name}`); return at < 0 ? fallback : args[at + 1]; };
  const seeds = Number(args[0]) || 6, list = (name, all) => flag(name, all.join()).split(',');
  const options = { relics: flag('relics', 'any'), second: flag('second', null), carry: flag('carry', null) }, jobs = [];
  for (const vow of list('vows', Object.keys(VOWS))) for (const handName of list('hands', Object.keys(HANDS))) for (const hero of list('heroes', Object.keys(ROUTE)))
    for (const night of nightIds) for (let seed = 1; seed <= seeds; seed++) jobs.push({ vow, handName, hero, night, seed, ...options });
  const results = new Map(), mean = (runs, key) => runs.reduce((sum, run) => sum + run[key], 0) / runs.length, percent = value => `${Math.round(value * 100)}%`.padStart(5);
  const crew = Math.max(1, Math.min(Number(process.env.ASH_BALANCE_WORKERS) || 6, availableParallelism() - 2));
  let next = 0;
  await Promise.all(Array.from({ length: crew }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url)), more = () => next < jobs.length ? worker.postMessage(jobs[next++]) : (worker.terminate(), resolve());
    worker.on('error', reject);
    worker.on('message', ({ job, run }) => {
      for (const key of [`${job.vow} ${job.handName} 전체`, `${job.vow} ${job.handName} ${job.hero}`]) results.set(key, [...results.get(key) ?? [], run]);
      more();
    });
    more();
  })));
  if (flag('wounds', null) !== null) for (const [key, runs] of results) {
    const wounds = Object.keys(runs[0].taken).map(source => [source, runs.reduce((sum, run) => sum + run.taken[source], 0) / runs.length]).filter(row => row[1] >= 1).sort((a, b) => b[1] - a[1]);
    console.log(`${key}: 회복 ${mean(runs, 'healed').toFixed(0)} · ${wounds.map(([source, amount]) => `${source} ${amount.toFixed(0)}`).join(' · ')}`);
  }
  console.log(`${jobs.length}판 · 유물 ${options.relics}${options.second ? ` · 보조 ${options.second}` : ''}${options.carry ? ` · 처음부터 ${options.carry}` : ''}`);
  console.log('서약 손놀림 동료'.padEnd(22), '승리  생존  남은체력 유인피해 빈틈피해 룬피해 군주(초) 군주남은체력');
  for (const key of [...results.keys()].sort((a, b) => Object.keys(VOWS).indexOf(a.split(' ')[0]) - Object.keys(VOWS).indexOf(b.split(' ')[0]) || a.localeCompare(b))) {
    const runs = results.get(key), beaten = runs.filter(run => run.fell !== null);
    console.log(key.padEnd(24), percent(mean(runs, 'won')), percent(mean(runs, 'lived')), percent(mean(runs, 'health')), ' ', percent(mean(runs, 'lure')), '  ', percent(mean(runs, 'open')), '  ', percent(mean(runs, 'orbit')), '  ', beaten.length ? mean(beaten, 'fell').toFixed(1) : '-', percent(mean(runs, 'left')));
  }
}
