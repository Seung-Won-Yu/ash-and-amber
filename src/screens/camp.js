// The lobby: who goes, what they take, and what earlier runs have left behind.
import { CHARACTERS, getCharacter, isUnlocked, unlockProgress } from '../rules/characters.js';
import { SPECIALIZATIONS, SPECIALIZATION_RANK, SPECIALIZATION_LEVEL, RELICS } from '../rules/expansion.js';
import { experimentProgress } from '../rules/experiments.js';
import { UPGRADE_META, EVOLUTIONS } from '../rules/game.js';
import { goalMeta } from '../rules/goals.js';
import { CHALLENGES, KEEPSAKES, challengeProgress, completedChallenges, canEquipKeepsake } from '../rules/journey.js';
import { NIGHTS, nightFor, nightIds } from '../rules/nights.js';
import { primaryBranches, validInheritance, masteryProgress, masteryCount, VOWS, vowIds, vowDepth, vowKey, openDepth, canTakeVow, vowStats } from '../rules/progression.js';
import { SIGNATURES, signatureDescription } from '../rules/signature.js';
import { appHeader, appNavigation } from './app-shell.js';
import { codexEntries } from './codex.js';
import { collectionArt } from './collection-art.js';
import { markup, each, when, formatTime } from './markup.js';
import { preparationPreview, experiencePreview, keepsakeComparison } from './preparation-preview.js';

const OUTCOMES = { victory: '군주 격파', survived: '생존', defeat: '쓰러짐' };
const RHYTHM = {
  ash: '검을 맞혀 충전한 뒤, E로 무리를 관통하세요.',
  ember: '움직여 충전한 뒤, E로 무리가 모인 곳을 겨냥하세요.',
  grove: '룬 적중과 처치로 충전한 뒤, E로 위험한 순간을 버티세요.'
};
const CHOSEN = '<b class="selection-mark" aria-hidden="true">✓</b>';
// A number stays on the same line as the words it belongs to.
const unbroken = text => text.split(' · ').map(part => part.replaceAll(' ', '\u00a0')).join(' · ');
const line = text => `<p class="record-line">${text}</p>`;

export function portrait(id) {
  const hero = getCharacter(id);
  return `<div class="companion-art" role="img" aria-label="${hero.name}" style="--portrait-ratio:${hero.artRatio};background-image:url('${import.meta.env.BASE_URL}art/${hero.art}')"></div>`;
}
export const storageNotice = warning => warning ? `<p class="storage-note" role="status">${warning}</p>` : '';

// One target serves departure, journal and results; explicit collection goals win.
export function campMission(profile) {
  const entries = codexEntries(profile);
  const entryMission = (entry, label) => ({id: entry.id, title: entry.name, detail: entry.hint, label});
  const explicit = entries.find(e => e.id === profile.goal) ?? entries.find(e => e.id === `branch:${profile.experiment}`);
  if (explicit) return entryMission(explicit, '이번 판 목표');
  const companion = entries.find(e => e.group === 'companions' && !e.found);
  if (companion) return {...entryMission(companion, '다음 해금'), title: `${companion.name} 합류`, detail: unlockProgress(profile, companion.id.split(':')[1])};
  const challenge = CHALLENGES.find(c => challengeProgress(profile, c) < c.target);
  if (challenge) return {id: `keepsake:${challenge.reward}`, title: KEEPSAKES[challenge.reward].name, detail: `${challenge.name} ${challengeProgress(profile, challenge)}/${challenge.target} · ${challenge.description}`, label: '다음 보상'};
  // With companions and keepsakes earned, the next darker night leads.
  const next = vowIds[openDepth(profile)], conquered = Math.max(...Object.values(profile.characters).map(row => row.deepest));
  if (vowDepth(next) > conquered) return {id: `moon${vowDepth(next)}`, title: next === profile.vow ? `${VOWS[next].name} 격파` : VOWS[next].name, detail: VOWS[next].change, label: '다음 서약', preparation: 'vow', vow: next};
  const missing = entries.find(e => !e.found);
  return missing ? entryMission(missing, '도감 추천') : {id:`companion:${profile.selected}`,title:'동료의 숙련 인장',detail:'다른 동료로 전투법·진화·군주 격파에 도전하세요.',label:'다음 목표'};
}
export function nextGoal(profile) {
  const mission = campMission(profile);
  return `${mission.title} · ${mission.detail}`;
}

// The first night is the taught one, so a new player meets no extra term.
function tonight(profile) {
  const night = NIGHTS[nightFor(profile)];
  return night ? `<p class="camp-night"><small>오늘 밤</small><strong>${night.name}</strong><span>${night.line}</span></p>` : '';
}

function companionCard(game, profile, hero) {
  const unlocked = isUnlocked(profile, hero.id), selected = game.characterId === hero.id;
  return markup`
    <button class="companion-card" data-character="${hero.id}" aria-pressed="${selected}" ${unlocked ? '' : 'disabled'} style="--tone:${hero.color}">
      ${portrait(hero.id)}
      <span class="companion-copy">
        <strong>${hero.name}</strong>
        <span>${!unlocked ? unlockProgress(profile, hero.id) : selected ? '선택한 동료' : hero.title}</span>
      </span>
    </button>`;
}

function companionStage(game, profile) {
  const hero = getCharacter(game.characterId), ready = preparationPreview(game), heroes = Object.values(CHARACTERS);
  const stats = [['hp', '체력'], ['speed', '이동'], ['magnet', '수집']];
  return markup`
    <aside class="camp-stage" aria-label="선택한 동료와 전투 방식">
      <div class="camp-scene" aria-hidden="true">
        <img class="hero-art camp-portrait" src="${import.meta.env.BASE_URL}art/portrait-${hero.id}-v1.webp" width="1024" height="1536" alt="" decoding="async">
      </div>
      ${tonight(profile)}
      <div class="camp-stage-caption">
        <small>${UPGRADE_META[hero.weapon].name} · 1단계로 출발</small>
        <strong>${hero.name}</strong>
        <span>${hero.title}</span>
        <dl class="departure-stats" aria-label="현재 출발 능력">
          ${each(stats, ([key, label]) => `<div><dt>${label}</dt><dd data-departure-stat="${key}">${ready[key]}</dd></div>`)}
        </dl>
      </div>
      <div class="companion-roster">
        <div class="companion-heading">
          <h2>숲에 함께할 동료</h2>
          <span>${heroes.filter(({ id }) => isUnlocked(profile, id)).length} / ${heroes.length}</span>
        </div>
        <div class="companion-grid" role="group" aria-label="동료 선택">${each(heroes, item => companionCard(game, profile, item))}</div>
      </div>
      <button class="camp-mastery-link" data-camp-section="journal">숙련 인장 ${masteryCount(profile, hero.id)}/3 <span>다시 뽑기 ${game.rerolls}회 →</span></button>
      <div class="camp-stage-note"><p>${RHYTHM[hero.id]}</p></div>
    </aside>`;
}

function preparationTabs(game, profile, active) {
  const tabs = [
    ['inheritance', '전투법', game.inheritance ? SPECIALIZATIONS[game.inheritance].name : '자유로운 출발'],
    ['keepsake', '기념품', KEEPSAKES[profile.keepsake].name],
    ['vow', '서약', vowStats(game.vow).name]
  ];
  return markup`
    <nav class="preparation-links" role="tablist" aria-label="출발 장비 선택">
      ${each(tabs, ([id, label, value]) => markup`
        <button id="prepare-tab-${id}" role="tab" data-preparation-tab="${id}" aria-selected="${active === id}" aria-controls="prepare-${id}" tabindex="${active === id ? 0 : -1}">
          <small>${label}</small><strong>${value}</strong>
        </button>`)}
    </nav>`;
}

function inheritanceCard(game, profile, key) {
  const style = SPECIALIZATIONS[key], unlocked = !!validInheritance(profile, game.characterId, key), chosen = game.inheritance === key;
  const change = unlocked ? unbroken(style.change) : `${UPGRADE_META[style.weapon].name} ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 성장 선택에서 발견`;
  return markup`
    <button class="inheritance-card" data-inheritance="${key}" aria-pressed="${chosen}" ${unlocked ? '' : 'disabled'}>
      ${collectionArt(key, !unlocked)}
      <span class="inheritance-copy">
        <strong>${style.name}</strong>
        <span>${change}</span>
        <small>${chosen ? '1단계부터 이 전투법으로 시작' : unlocked ? '골라서 출발' : '미발견'}</small>
      </span>
      ${chosen ? CHOSEN : ''}
    </button>`;
}
function inheritanceSelection(game, profile) {
  return markup`
    <section data-preparation-section="inheritance" class="inheritance-selection" aria-label="출발할 때 쓸 전투법">
      <div class="inheritance-grid" role="group" aria-label="시작 전투법">
        <button class="inheritance-card" data-inheritance="none" aria-pressed="${!game.inheritance}">
          ${collectionArt(getCharacter(game.characterId).weapon)}
          <span class="inheritance-copy"><strong>자유로운 출발</strong><span>싸우면서 둘 중 하나 선택</span></span>
          <b class="selection-mark" aria-hidden="true">${game.inheritance ? '○' : '✓'}</b>
        </button>
        ${each(primaryBranches(game.characterId), key => inheritanceCard(game, profile, key))}
      </div>
      ${line('고른 전투법은 한 판 내내 유지돼요. 무기는 1단계부터 키워요.')}
    </section>`;
}
function companionGuide(game) {
  const hero = getCharacter(game.characterId);
  return markup`
    <details class="companion-detail companion-guide">
      <summary>${hero.name}의 전투 방식</summary>
      <strong>${SIGNATURES[hero.id].name} <span>${UPGRADE_META[hero.weapon].name} · ${hero.trait}</span></strong>
      <p class="companion-signature">${RHYTHM[hero.id]}</p>
      <p>${hero.description}</p>
      <p>${signatureDescription(game)}</p>
    </details>`;
}

function keepsakeCard(game, profile, id) {
  const item = KEEPSAKES[id], unlocked = canEquipKeepsake(profile, id), selected = profile.keepsake === id;
  const challenge = CHALLENGES.find(c => c.reward === id);
  const comparison = unlocked && !selected ? keepsakeComparison(game, id) : [];
  const state = !unlocked ? `${challenge.name} ${challengeProgress(profile, challenge)}/${challenge.target}` : selected ? '이번 출발에 선택됨' : '선택하기';
  return markup`
    <button class="keepsake-card" data-keepsake="${id}" aria-pressed="${selected}" ${unlocked ? '' : 'disabled'}>
      <span class="keepsake-art">${collectionArt(id, !unlocked)}</span>
      <span class="keepsake-copy">
        <strong>${item.name}</strong>
        <span>${item.xpSeconds ? experiencePreview(game, id) : unbroken(item.change)}</span>
        ${when(comparison.length, () => markup`
          <span class="keepsake-comparison">
            ${each(comparison, row => `<span class="is-${row.after > row.before ? 'gain' : 'cost'}">${row.label} <b>${row.before} → ${row.after}</b></span>`)}
          </span>`)}
        <small>${state}</small>
      </span>
      ${selected ? CHOSEN : ''}
    </button>`;
}
const keepsakeSelection = (game, profile) => markup`
  <section data-preparation-section="keepsake" class="departure-kit" aria-label="출발 기념품">
    <div class="keepsake-grid" role="group" aria-label="출발 기념품">${each(Object.keys(KEEPSAKES), id => keepsakeCard(game, profile, id))}</div>
  </section>`;

function vowCard(game, profile, id) {
  const vow = VOWS[id], open = canTakeVow(profile, id);
  return markup`
    <button class="vow-step" data-vow="${id}" aria-pressed="${game.vow === id}" ${open ? '' : 'disabled'}>
      <span class="vow-moon" aria-hidden="true">${collectionArt(`moon${vowDepth(id)}`)}</span>
      <span class="vow-copy"><strong>${vow.name}</strong><span>${open ? vow.change : vowKey(id)}</span></span>
      ${game.vow === id ? CHOSEN : ''}
    </button>`;
}
const vowSelection = (game, profile) => markup`
  <section data-preparation-section="vow" class="vow-selection" aria-label="숲의 서약">
    <div class="vow-options" role="group" aria-label="난이도">${each(vowIds, id => vowCard(game, profile, id))}</div>
    <p class="record-line vow-growth">앞의 밤에서 달라진 것도 이어져요 · ${experiencePreview(game)}</p>
  </section>`;

function collectionTarget(game, profile) {
  const meta = goalMeta(game.goal);
  if (!meta) return '';
  return markup`
    <section class="experiment-plan" aria-label="도감 수집 목표">
      <small>이번 판의 도감 목표</small>
      <strong>${meta.name}</strong>
      <p>${codexEntries(profile).find(e => e.id === game.goal).hint}</p>
      ${line('얻은 뒤 한 판을 마치면 기록돼요. 쓰러져도 발견은 남아요.')}
      <button class="secondary" data-clear-goal>수집 목표 지우기</button>
    </section>`;
}
function experimentTarget(game) {
  const progress = experimentProgress(game);
  if (!progress) return '';
  const target = SPECIALIZATIONS[progress.key];
  return markup`
    <section class="experiment-plan" aria-label="이번 판의 목표">
      <small>이번 판의 목표</small>
      <strong>${target.name}</strong>
      <p>${target.description}</p>
      ${line(`${UPGRADE_META[target.weapon].name} ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 선택 후보로 등장해요. 다른 전투법을 골라도 괜찮아요.`)}
      <button class="secondary" data-clear-experiment>목표 지우기</button>
    </section>`;
}

function preparation(game, profile, section, active) {
  const pages = {
    inheritance: () => inheritanceSelection(game, profile) + companionGuide(game),
    keepsake: () => keepsakeSelection(game, profile),
    vow: () => vowSelection(game, profile)
  };
  return markup`
    <section class="camp-controls camp-section" aria-label="출발 준비" ${section === 'prepare' ? '' : 'hidden'}>
      ${preparationTabs(game, profile, active)}
      <div class="preparation-editor" tabindex="0" role="region" aria-label="준비 선택 목록">
        ${each(Object.keys(pages), id => `<div id="prepare-${id}" role="tabpanel" aria-labelledby="prepare-tab-${id}" ${active === id ? '' : 'hidden'}>${pages[id]()}</div>`)}
        ${when(game.goal || game.experiment, () => `<div class="camp-objective">${collectionTarget(game, profile)}${experimentTarget(game)}</div>`)}
      </div>
    </section>`;
}

function masteryBoard(game, profile) {
  const hero = getCharacter(game.characterId), { vowWins, deepest } = profile.characters[hero.id];
  const seal = ({ name, current, target }) => `<article class="${current >= target ? 'complete' : ''}"><strong>${name}</strong><span>${current}/${target}</span></article>`;
  return markup`
    <details class="mastery-board" open>
      <summary>${hero.name}의 숙련 <span>${masteryCount(profile, hero.id)}/3 인장 · 성장 다시 뽑기 ${game.rerolls}회</span></summary>
      ${line('이 동료로 달성한 기록이 남아요. 인장 3개를 모으면 이 동료의 다시 뽑기가 매 판 1회 늘어나요.')}
      <div class="mastery-seals">${each(masteryProgress(profile, hero.id), seal)}</div>
      ${line(`${UPGRADE_META[hero.weapon].name}의 두 전투법을 서로 다른 판에서 선택 · ${UPGRADE_META[hero.evolution].name} 진화 · 군주 격파`)}
      ${when(vowWins, () => line(`서약한 밤에 군주 격파 ${vowWins}회 · 가장 어려운 승리 ${VOWS[vowIds[deepest]].name}`))}
    </details>`;
}

function challengeRow(profile, challenge) {
  const progress = challengeProgress(profile, challenge), done = progress === challenge.target;
  return markup`
    <article class="challenge-row ${done ? 'complete' : ''}" data-challenge="${challenge.id}">
      <strong>${challenge.name} <span>${done ? '완료' : `${progress}/${challenge.target}`}</span></strong>
      <p>${challenge.description}</p>
      <small>보상 · ${KEEPSAKES[challenge.reward].name}</small>
      <progress value="${progress}" max="${challenge.target}" aria-label="${challenge.name} 진행도"></progress>
    </article>`;
}
function challengeBoard(profile) {
  const completed = completedChallenges(profile), next = CHALLENGES.find(c => !completed.includes(c));
  return markup`
    <details class="journey-board" open>
      <summary>숲의 도전 <span>${completed.length}/${CHALLENGES.length} 완료 · 기념품 해금</span></summary>
      ${line('한 판을 마치면 도전이 기록돼요. 해금한 기념품은 출발 준비에서 선택하세요.')}
      <div class="challenge-list">${each(CHALLENGES, challenge => challengeRow(profile, challenge))}</div>
    </details>
    <p class="journey-preview">${next
      ? `다음 도전 · ${next.name} ${challengeProgress(profile, next)}/${next.target} · 보상: ${KEEPSAKES[next.reward].name}`
      : `숲의 도전 ${CHALLENGES.length}개 완료 · 해금한 기념품은 출발 준비에서 선택하세요.`}</p>`;
}

function pastRun(run) {
  return markup`
    <li>
      <span>${getCharacter(run.character).name} · ${OUTCOMES[run.outcome]}${run.vow === 'none' ? '' : ` · ${vowStats(run.vow).name}`}</span>
      <span>${formatTime(run.time)} · ${run.kills} 처치</span>
    </li>`;
}
function pastRuns(game, profile) {
  const hero = getCharacter(game.characterId), record = profile.characters[hero.id];
  const evolution = id => {
    const found = profile.discoveries.includes(id);
    return `<span class="${found ? 'found' : ''}">${found ? '발견' : '미발견'} · ${UPGRADE_META[id].name}</span>`;
  };
  const nights = profile.nightWins.map(id => NIGHTS[id].name).join(', ');
  return markup`
    <details class="camp-records">
      <summary>지난 기록 <span>${profile.runs}회 도전 · ${profile.wins}회 군주 격파</span></summary>
      <p class="next-goal">${nextGoal(profile)}</p>
      ${line(`전투법 발견 ${profile.buildDiscoveries.length}/6 · 유물 발견 ${profile.relicDiscoveries.length}/${Object.keys(RELICS).length}`)}
      <p class="record-line" data-night-record>군주를 쓰러뜨린 밤 ${profile.nightWins.length}/${nightIds.length}${nights ? ` · ${nights}` : ''}</p>
      ${line(`${hero.name} · 최고 ${record.bestKills} 처치 · 최장 ${formatTime(record.bestTime)}${record.fastestWin === null ? '' : ` · 최단 격파 ${formatTime(record.fastestWin)}`}`)}
      <div class="discoveries">${each(Object.keys(EVOLUTIONS), evolution)}</div>
      ${profile.history.length ? `<ol class="run-history">${each(profile.history, pastRun)}</ol>` : line('첫 판을 마치면 기록이 남아요.')}
    </details>`;
}
const journal = (game, profile, section) => markup`
  <section class="camp-journal camp-section" aria-label="숙련과 기록" ${section === 'journal' ? '' : 'hidden'}>
    <div class="journal-heading"><h2>지난 판이 다음 판의 힘이 돼요</h2><p>발견과 해금은 쓰러져도 남아요.</p></div>
    ${masteryBoard(game, profile)}
    ${challengeBoard(profile)}
    ${pastRuns(game, profile)}
  </section>`;

function departure(profile) {
  const mission = campMission(profile);
  return markup`
    <footer class="camp-departure">
      <button class="camp-mission" ${mission.vow ? 'data-open-vow' : `data-open-entry="${mission.id}"`}>
        <span>${mission.label}</span><strong>${mission.title}</strong><small>${mission.detail}</small>
      </button>
      <div>
        <button id="start-game" class="primary"><span class="depart-label">숲에 들어가기</span> <span aria-hidden="true">→</span></button>
      </div>
    </footer>`;
}

export const CAMP_TITLES = { prepare: '잿빛의 숲', journal: '숙련과 기록' };
export function campScreen(game, profile, warning, section = 'prepare', active = 'inheritance') {
  const entries = codexEntries(profile);
  return markup`
    ${appHeader(CAMP_TITLES[section])}
    ${appNavigation(section, entries.filter(e => e.found).length, entries.length, profile)}
    <div class="camp-content">
      ${companionStage(game, profile)}
      ${preparation(game, profile, section, active)}
      ${journal(game, profile, section)}
    </div>
    ${storageNotice(warning)}
    ${departure(profile)}`;
}
