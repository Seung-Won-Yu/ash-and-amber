// The forest codex: every companion, weapon path, relic and keepsake, found or not.
import { CHARACTERS, getCharacter, isUnlocked, unlockProgress } from '../rules/characters.js';
import { SPECIALIZATIONS, SPECIALIZATION_RANK, SPECIALIZATION_LEVEL, RELICS } from '../rules/expansion.js';
import { EVOLUTIONS, UPGRADE_META } from '../rules/game.js';
import { validGoal, validInheritance, runPreparation } from '../rules/progression.js';
import { CHALLENGES, KEEPSAKES, canEquipKeepsake, challengeProgress, discoveryCount } from '../rules/journey.js';
import { appHeader, appNavigation } from './app-shell.js';
import { collectionArt } from './collection-art.js';
import { markup, each, when } from './markup.js';

export const CODEX_GROUPS = { all: '전체', companions: '동료', weapons: '무기', relics: '유물', keepsakes: '기념품' };

export function inheritanceHint(profile, key) {
  const owner = Object.values(CHARACTERS).find(c => c.weapon === SPECIALIZATIONS[key]?.weapon);
  if (!owner) return '';
  return `${owner.name}${isUnlocked(profile, owner.id) ? '의' : ' 합류 후'} 출발 전투법이 돼요.`;
}

// The codex reads the existing save. Opening a page never grants a discovery.
export function codexEntries(profile) {
  return [
    ...Object.values(CHARACTERS).map(c => ({
      id: `companion:${c.id}`, group: 'companions', kind: '동료', name: c.name,
      found: isUnlocked(profile, c.id), color: c.color, art: c.art,
      description: c.description, change: `${UPGRADE_META[c.weapon].name} 시작 · ${c.trait}`,
      hint: c.id === 'ash' ? '처음부터 함께하는 동료예요.' : `${unlockProgress(profile, c.id)} · 한 판을 마치면 합류해요.`,
      use: '출발 전에 동료를 고르면 시작 무기와 기본 능력이 바뀌어요.'
    })),
    ...Object.entries(SPECIALIZATIONS).map(([key, s]) => ({
      ...s, id: `branch:${key}`, group: 'weapons', kind: '전투법', found: profile.buildDiscoveries.includes(key),
      hint: `${UPGRADE_META[s.weapon].name} ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 성장 후보에 등장해요. ${s.name} 선택 후 한 판을 마치세요.`,
      use: `${inheritanceHint(profile, key)} 하나를 골라 1단계부터 쓰고 무기는 다시 키워요.`
    })),
    ...Object.entries(EVOLUTIONS).map(([key, recipe]) => ({
      ...UPGRADE_META[key], id: `evolution:${key}`, group: 'weapons', kind: '진화', found: profile.discoveries.includes(key),
      change: `진화 조건 · ${recipe.requirement}`,
      hint: `${recipe.requirement}을 갖춘 뒤 레벨업에서 진화를 고르고 한 판을 마치세요.`,
      use: '발견한 진화의 조합은 도감에 남아요. 다음 판에서도 조건을 갖추어 진화해요.'
    })),
    ...Object.entries(RELICS).map(([key, r]) => ({
      ...r, id: `relic:${key}`, group: 'relics', kind: '유물', found: profile.relicDiscoveries.includes(key),
      hint: `봉인 제단 또는 저주 상자의 보상에서 ${r.name} 선택 후 한 판을 마치세요.`,
      use: key === 'dew' ? '한 판에서 유물 두 개까지 지녀요. 첫빛의 책갈피의 경험치 보너스는 이슬 씨앗의 회복 충전량을 늘리지 않아요.' : '한 판에서 유물 두 개까지 지녀요. 보상 후보는 위험을 받아들이기 전에 살펴볼 수 있어요.'
    })),
    ...CHALLENGES.map(c => ({
      ...KEEPSAKES[c.reward], id: `keepsake:${c.reward}`, group: 'keepsakes', kind: '출발 기념품',
      color: '#e8bf79',
      found: canEquipKeepsake(profile, c.reward), description: '지난 판에서 얻은 작은 힘으로 다음 출발을 준비해요.',
      hint: `${c.name} · ${challengeProgress(profile, c)}/${c.target} · ${c.description}`,
      use: '해금은 계속 유지돼요. 출발 준비에서 하나만 선택하며 빈손으로도 도전할 수 있어요.'
    }))
  ];
}

function picture(entry) {
  if (!entry.art) return collectionArt(entry.id, !entry.found);
  const { artRatio } = getCharacter(entry.id.split(':')[1]);
  return `<span class="codex-portrait${entry.found ? '' : ' is-silhouette'}" aria-hidden="true" style="background-image:url('${import.meta.env.BASE_URL}art/${entry.art}');--portrait-ratio:${artRatio}"></span>`;
}
function goalSelection(profile, entry) {
  if (entry.found || !validGoal(entry.id)) return '';
  const selected = profile.goal === entry.id, character = getCharacter(profile.selected);
  const before = runPreparation(profile).inheritance;
  const after = runPreparation({...profile, goal: entry.id}).inheritance;
  const release = before && !after;
  const weapon = entry.weapon ?? EVOLUTIONS[entry.id.split(':')[1]]?.weapon;
  const previous = selected ? null : codexEntries(profile).find(item => item.id === profile.goal)?.name ?? SPECIALIZATIONS[profile.experiment]?.name;
  const note = release ? `${SPECIALIZATIONS[before].name} 전투법을 풀고, 싸우면서 새로 골라요.`
    : weapon && weapon !== character.weapon ? `필요한 무기: ${UPGRADE_META[weapon].name} · 성장 선택에서 먼저 획득하세요.`
    : '성장·보상 선택에서 목표와 관련된 후보를 표시해요.';
  const action = selected ? '목표 해제' : release ? '전투법 풀고 목표 지정' : previous ? '이 목표로 바꾸기' : '이번 판의 목표로 지정';
  return markup`
    <div class="codex-target${selected ? ' is-tracked' : ''}">
      <small>${selected ? '이번 판 목표 · 추적 중' : '목표를 지정하면'}</small>
      <strong>${character.name} · ${after ? SPECIALIZATIONS[after].name : '자유로운 출발'}</strong>
      <p id="goal-preparation-note">${note}${when(previous, () => `<span class="goal-replacement">기존 ‘${previous}’ 목표를 이 목표로 바꿔요.</span>`)}</p>
      <button class="secondary codex-goal" data-codex-goal="${entry.id}" aria-pressed="${selected}" aria-describedby="goal-preparation-note">${action}</button>
      ${when(selected, () => '<button class="primary codex-goal" data-goal-prepare>이 목표로 출발 준비 →</button>')}
    </div>`;
}

const tally = entries => `${entries.filter(e => e.found).length}/${entries.length}`;

function codexFilters(entries, active) {
  return markup`
    <div class="codex-filters" role="group" aria-label="도감 분류">
      ${each(Object.entries(CODEX_GROUPS), ([key, label]) => `<button data-codex-filter="${key}" aria-pressed="${active === key}">${label}<span>${tally(entries.filter(e => key === 'all' || e.group === key))}</span></button>`)}
    </div>`;
}

function codexCard(entry, isCurrent, isGoal) {
  // Companions and keepsakes open up; everything else is found in a run.
  const [done, missing] = ['companions', 'keepsakes'].includes(entry.group) ? ['해금 완료', '미해금'] : ['발견 완료', '미발견'];
  return markup`
    <button class="codex-card ${entry.found ? 'is-found' : 'is-missing'}" data-codex-entry="${entry.id}" aria-pressed="${isCurrent}" style="--tone:${entry.color}">
      <span class="codex-art">${picture(entry)}</span>
      <small>${entry.kind}</small>
      <strong>${entry.name}</strong>
      <span class="codex-state${isGoal ? ' is-goal' : ''}">${isGoal ? '이번 판 목표' : entry.found ? done : missing}</span>
    </button>`;
}

// A found fighting style can be taken along from the first level by its owner.
function inheritOffer(profile, entry) {
  if (!entry.id.startsWith('branch:')) return '';
  const key = entry.id.slice(7);
  const heir = Object.values(CHARACTERS).find(c => c.weapon === entry.weapon && validInheritance(profile, c.id, key));
  return when(heir, () => `<button class="secondary codex-goal" data-prepare-inheritance="${key}" data-heir="${heir.id}">${heir.name}로 출발 준비 →</button>`);
}

function codexDetail(profile, entry) {
  return markup`
    <section class="codex-detail" tabindex="0" aria-live="polite" aria-label="선택한 도감 항목" style="--tone:${entry.color}">
      <button class="secondary codex-return" data-codex-list>← 도감 목록으로</button>
      <div class="codex-detail-art">${picture(entry)}</div>
      <small>${entry.kind} · ${entry.found ? '기록 완료' : '다음 발견을 기다리는 중'}</small>
      <h2 tabindex="-1">${entry.name}</h2>
      <p>${entry.description}</p>
      <p class="codex-effect">${entry.change}</p>
      ${goalSelection(profile, entry)}
      <div class="codex-hint"><strong>${entry.found ? '발견 방법' : '이렇게 기록하세요'}</strong><p>${entry.hint}</p></div>
      <p class="record-line">${entry.use}</p>
      ${inheritOffer(profile, entry)}
    </section>`;
}

export function codexScreen(profile, filter = 'all', selected = null, fromResult = false, detailOpen = false) {
  const entries = codexEntries(profile), found = entries.filter(e => e.found).length;
  const visible = entries.filter(e => filter === 'all' || e.group === filter);
  const current = visible.find(e => e.id === selected) ?? visible[0];
  const collecting = !canEquipKeepsake(profile, 'bookmark');
  return markup`
    ${appHeader('숲의 도감')}
    ${appNavigation('codex', found, entries.length, profile)}
    <div class="codex-workspace" data-detail-open="${detailOpen}">
      <div class="codex-heading">
        <div><h2>숲에서 발견한 것들</h2></div>
        <button class="secondary codex-back" data-close-codex>← ${fromResult ? '결과로 돌아가기' : '출발 준비'}</button>
      </div>
      <div class="codex-progress">
        <div><strong>${found}<span> / ${entries.length}</span></strong><span>발견과 해금</span></div>
        <progress value="${found}" max="${entries.length}" aria-label="도감 수집 진행도"></progress>
        <p>쓰러져도 발견은 남아요. 한 장씩 채워 보세요.</p>
      </div>
      ${when(collecting, () => `<p class="collection-reward-hint"><strong>전투 발견 ${Math.min(3, discoveryCount(profile))}/3</strong><span>첫빛의 책갈피 · 첫 60초 경험치 +20%</span></p>`)}
      ${codexFilters(entries, filter)}
      <div class="codex-layout">
        <div class="codex-list">
          <p class="codex-list-label" role="status">${CODEX_GROUPS[filter]} · ${tally(visible)} 기록 · 항목을 눌러 살펴보세요</p>
          <div class="codex-grid" role="group" aria-label="도감 항목">${each(visible, e => codexCard(e, e.id === current.id, profile.goal === e.id))}</div>
        </div>
        ${codexDetail(profile, current)}
      </div>
    </div>`;
}
