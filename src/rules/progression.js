import { getCharacter, isUnlocked } from './characters.js';
import { SPECIALIZATIONS, RELICS } from './expansion.js';

// Each vow keeps what the one before it changed. Bodies stop growing tougher
// after the mist: the deeper nights send more attacks, never thicker health,
// because every extra attack is also one more to turn against the forest.
const MIST = {hp: 1.15, damage: 1.15, xpBonus: .15};
export const VOWS = {
  none: {name: '평온한 숲', hp: 1, damage: 1, xpBonus: 0, change: '평소와 같은 밤'},
  mist: {name: '짙은 안개', ...MIST, change: '적 체력 +15% · 받는 피해 +15% · 경험치 +15%'},
  pack: {name: '포위하는 밤', ...MIST, crowd: 1, change: '더 많은 적이 한꺼번에 공격해요 · 준비 중인 적은 단단해요'},
  echo: {name: '메아리치는 밤', ...MIST, crowd: 1, echo: true, change: '돌진과 내려찍기가 한 번 더 이어져요'},
  crown: {name: '군주의 밤', ...MIST, crowd: 1, echo: true, crown: true, change: '사냥개와 거인이 늘고 군주가 처음부터 격노해요'}
};
export const vowIds = Object.keys(VOWS);
export const validVow = id => typeof id === 'string' && Object.hasOwn(VOWS, id) ? id : 'none';
export const vowStats = id => VOWS[validVow(id)];
export const vowDepth = id => vowIds.indexOf(validVow(id));
// How a closed vow opens, in the player's words.
export const vowKey = id => vowDepth(id) < 2 ? '군주를 한 번 쓰러뜨리면 열려요' : `${VOWS[vowIds[vowDepth(id) - 1]].name}에서 군주를 쓰러뜨리면 열려요`;
// Felling the sovereign under one vow opens the next. `depth` is the deepest open one.
export const DEEPEST = vowIds.length - 1;
export const openDepth = profile => Math.min(DEEPEST, Math.max(profile.depth ?? 0, profile.wins > 0 ? 1 : 0));
export const canTakeVow = (profile, id) => Object.hasOwn(VOWS, id) && vowDepth(id) <= openDepth(profile);
export const primaryBranches = id => Object.keys(SPECIALIZATIONS).filter(key => SPECIALIZATIONS[key].weapon === getCharacter(id).weapon);
export function masteryProgress(profile, id) {
  const row = profile.characters?.[getCharacter(id).id];
  return [
    {id: 'branches', name: '두 전투법 익히기', current: primaryBranches(id).filter(key => row?.branches?.includes(key)).length, target: 2},
    {id: 'evolution', name: '시작 무기 진화', current: Number(!!row?.evolved), target: 1},
    {id: 'victory', name: '군주 격파', current: Number(row?.wins > 0), target: 1}
  ];
}
export const masteryCount = (profile, id) => masteryProgress(profile, id).filter(seal => seal.current >= seal.target).length;
export function validInheritance(profile, id, key) {
  return isUnlocked(profile, id) && primaryBranches(id).includes(key) && profile.buildDiscoveries?.includes(key) ? key : null;
}
export function runPreparation(profile, id = profile.selected) {
  const goal = validGoal(profile.goal);
  const conflicts = goal?.startsWith('branch:') && primaryBranches(id).includes(goal.slice(7));
  return {inheritance: conflicts ? null : validInheritance(profile, id, profile.inheritances?.[id]), rerolls: masteryCount(profile, id) === 3 ? 2 : 1, vow: canTakeVow(profile, profile.vow) ? profile.vow : 'none', goal};
}
export function validGoal(id) {
  if (typeof id !== 'string') return null;
  const [kind, key, extra] = id.split(':');
  if (extra !== undefined) return null;
  return kind === 'branch' && Object.hasOwn(SPECIALIZATIONS, key) || kind === 'evolution' && ['dawn', 'comet', 'lunar'].includes(key) || kind === 'relic' && Object.hasOwn(RELICS, key) ? id : null;
}
export function goalFound(profile, id) {
  if (!validGoal(id)) return false;
  const [kind, key] = id.split(':');
  return (kind === 'branch' ? profile.buildDiscoveries : kind === 'evolution' ? profile.discoveries : profile.relicDiscoveries).includes(key);
}
