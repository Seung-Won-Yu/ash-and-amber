// Growth, relics and the events that offer them.
import { test, expect, snapshot, reload, scenario, overflow } from './stage.mjs';

for(const width of [320,740]){
 test(`a new secondary card explains its landing action without clipping at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:width===740?360:568});await scenario(page,'upgrade');
  const card=page.locator('[data-upgrade="ember"]');await expect(card.locator('[data-combo-hint]')).toContainText('돌파 착지 방향으로 불씨 발사');
  await card.scrollIntoViewIfNeeded();await expect(card).toBeInViewport({ratio:.5});
  expect(await card.locator('.upgrade-change').evaluate(e=>e.scrollHeight<=e.clientHeight)).toBe(true);
  await page.screenshot({path:`test-results/captures/landing-combo-card-${width}.png`});
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
}

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 for(const [family,branches] of [['sword',['sweep','duelist']],['ember',['wildfire','detonation']],['orbit',['bulwark','horizon']]]) {
  test(`started secondary ${family} previews its next combat fork without buying it at ${viewport.width}`,async({page})=>{
   await page.setViewportSize(viewport);await scenario(page,`continuation-${family}`);
   const before=await snapshot(page),card=page.locator(`[data-upgrade="${family}"]`);
   expect(before.choices[0]).toBe(family);expect(before.ranks[family]).toBe(1);
   await expect(card.locator('.recipe-link')).toContainText('2단계 · 레벨 3부터 전투법 후보');
   const trigger=page.locator('[data-preview-branches]');await expect(trigger).toContainText('전투법 보기');
   await expect(trigger).toBeInViewport({ratio:1});await trigger.click();
   const dialog=page.getByRole('dialog',{name:'전투법 비교'});await expect(dialog).toBeVisible();
   expect(await dialog.locator('[data-demo-branch]').evaluateAll(els=>els.map(el=>el.dataset.demoBranch))).toEqual(branches);
   await dialog.getByRole('tab').last().click();await expect(dialog.locator('canvas')).toHaveAttribute('data-branch',branches[1]);
   await page.waitForTimeout(120);const unchanged=await snapshot(page);
   for(const key of ['phase','time','ranks','choices','xp','player','profile','rerolls'])expect(unchanged[key]).toEqual(before[key]);
   await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
   expect(await overflow(page)).toEqual({x:0,y:0});
   await page.screenshot({path:`test-results/captures/secondary-fork-${family}-${viewport.width}.png`});
   await card.scrollIntoViewIfNeeded();await card.press('Enter');
   const selected=await snapshot(page);expect(selected.ranks[family]).toBe(2);
   expect(branches.every(key=>selected.ranks[key]===0)).toBe(true);expect(selected.phase).toBe('playing');
  });
 }
}

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 for(const [weapon,branches] of [['sword',['sweep','duelist']],['ember',['wildfire','detonation']],['orbit',['bulwark','horizon']]]) {
  test(`branch comparison demonstrates ${weapon} without choosing or advancing the run at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,`branch-${weapon}`);
    const before=await snapshot(page),trigger=page.locator('[data-preview-branches]');
    await expect(trigger).toBeInViewport({ratio:1});await trigger.click();
    const dialog=page.getByRole('dialog',{name:'전투법 비교'});
    await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'미리보기 닫기'})).toBeFocused();
    await expect(dialog.getByRole('button',{name:'선택 화면으로'})).toBeInViewport({ratio:1});
    const tabs=dialog.getByRole('tab');await expect(tabs).toHaveCount(2);
    const initialFrame=await dialog.locator('canvas').evaluate(el=>el.toDataURL());
    await page.waitForTimeout(250);
    expect(await dialog.locator('canvas').evaluate(el=>el.toDataURL())).not.toBe(initialFrame);
    for(let i=0;i<branches.length;i++) {
      await tabs.nth(i).click();await expect(tabs.nth(i)).toHaveAttribute('aria-selected','true');
      await expect(dialog.locator('canvas')).toHaveAttribute('data-branch',branches[i]);
      const size=await dialog.locator('canvas').boundingBox();expect(size.width).toBeGreaterThan(150);expect(size.height).toBeGreaterThanOrEqual(110);
      expect(await dialog.locator('canvas').evaluate(el=>el.width>0 && el.height>0)).toBe(true);
      if(viewport.width===320) {
        const scene=await dialog.locator('.branch-demo-scene').boundingBox(),copy=await dialog.locator('.branch-demo-copy').boundingBox();
        expect(scene.y+scene.height+8).toBeLessThanOrEqual(copy.y);
      }
    }
    await tabs.last().focus();await page.keyboard.press('ArrowRight');
    await expect(tabs.first()).toBeFocused();await expect(tabs.first()).toHaveAttribute('aria-selected','true');
    await page.keyboard.press('1');await page.keyboard.press('p');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(200);
    const after=await snapshot(page);
    for(const key of ['phase','time','level','xp','ranks','choices','player','profile','rerolls']) expect(after[key]).toEqual(before[key]);
    expect(await overflow(page)).toEqual({x:0,y:0});
    await page.screenshot({path:`test-results/captures/branch-preview-${weapon}-${viewport.width}.png`,animations:'disabled'});
    await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
    await trigger.press('Enter');await expect(dialog).toBeVisible();await expect(dialog.locator('canvas')).toHaveCount(1);
    await dialog.getByRole('button',{name:'선택 화면으로'}).click();await expect(trigger).toBeFocused();
    await page.locator(`[data-upgrade="${branches[0]}"]`).click();expect((await snapshot(page)).ranks[branches[0]]).toBe(1);
    await expect(page.locator('.branch-preview')).toHaveCount(0);
  });
 }
}

test('reduced motion keeps branch comparison still and restores the selection focus',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await scenario(page,'branch-ember');
 await page.locator('[data-preview-branches]').click();
 const dialog=page.getByRole('dialog',{name:'전투법 비교'});
 await expect(dialog).toContainText('정지 장면');
 const before=await dialog.locator('canvas').evaluate(el=>el.toDataURL());
 await page.waitForTimeout(250);
 expect(await dialog.locator('canvas').evaluate(el=>el.toDataURL())).toBe(before);
 await page.setViewportSize({width:740,height:360});
 await expect.poll(()=>dialog.locator('canvas').evaluate(el=>el.width===Math.round(el.clientWidth*Math.min(devicePixelRatio,2)) && el.height===Math.round(el.clientHeight*Math.min(devicePixelRatio,2)))).toBe(true);
 const rotated=await dialog.locator('canvas').evaluate(el=>el.toDataURL());
 await page.waitForTimeout(100);expect(await dialog.locator('canvas').evaluate(el=>el.toDataURL())).toBe(rotated);
 await page.keyboard.press('Shift+Tab');await expect(dialog.getByRole('button',{name:'선택 화면으로'})).toBeFocused();
 await page.keyboard.press('Tab');await expect(dialog.getByRole('button',{name:'미리보기 닫기'})).toBeFocused();
 await page.keyboard.press('Escape');await expect(page.locator('[data-preview-branches]')).toBeFocused();
 expect((await snapshot(page)).phase).toBe('upgrade');
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`pinned goal guides growth and pause without changing the offered build at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="evolution:comet"]').click();await page.locator('[data-codex-goal]').click();
  await page.locator('[data-close-codex]').click();await page.locator('#start-game').click();
  await scenario(page,'goal-comet');
  const before=await snapshot(page),guide=page.locator('.goal-guidance');
  await expect(guide).toContainText('잿불 혜성');await expect(guide).toContainText('추적 불씨 1/3');
  await expect(guide).toContainText('가벼운 발걸음 0/1');await expect(guide).toContainText('정예 처치 0/1');
  await expect(guide).not.toContainText('여명의 검');await expect(guide).toBeInViewport({ratio:1});
  await expect(page.locator('[data-upgrade="fleet"] .experiment-badge')).toHaveText('이번 판의 목표 · 재료');
  await expect(page.locator('[data-upgrade="sword"] .experiment-badge')).toHaveCount(0);
  expect(await page.locator('.choice-list').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
  if(viewport.width===1280) for(const label of await page.locator('.pick-label').all()) await expect(label).toBeInViewport({ratio:1});
  await page.screenshot({path:`test-results/captures/goal-guidance-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-upgrade="fleet"]').click();await page.keyboard.press('Escape');
  const after=await snapshot(page);
  expect(after.ranks.fleet).toBe(1);expect(after.ranks.ember).toBe(before.ranks.ember);expect(after.profile.discoveries).toEqual(before.profile.discoveries);
  await expect(guide).toContainText('가벼운 발걸음 1/1');await expect(guide).toContainText('잿불 혜성');
  await expect(page.locator('#resume-game')).toBeInViewport({ratio:1});
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.locator('#resume-game').click();expect((await snapshot(page)).goal).toBe('evolution:comet');
  await scenario(page,'overflow');await page.locator('[data-upgrade]').first().click();
  await expect(page.locator('.previous-choice')).toBeVisible();
  await expect(page.locator('.goal-guidance')).toContainText('잿불 혜성');
  expect(await page.locator('.choice-list').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
  await expect(page.locator('[data-reroll]')).toBeInViewport({ratio:1});
 });
}

test('a completed or changed target is explained in pause without promising another choice',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,goal:'branch:sweep'})));await reload(page);
 await scenario(page,'branch-sword');await expect(page.locator('.goal-guidance')).toContainText('지금 선택 가능');
 await page.locator('[data-upgrade="duelist"]').click();await page.keyboard.press('Escape');
 await expect(page.locator('.goal-guidance')).toContainText('다른 전투법 선택');
 await expect(page.locator('.goal-guidance')).toContainText('다음 판');
 await expect(page.locator('.goal-guidance .recipe-parts')).toHaveCount(0);
 await scenario(page,'branch-sword');await page.locator('[data-upgrade="sweep"]').click();await page.keyboard.press('Escape');
 await expect(page.locator('.goal-guidance')).toContainText('목표 달성');
 await expect(page.locator('.goal-guidance')).toContainText('한 판을 마치면 도감에 기록');
 expect((await snapshot(page)).profile.buildDiscoveries).toEqual([]);
});

for (const width of [1280,320]) {
  test(`ember build rewards and next evolution stay truthful at ${width}px`, async ({page}) => {
    await page.setViewportSize({width,height:720});await scenario(page,'ember-coal');
    const before=await snapshot(page);
    const coal=page.locator('[data-relic="coal"]');
    await expect(coal).toContainText('22 → 33');
    expect(await coal.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(2);
    await coal.click();
    await expect(page.locator('#reward-notice')).toContainText('22 → 33');
    await expect(page.locator('#evolution-hint')).toContainText('보유 무기 진화 완료');
    await expect(page.locator('#evolution-hint')).not.toHaveClass(/is-ready/);
    await page.keyboard.press('Escape');
    await page.getByText('이번 판의 효과와 성장 기록',{exact:true}).click();
    await expect(page.locator('#pause-equipment')).toContainText('연소 초당 33');
    const after=await snapshot(page);
    expect(after.ranks).toEqual(before.ranks);
    expect(after.relics).toContain('coal');
    expect(await overflow(page)).toEqual({x:0,y:0});
  });
}

test('reroll focuses a genuinely changed candidate while preserving ready evolution', async ({page}) => {
  await scenario(page, 'evolution');
  const before = await snapshot(page);
  expect(before.choices).toContain('dawn');
  await page.locator('[data-reroll]').click();
  const after = await snapshot(page);
  expect(after.choices).toContain('dawn');
  const fresh = after.choices.find(key => !before.choices.includes(key));
  expect(fresh).toBeTruthy();
  await expect(page.locator(`[data-upgrade="${fresh}"]`)).toBeFocused();
  expect(after.ranks).toEqual(before.ranks); expect(after.time).toBe(before.time);
  await page.keyboard.press('Enter');
  expect((await snapshot(page)).phase).toBe('playing');
  expect((await snapshot(page)).ranks.dawn).toBe(before.ranks.dawn);
});

test('short landscape keeps combat return and reroll controls visible without scrolling', async ({page}) => {
  await page.setViewportSize({width:740,height:360});
  const inside = async selector => {
    // Measured once the panel has settled: mid-entrance a 44px button reads 43.99998.
    await page.locator(selector).evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getComputedTiming().endTime !== Infinity).map(a => a.finished.catch(() => {}))));
    const box = await page.locator(selector).boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(360);
    expect(box.height).toBeGreaterThanOrEqual(44);
  };
  await page.locator('#start-game').click();
  await page.locator('#pause').click();
  await inside('#resume-game');
  await page.locator('#resume-game').click();
  expect((await snapshot(page)).phase).toBe('playing');
  await scenario(page,'recovery-choice');
  await inside('[data-reroll]');
  await page.locator('[data-reroll]').click();
  expect((await snapshot(page)).rerolls).toBe(0);
});

for (const [weapon, first, second] of [['sword','sweep','duelist'],['ember','wildfire','detonation'],['orbit','bulwark','horizon']]) {
  test(`specialization ${weapon} offers a real exclusive choice and records selection in pause`, async ({page})=>{
    await scenario(page,`branch-${weapon}`);
    await expect(page.locator(`[data-upgrade="${first}"]`)).toBeVisible();
    await expect(page.locator(`[data-upgrade="${second}"]`)).toBeVisible();
    const time=(await snapshot(page)).time;await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(time);
    await page.screenshot({path:`test-results/captures/branch-${weapon}.png`});
    await page.locator(`[data-upgrade="${second}"]`).click();
    expect((await snapshot(page)).ranks[second]).toBe(1);expect((await snapshot(page)).ranks[first]).toBe(0);
    await page.keyboard.press('Escape');await expect(page.locator('.build-summary')).toContainText('이번 판의 전투법');
    await expect(page.locator('.build-summary')).not.toContainText('무기 3단계부터');
    await expect(page.locator('.build-summary')).toContainText({duelist:'재사용 +0.12초',detonation:'발사 간격 1.25초',horizon:'회전 반경 +48'}[second]);
  });
}

for (const [weapon, branch, evolution] of [['sword','duelist','dawn'],['ember','wildfire','comet'],['orbit','horizon','lunar']]) {
  test(`weapon identity ${weapon} shows a chosen fork, its actual evolution combination and fresh retry`, async ({page}) => {
    await page.setViewportSize(weapon === 'sword' ? {width:1280,height:720} : weapon === 'ember' ? {width:320,height:640} : {width:740,height:360});
    await scenario(page, `branch-${weapon}`);
    await expect(page.locator('.upgrade-commitment')).toContainText('하나만');
    await expect(page.locator('.upgrade-commitment')).toContainText('진화한 뒤에도 유지');
    await page.locator(`[data-upgrade="${branch}"]`).click();
    const slot = page.locator(`[data-weapon="${weapon}"]`);
    await expect(slot).toHaveAttribute('data-weapon-art', branch);
    await expect(slot).toHaveClass(/is-specialized/);
    await expect(slot.locator('.collection-illustration')).toHaveCount(1);
    await expect(slot.locator('.weapon-state')).toHaveText('전투법');
    await expect(slot).toHaveAttribute('aria-label', new RegExp({duelist:'일점 검법',wildfire:'번지는 불꽃',horizon:'별자리 궤도'}[branch]));
    const bounds = await slot.boundingBox(), viewport = page.viewportSize();
    expect(bounds.x).toBeGreaterThanOrEqual(0); expect(bounds.x+bounds.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(viewport.height);
    const stateBounds = await slot.locator('.weapon-state').boundingBox(), rankBounds = await slot.locator('span').boundingBox();
    const labelsSeparated = stateBounds.x+stateBounds.width < rankBounds.x || rankBounds.x+rankBounds.width < stateBounds.x || stateBounds.y+stateBounds.height < rankBounds.y || rankBounds.y+rankBounds.height < stateBounds.y;
    expect(labelsSeparated, 'weapon stage and rank must not overlap with any platform font').toBe(true);
    await page.screenshot({path:`test-results/captures/growth-identity-${weapon}.png`,animations:'disabled'});
    // A second fixture supplies earned prerequisites while keeping this same branch.
    // The evolution itself is selected through the real card and chooseUpgrade path.
    await scenario(page, `evolution-specialized-${branch}`);
    expect((await snapshot(page)).ranks[branch]).toBe(1);
    await page.locator(`[data-upgrade="${evolution}"]`).click();
    await expect(slot).toHaveAttribute('data-weapon-art', evolution);
    await expect(slot.locator('.weapon-state')).toHaveText('진화');
    expect((await snapshot(page)).ranks[branch]).toBe(1);
    await expect(slot).toHaveAttribute('aria-label', new RegExp({duelist:'일점 검법',wildfire:'번지는 불꽃',horizon:'별자리 궤도'}[branch]));
    await scenario(page, 'defeat');
    await page.getByRole('button', {name:'다시 숲으로'}).click();
    await expect(page.locator('#weapons .is-specialized, #weapons .is-evolved')).toHaveCount(0);
    await expect(page.locator('[data-weapon="sword"]')).toHaveAttribute('data-weapon-art', 'sword');
  });
}

for (const [art, family, branch] of [['duelist','sword','일점 검법'],['wildfire','ember','번지는 불꽃'],['horizon','orbit','별자리 궤도'],['dawn','sword','일점 검법'],['comet','ember','번지는 불꽃'],['lunar','orbit','별자리 궤도']]) {
  test(`growth card ${art} retains chosen art and specialization when strengthening it`, async ({page}) => {
    await page.setViewportSize(['horizon','lunar'].includes(art) ? {width:740,height:360} : art === 'wildfire' ? {width:320,height:640} : art === 'comet' ? {width:390,height:844} : {width:1280,height:720});
    await scenario(page, `strengthen-${art}`);
    const card = page.locator(`[data-upgrade="${family}"]`);
    await expect(card).toHaveAttribute('data-weapon-art', art);
    await expect(card.locator('.collection-illustration')).toHaveCount(1);
    await expect(card.locator('.upgrade-path')).toHaveText(`${branch} 유지`);
    await expect(card).toContainText('4단계');
    if (art === 'duelist') await expect(card).toContainText('좁은 방향');
    if (art === 'comet') { await expect(card).toContainText('지속 피해'); await expect(card).not.toContainText('터져'); }
    expect(await page.evaluate(()=>document.documentElement.scrollHeight === innerHeight && document.documentElement.scrollWidth === innerWidth)).toBe(true);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({path:`test-results/captures/growth-upgrade-${art}.png`,animations:'disabled'});
    await page.keyboard.press('1');
    expect((await snapshot(page)).ranks[family]).toBe(4);
    await expect(page.locator(`[data-weapon="${family}"]`)).toHaveAttribute('data-weapon-art', art);
  });
}

test('altar completes through real time, rewards once, and relic choice resumes input',async({page})=>{
  await scenario(page,'event-altar');await expect(page.locator('#encounter-hud')).toContainText('봉인 제단');
  await page.getByRole('button',{name:'보상 보기'}).click();
  const promised=(await snapshot(page)).encounters[0].rewards;
  await expect(page.locator('[data-preview-relic]')).toHaveCount(3);
  await page.getByRole('button',{name:'전장으로 돌아가기'}).click();
  await expect(page.locator('[data-relic]')).toHaveCount(3,{timeout:15000});
  expect(await page.locator('[data-relic]').evaluateAll(nodes=>nodes.map(n=>n.dataset.relic))).toEqual(promised);
  const before=await snapshot(page);expect(before.encounters[0].state).toBe('completed');await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(before.time);
  await page.screenshot({path:'test-results/captures/relic-desktop.png'});
  await page.keyboard.press('1');expect((await snapshot(page)).relics).toHaveLength(1);
  await page.keyboard.down('d');await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(25);await page.keyboard.up('d');
  await page.keyboard.press('Escape');await expect(page.locator('.build-summary')).toContainText('숲의 유물 1/2');
});

test('chest consent can be declined and accepted curse completes in ordinary time',async({page})=>{
  await scenario(page,'event-chest');
  for(const [width,height] of [[1440,900],[390,844],[740,360]]){await page.setViewportSize({width,height});
   expect(await page.locator('#open-chest').evaluate(button=>button.scrollWidth-button.clientWidth),`${width}px chest button holds its words`).toBeLessThanOrEqual(0);}
  await page.setViewportSize({width:1280,height:720});
  await page.getByRole('button',{name:'저주 상자 살펴보기'}).click();
  await expect(page.getByRole('heading',{name:'저주를 받아들일까요?'})).toBeVisible();
  await expect(page.locator('[data-preview-relic]')).toHaveCount(3);
  const time=(await snapshot(page)).time;await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(time);
  const heldOffer=(await snapshot(page)).encounters.find(e=>e.kind==='chest').rewards;
  for (const key of ['Escape', 'p']) {
    await page.keyboard.press(key);
    expect((await snapshot(page)).phase).toBe('playing');
    expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('available');
    await page.locator('#open-chest').click();
    expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').rewards).toEqual(heldOffer);
  }
  await page.getByRole('button',{name:'나중에 결정하기'}).click();
  await page.locator('#open-chest').click();
  await page.getByRole('button',{name:'이번 판의 상자 포기'}).click();
  expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('declined');
  await scenario(page,'event-chest');await page.getByRole('button',{name:'저주 상자 살펴보기'}).click();
  const promised=(await snapshot(page)).encounters.find(e=>e.kind==='chest').rewards;
  await page.getByRole('button',{name:'저주 받아들이기'}).click();await expect(page.locator('#encounter-hud')).toContainText('접촉 피해 +25%');
  await page.keyboard.press('Escape');const paused=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).encounters).toEqual(paused.encounters);
  await page.getByRole('button',{name:'전투 계속하기'}).click();await expect(page.locator('[data-relic]')).toHaveCount(3,{timeout:22000});
  expect(await page.locator('[data-relic]').evaluateAll(nodes=>nodes.map(n=>n.dataset.relic))).toEqual(promised);
  expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('completed');
  await page.locator('[data-relic]').nth(2).click();expect((await snapshot(page)).relics).toHaveLength(1);
});

for(const viewport of [{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
  test(`expansion objectives and choice cards fit ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'event-chest');
    const hud=await page.locator('#encounter-hud').boundingBox(),touch=await page.locator('#touch').boundingBox();
    expect(hud.x).toBeGreaterThanOrEqual(0);expect(hud.x+hud.width).toBeLessThanOrEqual(viewport.width);
    if(touch)expect(hud.y+hud.height).toBeLessThan(touch.y);
    await page.screenshot({path:`test-results/captures/event-${viewport.width}.png`});
    await page.getByRole('button',{name:'저주 상자 살펴보기'}).click();await page.getByRole('button',{name:'이번 판의 상자 포기'}).click();
    await scenario(page,'branch-ember');await page.locator('[data-upgrade="wildfire"]').scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:`test-results/captures/branch-${viewport.width}.png`});
    await page.locator('[data-upgrade="wildfire"]').click();expect((await snapshot(page)).ranks.wildfire).toBe(1);
  });
}

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`recovery choices show current and resulting health without forcing a selection at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'recovery-choice');
  await expect(page.locator('.upgrade-health')).toContainText('27 / 100');
  await expect(page.locator('.upgrade-health')).toContainText('회복 선택 가능');
  await expect(page.locator('.upgrade-card')).toHaveCount(3);await expect(page.locator('.is-recovery')).toHaveCount(2);
  await expect(page.locator('[data-upgrade="sword"]')).toBeFocused();
  await expect(page.locator('[data-upgrade="vitality"] .upgrade-change')).toContainText('최대 체력 100 → 120 · 현재 체력 27 → 57');
  await expect(page.locator('[data-upgrade="heal"] .upgrade-change')).toContainText('체력 27 → 67 / 100');
  const before=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(before.time);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`test-results/captures/recovery-choice-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-upgrade="vitality"]').click();const result=await snapshot(page);expect(result.player.hp).toBe(57);expect(result.player.maxHp).toBe(120);expect(result.phase).toBe('playing');
  await scenario(page,'recovery-choice');await page.keyboard.press('3');expect((await snapshot(page)).player.hp).toBe(67);
  await scenario(page,'recovery-choice-full');await expect(page.locator('.upgrade-health')).toContainText('100 / 100');
  await expect(page.locator('.is-recovery')).toHaveCount(0);await expect(page.locator('[data-upgrade="heal"] .upgrade-change')).toContainText('체력 100 → 100 / 100');
 });
}

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`reward preview freezes the objective, fits and resumes without a grant at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'event-altar');
  await page.getByRole('button',{name:'보상 보기'}).click();
  await expect(page.getByRole('heading',{name:'봉인 제단의 보상'})).toBeVisible();
  await expect(page.locator('[data-preview-relic]')).toHaveCount(3);
  // Something to endure, something to bait with, something for the weapon in hand.
  await expect(page.locator('.relic-context.is-future')).toHaveCount(0);
  await expect(page.locator('[data-preview-relic]').filter({hasText:/유인|빈틈/})).not.toHaveCount(0);
  const before=await snapshot(page);await page.waitForTimeout(150);
  expect((await snapshot(page)).time).toBe(before.time);
  expect((await snapshot(page)).encounters).toEqual(before.encounters);
  await page.keyboard.press('1');expect((await snapshot(page)).phase).toBe('preview');
  expect((await snapshot(page)).relics).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`test-results/captures/reward-preview-${viewport.width}.png`});
  await page.getByRole('button',{name:'전장으로 돌아가기'}).click();
  await expect.poll(async()=>(await snapshot(page)).time).toBeGreaterThan(before.time);
  await page.getByRole('button',{name:'보상 보기'}).click();
  expect((await snapshot(page)).encounters[0].rewards).toEqual(before.encounters[0].rewards);
  await page.keyboard.press('Escape');expect((await snapshot(page)).phase).toBe('playing');
 });
}

for (const [name,key] of [['evolution','dawn'],['evolution-comet','comet'],['evolution-lunar','lunar']]) {
  test(`real ${key} choice celebrates without changing pause, reduced motion or retry`, async ({page}) => {
    await scenario(page,name); await page.locator(`[data-upgrade="${key}"]`).click();
    await expect.poll(async()=>(await snapshot(page)).celebration?.key).toBe(key);
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const frozen = await snapshot(page);
    await page.waitForTimeout(150); expect((await snapshot(page)).celebration).toEqual(frozen.celebration);
    await page.locator('#overlay').evaluate(el=>el.style.visibility='hidden');
    await page.screenshot({path:`test-results/captures/polish-evolution-${key}.png`});
    await page.emulateMedia({reducedMotion:'reduce'});
    // MediaQueryList updates may reach existing objects on the next frame (WebKit/Firefox).
    await expect.poll(async()=>(await snapshot(page)).celebration?.shards).toBe(0);
    expect((await snapshot(page)).time).toBe(frozen.time);
    await page.locator('#overlay').evaluate(el=>el.style.visibility='');
    await page.getByRole('button',{name:'계속하기'}).click();
    await expect.poll(async()=>(await snapshot(page)).celebration).toBeNull();
    await scenario(page,'defeat'); await page.locator('#restart-game').click();
    expect((await snapshot(page)).celebration).toBeNull();
  });
}

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`choice list scrolls internally and keeps reroll reachable at ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'branch-sword');
  const frozen=await snapshot(page);
  for (const card of await page.locator('[data-upgrade]').all()) {
    expect(await card.evaluate(el=>el.scrollHeight-el.clientHeight), 'choice content must not be clipped').toBeLessThanOrEqual(2);
  }
  await expect(page.locator('[data-reroll]')).toBeInViewport({ratio:1});
  await page.locator('[data-upgrade]').last().scrollIntoViewIfNeeded();
  await expect(page.locator('[data-reroll]')).toBeInViewport({ratio:1});
  expect(await page.locator('#panel').evaluate(el=>el.scrollTop)).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
  expect((await snapshot(page)).time).toBe(frozen.time);
  await page.screenshot({path:`test-results/captures/choices-polish-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-reroll]').click();
  await expect(page.locator('.reroll-row')).toContainText('후보가 바뀌었어요.');
 });
}

test('reward feedback survives a pause and leaves the field after active play',async({page})=>{
 await scenario(page,'recovery-choice');await page.locator('[data-upgrade="vitality"]').click();
 await expect(page.locator('#reward-notice')).toBeVisible();
 await expect(page.locator('#reward-notice')).toContainText('27 → 57');
 await page.getByRole('button',{name:'일시정지',exact:true}).click();
 const paused=await snapshot(page);await page.waitForTimeout(3300);
 expect((await snapshot(page)).time).toBe(paused.time);
 await expect(page.locator('#reward-notice')).toBeHidden();
 await page.locator('#resume-game').click();
 await expect(page.locator('#reward-notice')).toBeVisible();
 await expect(page.locator('#reward-notice')).toBeHidden({timeout:5000});
});

test('journey growth context reflects current ranks and a ready evolution',async({page})=>{
  await scenario(page,'recovery-choice');
  await expect(page.locator('.growth-recipe')).toContainText('황동 검 1/3');
  await expect(page.locator('.growth-recipe')).toContainText('여명의 검');
  await expect(page.locator('[data-upgrade="sword"] .recipe-link')).toContainText('2단계 · 레벨 3부터 전투법 후보');
  await expect(page.locator('[data-upgrade="sword"] .recipe-link')).toContainText('반월 검법 · 일점 검법');
  await scenario(page,'evolution');
  await expect(page.locator('.growth-recipe')).toContainText('조건 완성 · 이번 선택에서 진화하세요');
  await expect(page.locator('.growth-recipe .recipe-parts')).toHaveCount(0);
  await expect(page.locator('[data-upgrade="dawn"] .pick-label')).toContainText('지금 진화하기');
  await page.screenshot({path:'test-results/captures/journey-growth.png'});
  await page.locator('[data-upgrade="dawn"]').click();
  await page.locator('[data-inspect-weapon="sword"]').click();
  await expect(page.locator('[data-build-weapon="sword"]')).toContainText('진화 완료');
});

for(const viewport of [{width:320,height:568},{width:740,height:360}]) {
  test(`growth decisions stay accessible without page scrolling at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await scenario(page,'recovery-choice');
    await expect(page.locator('[data-upgrade="sword"]')).toHaveAttribute('data-choice-kind','upgrade');
    await expect(page.locator('[data-upgrade="heal"]')).toHaveAttribute('data-choice-kind','recovery');
    await expect(page.locator('[data-upgrade="sword"] .choice-heading')).toContainText('1 → 2단계');
    await page.locator('[data-upgrade="heal"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-upgrade="heal"]')).toBeInViewport();
    expect(await overflow(page)).toEqual({x:0,y:0});
    await page.screenshot({path:`test-results/captures/benchmark-growth-${viewport.width}.png`,animations:'disabled'});
    await page.locator('[data-upgrade="heal"]').click();
    expect((await snapshot(page)).phase).toBe('playing');
  });
}

test('deferred chest explains the actual deadline and announces expiry once',async({page})=>{
 await scenario(page,'event-deadline');
 await expect(page.locator('.encounter-deadline')).toHaveText('상자 수락까지 1초 남음 · 전투 경과 3:45에 사라져요.');
 const before=await snapshot(page); await page.waitForTimeout(150);
 expect((await snapshot(page)).time).toBe(before.time);
 await page.locator('#close-chest').click();
 await expect(page.locator('#encounter-copy')).toContainText('마감 1초');
 await expect.poll(async()=>(await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('expired');
 await expect(page.locator('#notice')).toHaveText('미완료 사건이 사라졌어요 · 다음 대결을 준비하세요');
 await expect(page.locator('#open-chest')).toBeHidden(); await expect(page.locator('#encounter-hud')).toBeHidden();
 expect((await snapshot(page)).relics).toEqual([]);
});

for (const viewport of [{width:1280,height:720},{width:390,height:844}]) for (const [name,selector,key] of [['upgrade','data-upgrade','sword'],['ember-coal','data-relic','coal']]) {
 test(`field selection carries artwork without delaying input and respects reduced motion: ${name} at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await scenario(page,name);
  await page.screenshot({path:`test-results/captures/field-choice-${name}-${viewport.width}.png`,animations:'disabled'});
  const before=await snapshot(page);
  await page.locator(`[${selector}="${key}"]`).click();
  const chosen=await snapshot(page);
  expect(chosen.phase).toBe('playing');
  if(selector==='data-relic') expect(chosen.relics).toEqual(['coal']);
  else expect(chosen.ranks[key]).toBe(before.ranks[key]+1);
  await expect(page.locator('.choice-flight')).toHaveCount(1);
  await expect(page.locator('.choice-flight')).toHaveAttribute('aria-hidden','true');
  expect(await page.locator('.choice-flight').evaluate(el=>getComputedStyle(el).pointerEvents)).toBe('none');
  const destination=await page.locator('.choice-flight').evaluate(el=>{
   const frame=el.getAnimations()[0].effect.getKeyframes().at(-1),matrix=new DOMMatrix(frame.transform);
   return {x:parseFloat(el.style.left)+25+matrix.m41,y:parseFloat(el.style.top)+25+matrix.m42};
  });
  const target=await page.locator(selector==='data-relic'?'.health-pocket':'[data-weapon="sword"]').boundingBox();
  expect(target.width).toBeGreaterThan(0);expect(target.height).toBeGreaterThan(0);
  expect(destination.x).toBeGreaterThanOrEqual(target.x);expect(destination.x).toBeLessThanOrEqual(target.x+target.width);
  expect(destination.y).toBeGreaterThanOrEqual(target.y);expect(destination.y).toBeLessThanOrEqual(target.y+target.height);
  await page.keyboard.down('d');
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(chosen.player.x+2);
  await page.keyboard.up('d');
  await expect(page.locator('.choice-flight')).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('body')).toHaveClass(/reduce-motion/);
  await scenario(page,name);
  await page.locator(`[${selector}="${key}"]`).click();
  expect((await snapshot(page)).phase).toBe('playing');
  await expect(page.locator('.choice-flight')).toHaveCount(0);
 });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 for(const [stage,rank,count] of [['three',3,1],['five',5,2]]) {
  test(`blade growth ${rank} discloses fresh-target continuation and stays selectable at ${viewport.width}`,async({page})=>{
   await page.setViewportSize(viewport);await scenario(page,`chain-growth-${stage}`);
   const card=page.locator('[data-upgrade="sword"]'),text=`새 적 ${count}명까지 이어 베기`;
   await expect(card.locator('.upgrade-change')).toContainText(text);
   await expect(card.locator('[data-pattern-change]')).toContainText(text);
   await expect(card.locator('.choice-heading b')).toHaveText('공격 변화');
   await expect(card.locator('.pattern-stats')).toContainText('피해');
   expect(await card.locator('.upgrade-change').evaluate(el=>el.querySelector('[data-pattern-change]').getBoundingClientRect().bottom <= el.querySelector('.pattern-stats').getBoundingClientRect().top)).toBe(true);
   await card.scrollIntoViewIfNeeded();await expect(card).toBeInViewport({ratio:.5});
   expect(await card.locator('.upgrade-change').evaluate(el=>el.scrollHeight===el.clientHeight)).toBe(true);
   expect(await overflow(page)).toEqual({x:0,y:0});
   await page.screenshot({path:`test-results/captures/blade-growth-${rank}-${viewport.width}.png`});
   await card.press('Enter');expect((await snapshot(page)).ranks.sword).toBe(rank);
   expect((await snapshot(page)).phase).toBe('playing');await expect(page.locator('#reward-notice')).toContainText(text);
   await page.keyboard.press('Escape');const paused=await snapshot(page);await page.waitForTimeout(80);expect((await snapshot(page)).time).toBe(paused.time);
  });
 }
}

for(const width of [1280,390,320,740]) for(const family of ['ember','orbit']) for(const [stage,rank] of [['three',3],['five',5]]) {
 test(`secondary growth ${family} ${rank} exposes its action and tradeoff at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:width===740?360:width===320?568:720});await scenario(page,`growth-${family}-${stage}`);
  const card=page.locator(`[data-upgrade="${family}"]`);
  const text=family==='ember'?(rank===3?'1회 도약':'1 → 2회'):(rank===3?'옆으로 -25%':'옆으로 -40%');
  await expect(card.locator('.upgrade-change')).toContainText(text);
   await expect(card.locator('[data-pattern-change]')).toContainText(text);
   await expect(card.locator('.choice-heading b')).toHaveText('공격 변화');
   await expect(card.locator('.pattern-stats')).toContainText('피해');
   expect(await card.locator('.upgrade-change').evaluate(el=>el.querySelector('[data-pattern-change]').getBoundingClientRect().bottom <= el.querySelector('.pattern-stats').getBoundingClientRect().top)).toBe(true);
  await card.scrollIntoViewIfNeeded();await expect(card).toBeInViewport({ratio:.5});
  expect(await card.locator('.upgrade-change').evaluate(el=>el.clientHeight===el.scrollHeight)).toBe(true);
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/secondary-growth-${family}-${rank}-${width}.png`});
  await card.press('Enter');expect((await snapshot(page)).ranks[family]).toBe(rank);await expect(page.locator('#reward-notice')).toContainText(text);
  await page.keyboard.press('Escape');await expect(page.locator('.field-loadout')).toContainText(family==='ember'?'도약마다 피해는 절반':'멈추면 원형');
 });
}
