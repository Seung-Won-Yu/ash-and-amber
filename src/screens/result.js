// What a finished run leaves behind: the outcome, what it earned, and where to go next.
import { getCharacter, CHARACTERS, isUnlocked } from '../rules/characters.js';
import { SPECIALIZATIONS, RELICS } from '../rules/expansion.js';
import { nextExperimentPlan } from '../rules/experiments.js';
import { UPGRADE_META, weaponName } from '../rules/game.js';
import { WOUNDS } from '../rules/impact.js';
import { CHALLENGES, KEEPSAKES } from '../rules/journey.js';
import { NIGHTS, nightFor } from '../rules/nights.js';
import { masteryProgress, masteryCount, VOWS, vowDepth } from '../rules/progression.js';
import { SIGNATURES } from '../rules/signature.js';
import { portrait, campMission, storageNotice } from './camp.js';
import { codexEntries, inheritanceHint } from './codex.js';
import { collectionArt } from './collection-art.js';
import { icon } from './icons.js';
import { markup, each, when, formatTime } from './markup.js';
import { buildSummary } from './pause.js';
import { weaponLoadout } from './weapon-presentation.js';

const count = n => Math.round(n).toLocaleString('ko-KR');
const sum = record => Object.values(record).reduce((total, n) => total + n, 0);

// Present only the deltas returned by recordRun, never everything already owned.
const vowStep = id => ({id: `moon${vowDepth(id)}`, title: VOWS[id].name, detail: VOWS[id].change, action: '이 서약으로 준비', preparation: 'vow', vow: id});
export function resultTakeaway(game, profile, rewards = {}) {
  const discoveries = rewards.discoveries ?? {};
  const entries = codexEntries(profile);
  const counts = [
    {label: '새 발견', value: ['branches', 'evolutions', 'relics'].reduce((n, key) => n + (discoveries[key]?.length ?? 0), 0)},
    {label: '동료 합류', value: rewards.unlocked?.length ?? 0},
    {label: '새 서약', value: Number(!!rewards.vow)},
    {label: '기념품 해금', value: rewards.challenges?.length ?? 0},
    {label: '숙련 인장', value: rewards.mastery?.length ?? 0}
  ].filter(row => row.value);
  const keepsake = CHALLENGES.find(c => rewards.challenges?.includes(c.id))?.reward;
  const discovery = discoveries.branches?.[0] ? `branch:${discoveries.branches[0]}` :
    discoveries.evolutions?.[0] ? `evolution:${discoveries.evolutions[0]}` :
      discoveries.relics?.[0] ? `relic:${discoveries.relics[0]}` : null;
  const id = keepsake ? `keepsake:${keepsake}` :
    rewards.unlocked?.[0] ? `companion:${rewards.unlocked[0]}` : discovery;
  const entry = entries.find(e => e.id === id);
  const vow = rewards.vow && vowStep(rewards.vow);
  let feature;
  if (vow && !keepsake && !rewards.unlocked?.length) {
    feature = {...vow, label: '새로운 서약이 열렸어요'};
  } else if (entry) {
    feature = {
      id, title: entry.name, detail: entry.change || entry.description,
      label: keepsake ? '다음 출발에 가져갈 수 있어요' : id.startsWith('companion:') ? '새로운 시작 무기가 열렸어요' : game.outcome === 'defeat' ? '쓰러져도 이 발견은 남아요' : '이번 발견을 도감에 남겼어요',
      action: keepsake ? '기념품 준비하기' : id.startsWith('companion:') ? '새 동료 살펴보기' : '발견한 도감 펼치기',
      preparation: keepsake ? 'keepsake' : null, keepsake
    };
  } else if (rewards.mastery?.length) {
    const count = masteryCount(profile, game.characterId);
    feature = {title: `${getCharacter(game.characterId).name}의 숙련`, label: '새 숙련 인장을 얻었어요',
      detail: count === 3 ? '인장 3개 완성 · 다음 출발부터 성장 다시 뽑기 2회' : `인장 ${count}/3 · 모두 모으면 성장 다시 뽑기 +1회`,
      action: '숙련 기록 살펴보기', preparation: 'journal'};
  } else {
    const mission = campMission(profile);
    feature = mission.vow ? {...vowStep(mission.vow), label: mission.label} : {...mission, action: '목표와 발견 방법 보기'};
  }
  const dominant = Object.entries(game.damageTaken).sort((a, b) => b[1] - a[1])[0];
  const tip = game.outcome === 'defeat' && dominant?.[1] > 0 ? WOUNDS[dominant[0]].tip : null;
  const wounds = Object.values(game.damageTaken).reduce((sum, n) => sum + n, 0);
  const cause = tip ? {name: WOUNDS[dominant[0]].name, share: Math.round(dominant[1] / wounds * 100)} : null;
  const names = [
    [...(discoveries.branches ?? []).map(k => SPECIALIZATIONS[k].name),
      ...(discoveries.evolutions ?? []).map(k => UPGRADE_META[k].name),
      ...(discoveries.relics ?? []).map(k => RELICS[k].name)],
    (rewards.unlocked ?? []).map(k => CHARACTERS[k].name),
    (rewards.challenges ?? []).map(k => KEEPSAKES[CHALLENGES.find(c => c.id === k).reward].name),
    masteryProgress(profile, game.characterId).filter(s => rewards.mastery?.includes(s.id)).map(s => s.name)
  ];
  const earned = ['새 발견', '동료 합류', '기념품 해금', '숙련 인장']
    .map((label, i) => ({label, names: names[i]})).filter(row => row.names.length);
  const ids = [
    ...(discoveries.branches ?? []).map(key => `branch:${key}`),
    ...(discoveries.evolutions ?? []).map(key => `evolution:${key}`),
    ...(discoveries.relics ?? []).map(key => `relic:${key}`),
    ...(rewards.unlocked ?? []).map(key => `companion:${key}`),
    ...(rewards.challenges ?? []).map(key => `keepsake:${CHALLENGES.find(c => c.id === key).reward}`)
  ];
  const items = ids.map(id => {
    const entry = entries.find(e => e.id === id);
    return {id, title:entry.name, kind:entry.kind, detail:id.startsWith('branch:') ? inheritanceHint(profile,id.slice(7)) : entry.change};
  });
  if (vow) items.unshift({...vow, kind: '새 서약'});
  if (rewards.mastery?.length) items.push({id:`mastery:${game.characterId}`,kind:'숙련 인장',
    title: names[3].join(' · '), preparation:'journal',
    detail: masteryCount(profile,game.characterId) === 3 ? '숙련 완료 · 다음 출발부터 성장 다시 뽑기 2회' : `숙련 ${masteryCount(profile,game.characterId)}/3 · 인장 3개로 다시 뽑기 +1회`});
  feature.note = feature.id?.startsWith('branch:') ? inheritanceHint(profile,feature.id.slice(7)) :
    feature.preparation === 'journal' ? `획득 인장 · ${names[3].join(' · ')}` : '';
  const remaining = items.filter(item => feature.preparation === 'journal' ? item.preparation !== 'journal' : item.id !== feature.id);
  return {counts, feature, tip, cause, earned, remaining};
}

const resultAction = item => item.preparation
  ? `data-result-preparation="${item.preparation}"${item.keepsake ? ` data-result-keepsake="${item.keepsake}"` : ''}${item.vow ? ` data-result-vow="${item.vow}"` : ''}`
  : `data-result-entry="${item.id}"`;
const rewardArt = id => id?.startsWith('companion:') ? portrait(id.split(':')[1]) : collectionArt(id) || icon('book');

const earnedCounts = counts => markup`
  <ul class="earned-tokens">
    ${each(counts, (row, i) => `<li style="--reveal:${i * 70}ms"><small>${row.label} <b>${row.value}</b></small></li>`)}
  </ul>`;

const nextStep = feature => markup`
  <div class="result-next-step">
    <div class="result-reward-art" aria-hidden="true">${rewardArt(feature.id)}</div>
    <div>
      <small>${feature.label}</small>
      <h3>${feature.title}</h3>
      <p>${feature.detail}</p>
      ${when(feature.note, () => `<p class="reward-use">${feature.note}</p>`)}
      <button class="secondary" ${resultAction(feature)}>${feature.action} <span aria-hidden="true">→</span></button>
    </div>
  </div>`;

const earnedReward = item => markup`
  <li>
    <button class="earned-reward" ${resultAction(item)}>
      <span class="earned-reward-art" aria-hidden="true">${rewardArt(item.id)}</span>
      <span class="earned-reward-copy"><small>${item.kind}</small><strong>${item.title}</strong><span>${item.detail}</span></span>
      <span class="earned-reward-link">${item.vow ? '준비' : item.preparation ? '기록' : '도감'} <span aria-hidden="true">›</span></span>
    </button>
  </li>`;

export function resultOverview(game, profile, rewards) {
  const { counts, feature, tip, cause, remaining } = resultTakeaway(game, profile, rewards);
  return markup`
    <section class="result-takeaway" aria-label="이번에 얻은 것">
      <div class="result-earned">
        <h2>${counts.length ? '이번에 얻은 것' : '다음 목표'}</h2>
        ${counts.length ? earnedCounts(counts) : '<p>새 발견은 없지만 기록은 남았어요.</p>'}
      </div>
      ${nextStep(feature)}
      ${when(tip, () => `<p class="result-coaching"><strong>가장 아팠던 공격 · ${cause.name} ${cause.share}%</strong> ${tip}</p>`)}
      ${when(remaining.length, () => `<ul class="earned-rewards" aria-label="함께 얻은 보상">${each(remaining, earnedReward)}</ul>`)}
    </section>`;
}

// Which weapon carried the run, in one bar.
export function damageShare(game) {
  const total = sum(game.damageDealt);
  if (total < 1) return '';
  const share = family => Math.round(game.damageDealt[family] / total * 100);
  const rows = weaponLoadout(game).filter(weapon => weapon.rank && game.damageDealt[weapon.family] > 0)
    .map(weapon => ({ name: weaponName(game, weapon.family), art: weapon.art, share: share(weapon.family), tone: UPGRADE_META[weapon.family].color }))
    .sort((a, b) => b.share - a.share);
  // Damage the creatures dealt each other because we stood in the right place.
  if (game.damageDealt.lure > 0) rows.push({ name: '유인', share: share('lure'), tone: '#f0a070' });
  return markup`
    <section class="result-share" aria-label="무기별로 준 피해">
      <h2>무기별 피해</h2>
      <div class="share-bar" aria-hidden="true">${each(rows, row => `<i style="--share:${row.share};--tone:${row.tone}"></i>`)}</div>
      <ul>${each(rows, row => `<li style="--tone:${row.tone}">${row.art ? collectionArt(row.art) : ''}<span>${row.name}</span><b>${row.share}%</b></li>`)}</ul>
    </section>`;
}

function nextExperimentCard(game, profile) {
  const plan = nextExperimentPlan(game, profile), key = plan?.key;
  if (!key || !isUnlocked(profile, game.characterId)) return '';
  const target = SPECIALIZATIONS[key], inherited = !!plan.inheritance;
  const label = inherited ? '다음 판의 전투법' : '다음 판에 해볼 것';
  return markup`
    <section class="next-experiment" aria-label="${label}">
      <small>${label} · ${inherited ? '발견한 전투법' : '아직 안 써 본 전투법'}</small>
      <strong>${target.name}</strong>
      <p>${target.description}</p>
      <p class="experiment-change">${target.change}</p>
      <button class="secondary" data-experiment="${key}">${inherited ? '이 전투법으로 준비' : '다음 판에 써 보기'}</button>
    </section>`;
}

function weaponRecord(game, family, total) {
  const percent = total ? Math.round(game.damageDealt[family] / total * 100) : 0;
  return markup`
    <div class="damage-row">
      <span>${weaponName(game, family)}</span>
      <b>${count(game.damageDealt[family])} <small>(${percent}%)</small></b>
      <i style="--share:${percent}%;--tone:${UPGRADE_META[family].color}"></i>
    </div>`;
}

function battleRecord(game) {
  const { signature, lured, damageDealt } = game, total = sum(damageDealt);
  const line = text => `<p class="record-line">${text}</p>`;
  const shield = signature.absorbed ? ` · 보호막으로 피해 ${Math.round(signature.absorbed)} 흡수` : '';
  const start = game.inheritance ? ` · ${SPECIALIZATIONS[game.inheritance].name} 전투법으로 출발` : '';
  return markup`
    <details class="battle-record">
      <summary>무기가 활약한 기록</summary>
      ${line(`${SIGNATURES[game.characterId].name} ${signature.activations}회 발동${shield}${start}`)}
      ${line(`받은 피해 ${Math.round(sum(game.damageTaken))} · 회복한 체력 ${Math.round(sum(game.healing))}`)}
      ${each(['sword', 'ember', 'orbit'].filter(family => game.ranks[family] > 0), family => weaponRecord(game, family, total))}
      ${when(lured.kills, () => line(`유인해 쓰러뜨린 적 ${lured.kills} · 한 번에 최고 ${lured.best}`))}
      ${when(lured.open >= 1, () => line(`빈틈에 준 피해 ${count(lured.open)}`))}
      ${when(damageDealt.relic, () => line(`가시 심장 피해 ${Math.round(damageDealt.relic)}`))}
    </details>`;
}

function resultDetails(game, profile, rewards, storageWarning) {
  const hero = getCharacter(game.characterId);
  return markup`
    ${storageNotice(storageWarning)}
    ${resultOverview(game, profile, rewards)}
    ${when(game.outcome === 'victory' && game.vow !== 'none', () => `<p class="vow-victory">${VOWS[game.vow].name} 격파 · ${hero.name}의 도전 기록 ${profile.characters[hero.id].vowWins}회</p>`)}
    ${damageShare(game)}
    ${nextExperimentCard(game, profile)}
    <details class="run-notes"><summary>이번 판의 장비와 성장 기록</summary>${buildSummary(game)}</details>
    ${battleRecord(game)}`;
}

const OUTCOMES = {
  victory: { name: '군주 격파', title: '재의 군주를 쓰러뜨렸어요', lead: '숲에 다시 아침이 와요.' },
  survived: { name: '생존 완료', title: '끝까지 살아 돌아왔어요', lead: '다음에는 남은 군주를 쓰러뜨려 보세요.' },
  defeat: { name: '이번 판 끝', title: '잠시 쓰러졌을 뿐이에요', lead: '이번에 찾은 것은 모두 남아 있어요.' }
};

export function resultScreen(game, profile, { rewards, storageWarning }) {
  const outcome = OUTCOMES[game.outcome], nextNight = NIGHTS[nightFor(profile)];
  return markup`
    <div class="result-body" tabindex="0" aria-label="이번 판의 결과" data-outcome="${game.outcome}">
      <section class="result-summary" aria-label="결과 요약">
        <img class="result-hero" src="${import.meta.env.BASE_URL}art/portrait-${game.characterId}-v1.webp" width="1024" height="1536" alt="" decoding="async">
        <div class="result-caption">
          <p class="result-outcome">${outcome.name} · ${getCharacter(game.characterId).name}</p>
          <header class="result-heading">
            <h1 id="panel-title">${outcome.title}</h1>
            <p class="panel-lead">${outcome.lead}${nextNight ? ` ${nextNight.name}이 기다려요.` : ''}</p>
          </header>
          <div class="result-stats">
            <div><small>생존 시간</small><strong>${formatTime(game.time)}</strong></div>
            <div><small>처치${rewards.record ? ' <b>새 기록</b>' : ''}</small><strong>${count(game.kills)}</strong></div>
            <div><small>도달 레벨</small><strong>${game.level}</strong></div>
          </div>
        </div>
      </section>
      <section class="result-ledger" aria-label="발견과 기록">
        ${resultDetails(game, profile, rewards, storageWarning)}
        <p class="result-best">${rewards.record ? '새로운 처치 기록! · ' : ''}최고 기록 ${count(profile.bestKills)} 처치</p>
      </section>
    </div>
    <div class="panel-actions">
      <button id="restart-game" class="primary" title="현재 선택한 동료와 출발 준비로 다시 시작">다시 숲으로 <span aria-hidden="true">→</span></button>
      <button id="camp-game" class="secondary">출발 준비</button>
    </div>`;
}
