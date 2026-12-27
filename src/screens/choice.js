// The choices that stop a fight: growth, relics, and what an event offers.
// Each function reads a run and returns the panel's HTML; main.js wires the buttons.
import { SPECIALIZATIONS, RELICS, relicContext, relicEffect } from '../rules/expansion.js';
import { ENCOUNTERS, encounterDeadline, nearbyChest } from '../rules/encounters.js';
import { canReroll, UPGRADE_META, upgradeChange, upgradePattern } from '../rules/game.js';
import { goalRelevant, goalChoiceLabel } from '../rules/goals.js';
import { landingComboHint } from '../rules/landing-combo.js';
import { collectionArt } from './collection-art.js';
import { growthContext, upgradeRecipeHint, growthChoice, goalGuidanceMarkup, specializationPreview } from './field-guide.js';
import { icon } from './icons.js';
import { markup, each, when } from './markup.js';
import { weaponPresentation } from './weapon-presentation.js';

const WEAPONS = ['sword', 'ember', 'orbit'];
const RECOVERY = ['heal', 'vitality'];
// Which family of colour and border a card wears.
const FAMILIES = {
  recovery: RECOVERY,
  flame: ['ember', 'comet', 'wildfire', 'detonation'],
  rune: ['orbit', 'lunar', 'bulwark', 'horizon'],
  blade: ['sword', 'dawn', 'sweep', 'duelist', 'might']
};
const familyOf = key => Object.keys(FAMILIES).find(family => FAMILIES[family].includes(key)) ?? 'support';

// A number never breaks away from the words it belongs to, and the dot between
// two of them slips out of sight when they land on separate lines.
const clauses = text => `<span class="clauses">${each(text.split(' · '), (part, i) => `<span class="clause">${i ? '<i> · </i>' : ''}${part}</span>`)}</span>`;

// Which fighting styles this growth choice offers now, or will offer next.
export function branchesOnOffer(game) {
  const choosingBranch = game.choices.some(key => SPECIALIZATIONS[key]);
  const upcomingBranch = game.choices.map(key => specializationPreview(game, key)).find(path => path && game.ranks[path.weapon] === 1);
  return { choosingBranch, upcomingBranch, previewBranches: choosingBranch ? game.choices.filter(key => SPECIALIZATIONS[key]) : upcomingBranch?.branches };
}

function growthHeading(game, lowHealth) {
  const recoveryOffered = game.choices.some(key => RECOVERY.includes(key));
  return markup`
    <div class="upgrade-top">
      <div>
        <h1 id="panel-title">어떤 힘을 키울까요?</h1>
        <p class="upgrade-health${lowHealth ? ' is-low' : ''}">
          <span>현재 체력</span>
          <strong>${Math.ceil(game.player.hp)} / ${game.player.maxHp}</strong>
          ${when(lowHealth, () => `<small>${recoveryOffered ? '회복 선택 가능' : '체력 낮음'}</small>`)}
        </p>
      </div>
      <div class="level-medal"><small>레벨</small><b>${game.level}</b></div>
    </div>`;
}

const previousChoice = previous => markup`
  <div class="previous-choice" role="status" data-kind="${previous.kind}">
    <span class="receipt-art" aria-hidden="true">${collectionArt(previous.art)}</span>
    <span><small>방금 선택</small><strong>${previous.name}</strong><span>${previous.detail}</span></span>
    <span class="receipt-check" aria-hidden="true">✓</span>
  </div>`;

function growthCard(game, key, order, lowHealth) {
  const weapon = weaponPresentation(game, key), choice = growthChoice(game, key), path = specializationPreview(game, key);
  const meta = WEAPONS.includes(key) ? { ...UPGRADE_META[key], name: weapon.name, color: weapon.color, description: weapon.description } : UPGRADE_META[key];
  const pattern = upgradePattern(game, key), change = upgradeChange(game, key);
  const numbers = pattern && change.endsWith(` · ${pattern}`) ? change.slice(0, -pattern.length - 3) : change;
  const comboHint = game.ranks[key] === 0 ? landingComboHint(game, key) : '';
  const recipe = path ? `${path.requirement} <span>${path.names}</span>` : upgradeRecipeHint(game, key);
  const wanted = key === game.experiment || goalRelevant(game, key);
  const description = key === 'comet' && game.ranks.wildfire ? '불이 붙는 전투법을 유지하고 지속 피해를 키워요.' : meta.description;
  const classes = `upgrade-card${wanted ? ' is-experiment' : ''}${lowHealth && RECOVERY.includes(key) ? ' is-recovery' : ''}`;
  const art = weapon?.art ?? key;
  return markup`
    <button class="${classes}" data-upgrade="${key}" data-choice-kind="${choice.kind}" data-growth="${familyOf(key)}" data-weapon-art="${art}" style="--tone:${meta.color}">
      ${when(wanted, () => `<span class="experiment-badge">${goalChoiceLabel(game, key) || '이번 판의 목표'}</span>`)}
      <span class="choice-heading"><b>${pattern ? '공격 변화' : choice.label}</b><small>${choice.step}</small></span>
      <span class="upgrade-icon">${collectionArt(art) || icon(meta.icon)}</span>
      <strong>${meta.name}</strong>
      ${when(weapon?.branch, () => `<span class="upgrade-path">${weapon.branchName} 유지</span>`)}
      <p>${description}</p>
      <span class="upgrade-change">
        ${pattern ? `<span class="pattern-change" data-pattern-change>${pattern}</span><span class="pattern-stats">${clauses(numbers)}</span>` : clauses(change)}
        ${when(comboHint, () => `<span data-combo-hint>${comboHint}</span>`)}
      </span>
      ${when(recipe, () => `<span class="recipe-link">${recipe}</span>`)}
      <span class="pick-label">${choice.action} <kbd>${order + 1}</kbd></span>
    </button>`;
}

function rerollRow(game, rerolled) {
  const { choosingBranch, upcomingBranch, previewBranches } = branchesOnOffer(game);
  const compare = () => choosingBranch ? '전투법 비교' : `${UPGRADE_META[upcomingBranch.weapon].name} 전투법 보기`;
  return markup`
    <div class="reroll-row">
      <button class="secondary" data-reroll ${canReroll(game) ? '' : 'disabled'}>성장 다시 뽑기 · ${game.rerolls}회 남음</button>
      ${when(previewBranches?.length, () => `<button class="secondary" data-preview-branches>${compare()}</button>`)}
      <p role="status">${rerolled ? '후보가 바뀌었어요. ' : ''}${game.rerolls === 0 ? '이번 판의 기회를 모두 사용했어요' : '진화 후보는 유지돼요.'}</p>
    </div>`;
}

export function growthScreen(game, { previous, rerolled }) {
  const lowHealth = game.player.hp <= game.player.maxHp * .4;
  return markup`
    ${growthHeading(game, lowHealth)}
    ${when(previous, () => previousChoice(previous))}
    ${when(branchesOnOffer(game).choosingBranch, () => '<p class="upgrade-commitment">전투법은 무기마다 하나만 고르고, 진화한 뒤에도 유지돼요.</p>')}
    <div class="upgrade-grid">${each(game.choices, (key, i) => growthCard(game, key, i, lowHealth))}</div>
    ${growthContext(game)}
    ${rerollRow(game, rerolled)}`;
}

function relicCard(game, key, order) {
  const relic = RELICS[key], context = relicContext(game, key), wanted = goalRelevant(game, key);
  return markup`
    <button class="upgrade-card relic-card${wanted ? ' is-experiment' : ''}" data-relic="${key}" style="--tone:${relic.color}">
      ${when(wanted, () => '<span class="experiment-badge">이번 판의 목표</span>')}
      <small class="relic-fit is-${context.kind}">${context.label}</small>
      <span class="upgrade-icon">${collectionArt(key) || icon(relic.icon)}</span>
      <strong>${relic.name}</strong>
      <p class="relic-decision">${context.detail}</p>
      <span class="upgrade-change">${clauses(relicEffect(game, key, true))}</span>
      <span class="pick-label">이 유물 선택 <kbd>${order + 1}</kbd></span>
    </button>`;
}
export function relicScreen(game) {
  return markup`
    <div class="upgrade-top relic-top">
      <div>
        <p class="eyebrow">${ENCOUNTERS[game.rewardFrom].name} 완료 · 숲이 남긴 선물</p>
        <h1 id="panel-title">어떤 유물을 가져갈까요?</h1>
        <p class="panel-lead">이번 판 내내 함께할 힘 하나를 고르세요.</p>
      </div>
    </div>
    ${goalGuidanceMarkup(game)}
    <div class="upgrade-grid">${each(game.relicChoices, (key, i) => relicCard(game, key, i))}</div>`;
}

function previewRelic(game, key) {
  const relic = RELICS[key], context = relicContext(game, key);
  return markup`
    <article data-preview-relic="${key}" style="--tone:${relic.color}">
      <strong>${relic.name}</strong>
      <p>${relicEffect(game, key, true)}</p>
      <span class="relic-context is-${context.kind}"><b>${context.label}</b><span>${context.detail}</span></span>
    </article>`;
}
const rewardPreview = (game, event) => markup`
  <div class="reward-preview-list">${each(event?.rewards ?? [], key => previewRelic(game, key))}</div>
  <p class="record-line">완료하면 이 후보 중 하나를 선택해요. 살펴보기로 보상이 바뀌지는 않아요.</p>`;

export function rewardScreen(game) {
  const event = game.encounters.find(event => event.kind === game.previewEncounter);
  return markup`
    <p class="eyebrow">선택할 수 있는 보상</p>
    <h1 id="panel-title">${ENCOUNTERS[event.kind].name}의 보상</h1>
    <p class="panel-lead">${event.kind === 'altar'
      ? '원 안에서 총 10초 버티면 보상을 얻어요. 범위 밖에서는 진행이 멈춰요.'
      : '상자에 접근해 저주를 수락하면 18초간 일반 적의 이동 속도와 접촉 피해가 25% 증가해요.'}</p>
    <p class="encounter-deadline">${encounterDeadline(game, event)}</p>
    ${rewardPreview(game, event)}
    <div class="panel-actions"><button id="close-preview" class="primary">전장으로 돌아가기</button></div>
    <p class="controls-note">살펴보는 동안 전투와 사건의 시간이 멈춰요.</p>`;
}

export function curseScreen(game) {
  const chest = nearbyChest(game);
  return markup`
    <p class="eyebrow">저주 상자의 계약</p>
    <h1 id="panel-title">저주를 받아들일까요?</h1>
    <p class="panel-lead">18초 동안 일반 적의 이동 속도와 접촉 피해가 25% 증가해요.</p>
    <div class="curse-contract">
      <strong>살아남으면 아래 유물 중 하나 선택</strong>
      <p>지금은 시간이 멈춰 있어요. 도전을 수락한 뒤부터 저주가 시작돼요.</p>
    </div>
    <p class="encounter-deadline">${encounterDeadline(game, chest)}</p>
    ${rewardPreview(game, chest)}
    <div class="panel-actions">
      <button id="accept-curse" class="primary">저주 받아들이기</button>
      <button id="close-chest" class="secondary">나중에 결정하기</button>
    </div>
    <button id="decline-curse" class="decline-contract">이번 판의 상자 포기</button>`;
}
