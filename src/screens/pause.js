// The pause folio, and the summary of a run it shares with the results.
import { SPECIALIZATIONS, SPECIALIZATION_RANK, SPECIALIZATION_LEVEL, RELICS, relicEffect } from '../rules/expansion.js';
import { experimentProgress } from '../rules/experiments.js';
import { EVOLUTIONS, UPGRADE_META } from '../rules/game.js';
import { goalProgress } from '../rules/goals.js';
import { keepsakeStats } from '../rules/journey.js';
import { vowStats } from '../rules/progression.js';
import { fieldLoadout } from './field-guide.js';
import { markup, each, when, formatTime } from './markup.js';
import { preferenceControls } from './settings.js';

const goalLine = (state, title, text) => `<p class="experiment-progress is-${state}"><strong>${title}</strong> ${text}</p>`;

export function buildSummary(game) {
  const branches = Object.keys(SPECIALIZATIONS).filter(key => game.ranks[key]);
  const experiment = experimentProgress(game), goal = goalProgress(game);
  const vow = vowStats(game.vow), keepsake = keepsakeStats(game.keepsake);
  const headStart = !keepsake.xpSeconds ? ''
    : game.time < keepsake.xpSeconds ? ` · 효과 ${Math.ceil(keepsake.xpSeconds - game.time)}초 남음` : ' · 경험치 강화 종료';
  const goalText = game.phase === 'ended' && goal?.state === 'complete' ? `${goal.name} 달성 · 도감 기록 완료` : goal?.text;
  const styles = branches.length ? branches.map(key => SPECIALIZATIONS[key].name).join(' · ')
    : `무기 ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 선택할 수 있어요`;
  const relics = game.relics.length ? game.relics.map(key => RELICS[key].name).join(' · ') : '제단 또는 저주 상자를 완료하면 얻어요';
  return markup`
    <div class="build-summary">
      ${when(goal, () => goalLine(goal.state, '도감 목표', goalText))}
      <p><strong>오늘 밤</strong> ${game.night.name} · ${game.night.line}</p>
      <p><strong>숲의 서약</strong> ${vow.name} · ${vow.change}</p>
      <p><strong>성장 다시 뽑기</strong> ${game.rerollsUsed}회 사용 · ${game.rerolls}회 남음</p>
      ${when(experiment, () => goalLine(experiment.state, '이번 판의 목표', experiment.text))}
      <p><strong>출발 기념품</strong> ${keepsake.name} · ${keepsake.change}${headStart}</p>
      <p><strong>이번 판의 전투법</strong> ${styles}</p>
      <p><strong>숲의 유물 ${game.relics.length}/2</strong> ${relics}</p>
      ${each(branches, key => `<small>${SPECIALIZATIONS[key].name} · ${SPECIALIZATIONS[key].change}</small>`)}
      ${each(game.relics, key => `<small>${RELICS[key].name} · ${relicEffect(game, key)}</small>`)}
    </div>`;
}

const evolutionList = game => markup`
  <details class="build-guide">
    <summary>무기 진화 조건 보기</summary>
    ${each(Object.entries(EVOLUTIONS), ([key, recipe]) => `<div><strong>${UPGRADE_META[key].name}</strong><span>${game.ranks[key] ? '진화 완료' : recipe.requirement}</span></div>`)}
  </details>`;

const TABS = [['equipment', '장비와 효과'], ['settings', '화면·소리']];

export function pauseScreen(game, { section, preferences, sound }) {
  const tab = ([id, label]) => `<button id="pause-tab-${id}" role="tab" data-pause-tab="${id}" aria-controls="pause-${id}" aria-selected="${section === id}" tabindex="${section === id ? 0 : -1}">${label}</button>`;
  const hidden = id => section === id ? '' : 'hidden';
  return markup`
    <header class="pause-heading">
      <h1 id="panel-title">잠시 쉬어가세요</h1>
      <p class="panel-lead">${formatTime(game.time)} 경과 · ${game.kills} 처치 · 레벨 ${game.level}</p>
    </header>
    <div class="pause-tabs" role="tablist" aria-label="일시정지 메뉴">${each(TABS, tab)}</div>
    <div class="folio-body" tabindex="0" aria-label="장비와 설정">
      <section id="pause-equipment" role="tabpanel" aria-labelledby="pause-tab-equipment" ${hidden('equipment')}>
        ${fieldLoadout(game)}
        <details class="run-notes"><summary>이번 판의 효과와 성장 기록</summary>${buildSummary(game)}${evolutionList(game)}</details>
      </section>
      <section id="pause-settings" role="tabpanel" aria-labelledby="pause-tab-settings" ${hidden('settings')}>${preferenceControls(preferences, sound)}</section>
    </div>
    <div class="panel-actions"><button id="resume-game" class="primary">전투 계속하기</button></div>
    <p class="controls-note">시간과 적의 움직임이 모두 정지되어 있어요.</p>`;
}
