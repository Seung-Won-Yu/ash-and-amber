import { canEquipKeepsake } from '../rules/journey.js';
import { icon } from './icons.js';
import { markup } from './markup.js';
import { forestCrest } from './ui-art.js';

export function appHeader(title) {
  return markup`
  <header class="app-header camp-heading">
    <div class="camp-brand">${forestCrest()}<div><p class="eyebrow">ASH & AMBER</p><h1 id="panel-title">${title}</h1></div></div>
    <div class="app-tools">
      <button class="app-tool" data-app-fullscreen aria-label="전체 화면" aria-pressed="false" title="전체 화면">${icon('fullscreen')}</button>
      <button class="app-tool" data-app-settings aria-label="게임 설정" title="게임 설정">${icon('settings')}</button>
    </div><span class="app-status" data-app-status role="status"></span>
  </header>`;
}

export function appNavigation(active, found, total, profile) {
  const collecting = !canEquipKeepsake(profile, 'bookmark');
  return markup`
  <nav class="camp-navigation camp-tabs app-navigation" aria-label="로비 메뉴">
    <button data-camp-section="prepare" aria-pressed="${active === 'prepare'}">${icon('prepare')}<span>출발 준비</span></button>
    <button class="codex-door" data-open-codex aria-pressed="${active === 'codex'}"${collecting ? ' title="전투 발견 3개를 모으면 첫빛의 책갈피 · 첫 60초 경험치 +20%"' : ''}>${icon('book')}<span>숲의 도감</span><b>${found} / ${total}</b></button>
    <button data-camp-section="journal" aria-pressed="${active === 'journal'}">${icon('journal')}<span>숙련과 기록</span></button>
  </nav>`;
}
