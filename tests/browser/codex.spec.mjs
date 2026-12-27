// The codex and the goals set from it.
import { test, expect, snapshot, reload, scenario, overflow } from './stage.mjs';

test('codex goal persists, marks eligible growth, records on defeat and completes companion mastery', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, wins:1, bestTime:280, totalKills:400, characters:{ash:{wins:1, branches:['duelist'], evolved:true}}, buildDiscoveries:['duelist'], discoveries:['dawn']})));
  await reload(page);
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="branch:sweep"]').click();
  await page.locator('[data-codex-goal]').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('[data-codex-goal]')).toHaveAttribute('aria-pressed', 'true');
  expect((await snapshot(page)).profile.goal).toBe('branch:sweep');
  await page.locator('[data-close-codex]').click();
  await expect(page.locator('.experiment-plan')).toContainText('반월 검법');
  await reload(page); expect((await snapshot(page)).goal).toBe('branch:sweep');
  await page.getByRole('button', {name:'숲에 들어가기'}).click();
  await scenario(page, 'branch-sword');
  await expect(page.locator('[data-upgrade="sweep"] .experiment-badge')).toContainText('이번 판의 목표');
  await expect(page.locator('[data-upgrade="duelist"] .experiment-badge')).toHaveCount(0);
  await page.locator('[data-upgrade="sweep"]').click();
  await expect(page.locator('#evolution-hint')).toContainText('반월 검법 달성');
  await scenario(page, 'record-experiment');
  await expect(page.locator('[data-result-preparation="journal"]')).toContainText('숙련 완료');
  const result = await snapshot(page);
  expect(result.profile.goal).toBeNull(); expect(result.profile.characters.ash.branches).toEqual(['duelist', 'sweep']);
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await expect(page.locator('.mastery-board summary')).toContainText('3/3'); expect((await snapshot(page)).rerolls).toBe(2);
  await page.locator('[data-preparation-tab="vow"]').click(); await page.locator('[data-vow="mist"]').click(); expect((await snapshot(page)).vow).toBe('mist');
  await reload(page); expect((await snapshot(page)).vow).toBe('mist'); expect((await snapshot(page)).rerolls).toBe(2);
});

test('tracked relic highlights only its promised offer and stays unrecorded until the journey ends', async ({page}) => {
  await scenario(page, 'event-altar');
  await page.getByRole('button', {name:'보상 보기'}).click();
  const promised = (await snapshot(page)).encounters[0].rewards;
  const key = promised.find(id => ['dew', 'briar'].includes(id)); expect(key).toBeTruthy();
  await scenario(page, 'record-unlock');
  await page.getByRole('button', {name:'출발 준비',exact:true}).click();
  await page.locator('[data-open-codex]').click();
  await page.locator(`[data-codex-entry="relic:${key}"]`).click(); await page.locator('[data-codex-goal]').click();
  await page.locator('[data-close-codex]').click();
  await page.getByRole('button', {name:'숲에 들어가기'}).click(); await scenario(page, 'event-altar');
  await expect(page.locator('[data-relic]')).toHaveCount(3, {timeout:15000});
  expect((await snapshot(page)).relicChoices).toEqual(promised);
  await expect(page.locator('.goal-guidance')).toContainText('지금 선택 가능');
  await expect(page.locator('.goal-guidance')).toHaveAttribute('data-goal-offered','true');
  await expect(page.locator(`[data-relic="${key}"] .experiment-badge`)).toContainText('이번 판의 목표');
  await expect(page.locator('[data-relic] .experiment-badge')).toHaveCount(1);
  await page.locator(`[data-relic="${key}"]`).click();
  const selected = await snapshot(page); expect(selected.goalProgress.state).toBe('complete');
  expect(selected.profile.goal).toBe(`relic:${key}`); expect(selected.profile.relicDiscoveries).toEqual([]);
  await page.keyboard.press('Escape'); await expect(page.locator('.build-summary')).toContainText('한 판을 마치면 도감에 기록');
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
  test(`reroll and collection controls remain usable inside fixed panels at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    await expect(page.locator('[data-vow="mist"]')).toBeDisabled();
    await page.locator('[data-open-codex]').click();
    await page.locator('[data-codex-entry="evolution:dawn"]').click();
    await page.locator('[data-codex-goal]').click();
    await expect(page.locator('[data-codex-goal]')).toHaveAttribute('aria-pressed','true');
    await page.locator('[data-close-codex]').click();
    await expect(page.locator('.experiment-plan')).toContainText('여명의 검');
    await page.getByRole('button', {name:'숲에 들어가기'}).click();
    await scenario(page, 'upgrade'); const before = await snapshot(page);
    await page.locator('[data-reroll]').click(); const after = await snapshot(page);
    expect(after.choices.some(key => !before.choices.includes(key))).toBe(true);
    expect(after.phase).toBe('upgrade'); expect(after.time).toBe(before.time); expect(after.player.hp).toBe(before.player.hp); expect(after.ranks).toEqual(before.ranks);
    expect(after.rerolls).toBe(0); await expect(page.locator('[data-reroll]')).toBeDisabled();
    await expect(page.locator(`[data-upgrade="${after.choices.find(key => !before.choices.includes(key))}"]`)).toBeFocused();
    await expect(page.locator(`[data-upgrade="${after.choices.find(key => !before.choices.includes(key))}"]`)).toBeInViewport({ratio:.5});
    await expect(page.locator('.reroll-row [role="status"]')).toContainText('후보가 바뀌었어요');
    const bounds = await page.evaluate(() => {const p=document.querySelector('#panel').getBoundingClientRect();return {outer:document.documentElement.scrollHeight-innerHeight, horizontal:document.documentElement.scrollWidth-innerWidth, top:p.top,bottom:p.bottom,height:innerHeight};});
    expect(bounds.outer).toBeLessThanOrEqual(1); expect(bounds.horizontal).toBeLessThanOrEqual(1); expect(bounds.top).toBeGreaterThanOrEqual(0); expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
    await page.locator('[data-upgrade]').first().focus(); await page.keyboard.press('Enter');
    expect((await snapshot(page)).phase).toBe('playing');
  });
}

test('fresh lobby codex shows collection goals without writing records and Escape restores preparation', async ({page}) => {
  const raw=await page.evaluate(()=>localStorage.getItem('ash-profile-v1'));
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeDisabled();
  await expect(page.locator('.codex-door')).toContainText('1 / 25');
  await expect(page.locator('.codex-door')).toHaveAttribute('title',/전투 발견 3개를 모으면/);
  await page.locator('[data-open-codex]').focus();await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'숲의 도감',exact:true})).toBeVisible();
  await expect(page.locator('.codex-card')).toHaveCount(25);
  await expect(page.locator('.codex-card.is-found')).toHaveCount(1);
  await page.locator('[data-codex-filter="weapons"]').click();
  await expect(page.locator('.codex-card')).toHaveCount(9);
  await page.locator('[data-codex-entry="evolution:dawn"]').click();
  await expect(page.locator('.codex-detail')).toContainText('검 3 · 룬 1 · 정예 1');
  await page.locator('.codex-detail').focus();await page.keyboard.press('End');
  await expect.poll(async()=>page.locator('.codex-detail').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  expect(await page.locator('#overlay').evaluate(el=>el.scrollTop)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-open-codex]')).toBeFocused();
  expect((await snapshot(page)).phase).toBe('ready');expect((await snapshot(page)).time).toBe(0);
  expect(await page.evaluate(()=>localStorage.getItem('ash-profile-v1'))).toBe(raw);
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
  test(`codex collection, inspection and return fit ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:60,buildDiscoveries:['sweep','wildfire'],relicDiscoveries:['dew']})));
    await reload(page);
    await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="bookmark"]').click();
    // Capture preparation separately; the codex is checked at the actual viewport below.
    if(viewport.width===1280) await page.setViewportSize({width:1280,height:1000});
    await page.locator('#overlay').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:`test-results/captures/preparation-${viewport.width}.png`,animations:'disabled'});
    await page.setViewportSize(viewport);
    await page.locator('[data-open-codex]').click();
    if(viewport.width<=680) await expect(page.locator('.codex-detail')).toBeHidden();
    const headingBefore=await page.locator('.codex-heading').boundingBox();
    // Inspect the final collection card: only the internal body may scroll.
    await page.locator('[data-codex-entry="keepsake:bookmark"]').click();
    await expect(page.locator('.codex-detail')).toBeVisible();
    await expect(page.locator('.codex-detail')).toContainText('첫 60초 획득 경험치 +20%');
    if(viewport.width<=680) await page.locator('[data-codex-list]').click();
    await expect(page.locator('[data-codex-entry="keepsake:bookmark"]')).toBeInViewport();
    const headingAfter=await page.locator('.codex-heading').boundingBox();
    expect(headingAfter.y).toBeCloseTo(headingBefore.y,0);
    const internal=await page.evaluate(()=>{
      const outer=document.getElementById('overlay'),panel=document.getElementById('panel');
      const list=document.querySelector('.codex-grid'),body=document.querySelector('.codex-layout');
      const r=panel.getBoundingClientRect();
      return {outer:outer.scrollTop,outerOverflow:outer.scrollHeight-outer.clientHeight,panelOverflow:panel.scrollHeight-panel.clientHeight,
        scrolled:Math.max(list.scrollTop,body.scrollTop)>0,fits:r.top>=0&&r.bottom<=innerHeight,documentFits:document.documentElement.scrollHeight<=innerHeight};
    });
    expect(internal).toEqual({outer:0,outerOverflow:0,panelOverflow:0,scrolled:true,fits:true,documentFits:true});
    await page.locator('[data-codex-filter="relics"]').click();
    await expect(page.locator('.codex-card')).toHaveCount(9);
    await page.locator('[data-codex-entry="relic:dew"]').click();
    await expect(page.locator('.codex-detail')).toContainText('경험치 30 수집마다 체력 3 회복');
    if(viewport.width<=680) {
      await expect(page.locator('.codex-detail h2')).toBeFocused();
      await expect(page.locator('.codex-detail h2')).toBeInViewport();
      await page.locator('[data-codex-list]').click();
      await expect(page.locator('[data-codex-entry="relic:dew"]')).toBeFocused();
      await expect(page.locator('[data-codex-entry="relic:dew"]')).toBeInViewport();
    } else await expect(page.locator('[data-codex-entry="relic:dew"]')).toBeFocused();
    const fits=await page.locator('[data-codex-entry], [data-close-codex]').evaluateAll(nodes=>nodes.every(el=>{
      const r=el.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.height>=44;
    }));expect(fits).toBe(true);
    expect(await page.locator('[data-codex-filter]').evaluateAll(nodes=>nodes.every(el=>el.getBoundingClientRect().height>=44))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(viewport.width<=680) await page.locator('.codex-layout').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:`test-results/captures/codex-${viewport.width}.png`,animations:'disabled'});
    await page.locator('[data-close-codex]').click();
    await expect(page.locator('[data-open-codex]')).toBeFocused();
    await page.getByRole('button',{name:'숲에 들어가기'}).click();expect((await snapshot(page)).phase).toBe('playing');
  });
}

test('original collection art reveals real discoveries and the result links to the recorded page', async ({page}) => {
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('.collection-illustration.is-silhouette')).toHaveCount(22);
  await page.locator('[data-codex-entry="relic:bell"]').click();
  await expect(page.locator('.codex-detail .collection-illustration')).toHaveClass(/is-silhouette/);
  await page.screenshot({path:'test-results/captures/polish-codex-locked.png',animations:'disabled'});
  await page.keyboard.press('Escape');
  await scenario(page,'record-experiment');
  await expect(page.locator('.earned-rewards [data-result-entry^="branch:"], .earned-rewards [data-result-entry^="evolution:"], .earned-rewards [data-result-entry^="relic:"]')).toHaveCount(3);
  await expect(page.locator('.earned-rewards .collection-illustration.is-silhouette')).toHaveCount(0);
  await page.screenshot({path:'test-results/captures/polish-discovery-result.png',animations:'disabled'});
  await page.locator('[data-result-entry="branch:sweep"]').click();
  await expect(page.locator('[data-codex-entry="branch:sweep"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-codex-entry="branch:sweep"]')).toBeFocused();
  await expect(page.locator('.codex-detail .collection-illustration')).not.toHaveClass(/is-silhouette/);
  expect((await snapshot(page)).profile.runs).toBe(1);
  await page.screenshot({path:'test-results/captures/polish-codex-discovered.png',animations:'disabled'});
  await page.keyboard.press('Escape'); await page.locator('#restart-game').click();
  expect((await snapshot(page)).ranks.sweep).toBe(0);
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
  test(`codex explains an inheritance change before goal selection at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,depth:4,characters:{grove:{runs:9,wins:5,vowWins:4,deepest:4}},selected:'grove',bestTime:300,totalKills:500,wins:1,altarRuns:1,buildDiscoveries:['sweep','duelist','wildfire','detonation','bulwark'],discoveries:['dawn','comet','lunar'],relicDiscoveries:['coal','fang','bell','sail','dew','briar'],inheritances:{grove:'bulwark'}})));
    await reload(page);
    await expect(page.locator('.camp-mission')).toContainText('도감 추천');
    await page.locator('.camp-mission').click();
    await expect(page.locator('.codex-target')).toContainText('수호 결계 전투법을 풀고');
    await expect(page.locator('[data-codex-goal]')).toHaveText('전투법 풀고 목표 지정');
    expect((await snapshot(page)).inheritance).toBe('bulwark');
    await page.locator('[data-codex-goal]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.codex-target')).toContainText('이번 판 목표 · 추적 중');
    await expect(page.locator('[data-codex-entry="branch:horizon"] .codex-state')).toHaveText('이번 판 목표');
    const selected=await snapshot(page);
    expect(selected.goal).toBe('branch:horizon'); expect(selected.inheritance).toBeNull();
    expect(selected.profile.buildDiscoveries).not.toContain('horizon');
    await expect(page.locator('[data-codex-goal]')).toBeFocused();
    await page.keyboard.press('Tab'); await expect(page.locator('[data-goal-prepare]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#start-game')).toBeFocused();
    await expect(page.locator('[data-inheritance="none"]')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.camp-mission')).toContainText('이번 판 목표');
    expect(await overflow(page)).toEqual({x:0,y:0});
    await reload(page); expect((await snapshot(page)).goal).toBe('branch:horizon');
    await page.locator('#start-game').click(); await page.keyboard.press('Escape');
    const started=await snapshot(page);
    expect(started.goal).toBe('branch:horizon'); expect(started.ranks.orbit).toBe(1);
    expect(started.ranks.bulwark).toBe(0); expect(started.ranks.horizon).toBe(0);
  });
}

test('codex keeps compatible inheritance and explains a secondary weapon goal',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'grove',totalKills:300,buildDiscoveries:['bulwark'],inheritances:{grove:'bulwark'}})));
  await reload(page); await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="branch:sweep"]').click();
  await expect(page.locator('.codex-target')).toContainText('필요한 무기: 황동 검');
  await expect(page.locator('.codex-target')).toContainText('룬 수호자 · 수호 결계');
  await page.locator('[data-codex-entry="relic:dew"]').click();
  await expect(page.locator('[data-codex-goal]')).toHaveText('이번 판의 목표로 지정');
  await page.locator('[data-codex-goal]').click();
  expect((await snapshot(page)).inheritance).toBe('bulwark');
  await page.locator('[data-codex-goal]').click();
  await expect(page.locator('[data-goal-prepare]')).toHaveCount(0);
  const state=await snapshot(page); expect(state.goal).toBeNull(); expect(state.inheritance).toBe('bulwark');
});

test('codex previews replacing a prepared experiment and another collection goal',async({page})=>{
  await scenario(page,'record-experiment'); await page.locator('[data-experiment]').click();
  await page.locator('[data-open-codex]').click(); await page.locator('[data-codex-entry="relic:dew"]').click();
  await expect(page.locator('.goal-replacement')).toHaveText('기존 ‘일점 검법’ 목표를 이 목표로 바꿔요.');
  await expect(page.locator('[data-codex-goal]')).toHaveText('이 목표로 바꾸기');
  expect((await snapshot(page)).experiment).toBe('duelist');
  await page.locator('[data-codex-goal]').click();
  const state=await snapshot(page);expect(state.experiment).toBeNull();expect(state.goal).toBe('relic:dew');
  expect(state.profile.relicDiscoveries).not.toContain('dew');
  await page.locator('[data-codex-entry="evolution:lunar"]').click();
  await expect(page.locator('.goal-replacement')).toContainText('기존 ‘이슬 씨앗’ 목표');
  await expect(page.locator('.codex-target')).toContainText('필요한 무기: 회전 룬');
});
