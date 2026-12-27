// The end of a run: what was earned, kept and offered next.
import { test, expect, snapshot, artReady, reload, scenario, overflow } from './stage.mjs';

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]){
 test(`an earned next combat style starts through inheritance without repeating discovery at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'record-known-experiment');
  await expect(page.getByRole('button',{name:'이 전투법으로 준비',exact:true})).toBeVisible();
  const before=await snapshot(page);expect(before.profile.inheritances.ash).toBe('sweep');
  await expect(page.locator('.next-experiment')).toContainText('발견한 전투법');
  const action=page.getByRole('button',{name:'이 전투법으로 준비',exact:true});await action.click();
  const prepared=await snapshot(page);expect(prepared.phase).toBe('ready');
  expect(prepared.profile.selected).toBe('ash');expect(prepared.profile.inheritances.ash).toBe('duelist');
  expect(prepared.profile.experiment).toBeNull();expect(prepared.profile.goal).toBeNull();
  expect(prepared.profile.runs).toBe(before.profile.runs);expect(prepared.profile.totalKills).toBe(before.profile.totalKills);
  await expect(page.locator('[data-inheritance="duelist"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.experiment-plan')).toHaveCount(0);
  await reload(page);await page.getByRole('button',{name:'숲에 들어가기',exact:true}).click();
  const fresh=await snapshot(page);
  expect(fresh.inheritance).toBe('duelist');expect(fresh.experiment).toBeNull();expect(fresh.goal).toBeNull();
  expect(Object.fromEntries(Object.entries(fresh.ranks).filter(([,rank])=>rank>0))).toEqual({sword:1,duelist:1});
  expect(fresh.level).toBe(1);expect(fresh.relics).toEqual([]);expect(fresh.profile.runs).toBe(before.profile.runs);
  await page.keyboard.press('Escape');
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
}

test('an earned next style remains usable in memory when its save fails',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new Error('quota');};});
 await reload(page);await scenario(page,'record-known-experiment');
 await expect(page.getByRole('button',{name:'이 전투법으로 준비',exact:true})).toBeVisible();const before=await snapshot(page);
 await page.getByRole('button',{name:'이 전투법으로 준비',exact:true}).click();
 await expect(page.locator('.storage-note')).toContainText('기록을 저장하지 못했어요');
 expect((await snapshot(page)).profile.inheritances.ash).toBe('duelist');
 await page.getByRole('button',{name:'숲에 들어가기',exact:true}).click();const fresh=await snapshot(page);
 expect(fresh.inheritance).toBe('duelist');expect(fresh.ranks.duelist).toBe(1);
 expect(fresh.profile.runs).toBe(before.profile.runs);expect(fresh.relics).toEqual([]);
});

for (const viewport of [{width:1280,height:720}, {width:320,height:740}, {width:740,height:360}]) {
  test(`new discoveries lead into an optional saved experiment at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    await scenario(page, 'record-experiment');
    await expect(page.locator('.result-takeaway')).toContainText('반월 검법');
    await expect(page.locator('.result-takeaway')).toContainText('여명의 검');
    await expect(page.locator('.result-takeaway')).toContainText('왕을 노리는 송곳니');
    await expect(page.locator('.earned-rewards [data-result-entry^="branch:"], .earned-rewards [data-result-entry^="evolution:"], .earned-rewards [data-result-entry^="relic:"]')).toHaveCount(3);
    await expect(page.locator('[data-experiment]')).toHaveAttribute('data-experiment', 'duelist');
    await page.locator('.next-experiment').scrollIntoViewIfNeeded();
    const box = await page.locator('.next-experiment').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({path:`test-results/captures/next-experiment-${viewport.width}.png`});
    await page.getByRole('button', {name:'다음 판에 써 보기'}).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
    await expect(page.getByRole('button', {name:'숲에 들어가기'})).toBeInViewport();
    await reload(page);
    await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
    expect((await snapshot(page)).profile.runs).toBe(1);
    await page.locator('.experiment-plan').scrollIntoViewIfNeeded();
    await page.screenshot({path:`test-results/captures/experiment-plan-${viewport.width}.png`});
    await page.getByRole('button', {name:'숲에 들어가기'}).click();
    let fresh = await snapshot(page);
    expect(fresh.experiment).toBe('duelist'); expect(fresh.ranks.sword).toBe(1);
    expect(fresh.ranks.duelist).toBe(0); expect(fresh.ranks.sweep).toBe(0); expect(fresh.ranks.dawn).toBe(0); expect(fresh.relics).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('.experiment-progress')).toContainText('1/2단계');
    await scenario(page, 'experiment-offer');
    await expect(page.locator('[data-upgrade="duelist"] .experiment-badge')).toHaveText('이번 판의 목표');
    await expect(page.locator('[data-upgrade="sweep"]')).toBeEnabled();
    await page.locator('[data-upgrade="duelist"]').scrollIntoViewIfNeeded();
    await page.screenshot({path:`test-results/captures/experiment-offer-${viewport.width}.png`});
    await page.locator('[data-upgrade="duelist"]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.experiment-progress.is-complete')).toContainText('일점 검법 선택 완료');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await scenario(page, 'defeat');
    await page.getByRole('button', {name:'다시 숲으로'}).click();
    fresh = await snapshot(page);
    expect(fresh.experiment).toBe('duelist'); expect(fresh.ranks.duelist).toBe(0); expect(fresh.ranks.sword).toBe(1);
  });
}

test('already discovered choices and unrecorded scenes do not announce new discoveries', async ({page}) => {
  await scenario(page, 'record-experiment');
  await expect(page.locator('.result-takeaway')).toBeVisible();
  await scenario(page, 'record-experiment');
  await expect(page.locator('.result-earned')).toContainText('새 발견은 없지만');
  expect((await snapshot(page)).profile.runs).toBe(2);
  await scenario(page, 'defeat');
  await expect(page.locator('.result-earned')).toContainText('새 발견은 없지만');
  expect((await snapshot(page)).profile.runs).toBe(2);
});

test('earned companions, selection and journey records survive reload without duplicate results',async({page})=>{
  await expect(page.locator('[data-character="ember"]')).toBeDisabled();
  await expect(page.locator('[data-character="grove"]')).toBeDisabled();
  await scenario(page,'record-unlock');
  await expect(page.locator('.result-takeaway')).toContainText('불씨술사');
  await expect(page.locator('.result-takeaway')).toContainText('룬 수호자');
  await page.locator('.battle-record summary').click();
  await expect(page.locator('.damage-row')).toContainText('560');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await expect(page.locator('[data-character="ember"]')).toBeEnabled();
  await page.locator('[data-character="ember"]').click();
  await expect(page.locator('[data-character="ember"]')).toBeFocused();
  await reload(page);
  await expect(page.locator('[data-character="ember"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.camp-records summary').click();
  await expect(page.locator('.run-history li')).toHaveCount(1);
  expect((await snapshot(page)).profile.runs).toBe(1);
  await page.screenshot({path:'test-results/captures/companions-desktop.png',animations:'disabled'});
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  const fresh=await snapshot(page);expect(fresh.characterId).toBe('ember');expect(fresh.player.hp).toBe(95);expect(fresh.ranks.sword).toBe(0);expect(fresh.ranks.ember).toBe(1);
  await expect(page.locator('#hero-name')).toHaveText('불씨술사');
});

test('the record is kept the moment a run ends, before the closing scene', async ({page}) => {
  const now = await page.evaluate(() => {
    window.__ASH_QA__.scenario('record-unlock');
    return {profile: JSON.parse(localStorage.getItem('ash-profile-v1')), resultHidden: document.getElementById('overlay').hidden};
  });
  expect(now.resultHidden).toBe(true); expect(now.profile.runs).toBe(1); expect(now.profile.totalKills).toBe(200);
  await expect(page.locator('.result-takeaway')).toBeVisible();
  const later = await page.evaluate(() => JSON.parse(localStorage.getItem('ash-profile-v1')));
  expect([later.runs, later.totalKills]).toEqual([1, 200]);
});

test('storage write failure keeps earned companions available in the current session',async({page})=>{
  await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='ash-profile-v1')throw new DOMException('Unavailable','QuotaExceededError');return original.call(this,key,value);};});
  await scenario(page,'record-unlock');
  await expect(page.locator('.storage-note')).toContainText('이 창을 닫기 전까지');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await page.locator('[data-character="grove"]').click();
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  const fresh=await snapshot(page);expect(fresh.characterId).toBe('grove');expect(fresh.player.hp).toBe(125);expect(fresh.ranks.sword).toBe(0);expect(fresh.ranks.orbit).toBe(1);
});

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`new discovery results keep retry and preparation visible at ${viewport.width}px`, async ({page}) => {
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await expect(page.locator('#restart-game')).toBeInViewport(); await expect(page.locator('#camp-game')).toBeInViewport();
  if(viewport.width===1280) {
    const summary=await page.locator('.result-summary').boundingBox(), ledger=await page.locator('.result-ledger').boundingBox();
    expect(summary.x+summary.width).toBeLessThanOrEqual(ledger.x+1);
    expect(Math.abs(summary.y-ledger.y)).toBeLessThan(2);
  }
  await page.locator('.battle-record summary').scrollIntoViewIfNeeded();
  await expect(page.locator('#restart-game')).toBeInViewport(); await expect(page.locator('#camp-game')).toBeInViewport();
  expect(await page.locator('#panel').evaluate(el=>el.scrollTop)).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
  await page.locator('[data-result-entry="branch:sweep"]').click();
  if(viewport.width<=680) await expect(page.locator('.codex-detail h2')).toBeFocused();
  else await expect(page.locator('[data-codex-entry="branch:sweep"]')).toBeFocused();
  await page.keyboard.press('Escape'); await page.locator('#restart-game').click();
  expect((await snapshot(page)).phase).toBe('playing'); expect((await snapshot(page)).ranks.sweep).toBe(0);
 });
}

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`earned result highlights lead to unequipped preparation at ${viewport.width}px`, async ({page}) => {
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await expect(page.locator('.result-earned')).toContainText('새 발견 3');
  await expect(page.locator('.result-earned')).toContainText('동료 합류 2');
  await expect(page.locator('.result-earned')).toContainText('기념품 해금 1');
  await expect(page.locator('.result-earned')).toContainText('숙련 인장 1');
  await expect(page.locator('.earned-rewards')).toContainText('반월 검법');
  await expect(page.locator('.earned-rewards')).toContainText('불씨술사');
  await expect(page.locator('[data-result-preparation="keepsake"]')).toBeInViewport({ratio:1});
  await expect(page.locator('#restart-game')).toBeInViewport({ratio:1});
  await expect(page.locator('#camp-game')).toBeInViewport({ratio:1});
  await page.screenshot({path:`test-results/captures/earned-result-${viewport.width}.png`,animations:'disabled'});
  const before=await snapshot(page);
  await page.locator('[data-result-preparation="keepsake"]').click();
  await expect(page.locator('#prepare-tab-keepsake')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeFocused();
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeInViewport({ratio:1});
  const after=await snapshot(page);
  expect(after.profile.runs).toBe(before.profile.runs);
  expect(after.profile.keepsake).toBe('none'); expect(after.keepsake).toBe('none');
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
  await page.locator('[data-keepsake="bookmark"]').press('Enter');
  await reload(page);
  expect((await snapshot(page)).profile.keepsake).toBe('bookmark');
 });
}

test('result companion shortcut opens its actual codex group without selecting or granting twice',async({page})=>{
 await page.setViewportSize({width:740,height:360});
 await scenario(page,'record-unlock');
 await expect(page.locator('[data-result-entry="companion:ember"]')).toHaveAttribute('data-result-entry','companion:ember');
 await expect(page.locator('[data-result-entry="companion:ember"]')).toBeInViewport({ratio:1});
 const before=await snapshot(page);
 await page.locator('[data-result-entry="companion:ember"]').click();
 await expect(page.locator('[data-codex-filter="companions"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.codex-detail h2')).toHaveText('불씨술사');
 expect((await snapshot(page)).profile.runs).toBe(before.profile.runs);
 expect((await snapshot(page)).characterId).toBe('ash');
 await page.keyboard.press('Escape'); await page.locator('#restart-game').click();
 expect((await snapshot(page)).phase).toBe('playing');
});

test('no new rewards honestly show a next goal and keep detailed battle records optional',async({page})=>{
 await page.setViewportSize({width:320,height:568}); await scenario(page,'defeat');
 await expect(page.locator('.result-earned')).toContainText('새 발견은 없지만');
 await expect(page.locator('.result-earned li')).toHaveCount(0);
 await expect(page.locator('.result-next-step')).toContainText('불씨술사 합류');
 await expect(page.locator('.run-notes')).not.toHaveAttribute('open','');
 await expect(page.locator('[data-result-entry]')).toBeInViewport({ratio:1});
 await page.locator('[data-result-entry]').click();
 await expect(page.locator('.codex-detail h2')).toBeFocused();
 await expect(page.locator('.codex-detail h2')).toHaveText('불씨술사');
 await page.keyboard.press('Escape'); await expect(page.locator('[data-result-entry]')).toBeFocused();
});

test('starting another journey clears the previous combat announcement',async({page})=>{
 await scenario(page,'recovery-choice'); await page.locator('[data-upgrade="vitality"]').click();
 await expect(page.locator('#reward-notice')).toBeVisible();
 await expect(page.locator('#reward-notice')).toContainText('27 → 57');
 await scenario(page,'defeat'); await page.locator('#restart-game').click();
 await expect(page.locator('#notice')).toHaveText('');
 await expect(page.locator('#notice')).not.toHaveClass(/show/);
 await expect(page.locator('#reward-notice')).toBeHidden();
 await expect(page.locator('#reward-notice')).toHaveText('');
});

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`result codex returns to the same expanded result without another reward at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await page.locator('.battle-record summary').click();
  const before=await snapshot(page);
  await page.locator('[data-result-entry="branch:sweep"]').scrollIntoViewIfNeeded();
  const scroll=await page.locator('.result-body').evaluate(el=>el.scrollTop);
  for(let i=0;i<2;i++) {
   await page.locator('[data-result-entry="branch:sweep"]').click();
   await expect(page.locator('[data-close-codex]')).toContainText('결과로 돌아가기');
   if(i===0) await page.keyboard.press('Escape'); else await page.locator('[data-close-codex]').click();
   await expect(page.locator('[data-result-entry="branch:sweep"]')).toBeFocused();
   await expect(page.locator('.battle-record')).toHaveAttribute('open','');
   expect(Math.abs(await page.locator('.result-body').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
   const after=await snapshot(page);
   expect(after.profile).toEqual(before.profile); expect(after.ranks).toEqual(before.ranks);
   expect(after.time).toBe(before.time); expect(after.phase).toBe('ended');
   await expect(page.locator('#restart-game')).toBeInViewport({ratio:1});
  }
  await page.locator('#camp-game').click(); await page.locator('[data-open-codex]').click();
  await expect(page.locator('[data-close-codex]')).toContainText('출발 준비');
 });
 test(`camp remembers opened records and reading position at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await page.locator('#camp-game').click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.mastery-board summary').click(); await page.locator('.camp-records summary').click();
  await page.locator('.run-history').scrollIntoViewIfNeeded();
  const before=await snapshot(page), scroll=await page.locator('.camp-journal').evaluate(el=>el.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  for(const selector of ['.journey-board','.camp-records']) await expect(page.locator(selector)).toHaveAttribute('open','');
  await expect(page.locator('.mastery-board')).not.toHaveAttribute('open','');
  expect(Math.abs(await page.locator('.camp-journal').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
  await page.locator('[data-open-codex]').click(); await page.keyboard.press('Escape');
  expect(Math.abs(await page.locator('.camp-journal').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
  expect((await snapshot(page)).profile).toEqual(before.profile);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
 });
}

for (const preview of ['record-experiment','record-secondary']) test(`visual result preview ${preview} leaves the saved profile untouched`,async({page})=>{
  const saved={version:1,bestTime:91,totalKills:245,selected:'ember'};
  await page.evaluate(data=>localStorage.setItem('ash-profile-v1',JSON.stringify(data)),saved);
  await page.goto(`/?preview=${preview}`);await artReady(page);
  await expect(page.locator('.result-earned')).toContainText(preview === 'record-secondary' ? '새 발견 1' : '새 발견 3');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('ash-profile-v1')))).toEqual(saved);
  await page.locator('#camp-game').click();
  await page.goto('/?qa');await artReady(page);await page.locator('#start-game').waitFor();
  expect((await snapshot(page)).profile.selected).toBe('ember');
  expect((await snapshot(page)).profile.runs).toBe(0);
});

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`secondary discovery names its heir and prepares only that companion at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-secondary');
  await expect(page.locator('.result-earned')).toContainText('새 발견 1');
  const before=await snapshot(page), reward=page.locator('[data-result-entry="branch:horizon"]');
  expect(before.characterId).toBe('ember');
  await expect(page.locator('.result-next-step h3')).toHaveText('별자리 궤도');
  await expect(page.locator('.reward-use')).toHaveText('룬 수호자의 출발 전투법이 돼요.');
  await expect(page.locator('.earned-rewards')).toHaveCount(0);
  await expect(reward).toHaveCount(1);
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/result-secondary-${viewport.width}.png`});
  await reward.click();
  await expect(page.locator('.codex-detail h2')).toHaveText('별자리 궤도');
  expect((await snapshot(page)).profile).toEqual(before.profile);
  await page.locator('[data-close-codex]').click(); await expect(reward).toBeFocused();
  expect((await snapshot(page)).phase).toBe('ended');
  await reward.click(); await page.locator('[data-prepare-inheritance="horizon"]').click();
  await expect(page.locator('[data-inheritance="horizon"]')).toHaveAttribute('aria-pressed','true');
  const prepared=await snapshot(page);
  expect(prepared.characterId).toBe('grove');expect(prepared.inheritance).toBe('horizon');
  expect(prepared.profile).toEqual({...before.profile,selected:'grove',inheritances:{...before.profile.inheritances,grove:'horizon'}});
  await page.locator('#start-game').click(); await page.keyboard.press('Escape');
  const started=await snapshot(page);
  expect(started.ranks.orbit).toBe(1);expect(started.ranks.horizon).toBe(1);
  expect(started.ranks.ember).toBe(0);expect(started.ranks.lunar).toBe(0);
  expect(started.rerolls).toBe(1);expect(started.keepsake).toBe(before.keepsake);
 });
 test(`each remaining reward opens its exact record and restores its place at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await expect(page.locator('.result-earned')).toContainText('새 발견 3');
  const before=await snapshot(page);
  const rewards=[['branch:sweep','반월 검법'],['evolution:dawn','여명의 검'],['relic:fang','왕을 노리는 송곳니'],['companion:grove','룬 수호자']];
  await page.screenshot({path:`test-results/captures/result-ledger-${viewport.width}.png`});
  for(const [id,name] of rewards) {
   const item=page.locator(`.earned-rewards [data-result-entry="${id}"]`);
   await expect(item).toHaveCount(1);await item.scrollIntoViewIfNeeded();
   expect((await item.boundingBox()).height).toBeGreaterThanOrEqual(44);
   const scroll=await page.locator('.result-body').evaluate(el=>el.scrollTop);
   await item.click();await expect(page.locator('.codex-detail h2')).toHaveText(name);
   expect((await snapshot(page)).profile).toEqual(before.profile);
   await page.locator('[data-close-codex]').click();await expect(item).toBeFocused();
   expect(Math.abs(await page.locator('.result-body').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
   expect((await snapshot(page)).profile).toEqual(before.profile);
   await expect(page.locator('#restart-game')).toBeInViewport({ratio:1});
  }
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.locator('.earned-rewards [data-result-preparation="journal"]').click();
  await expect(page.locator('.camp-journal')).toBeVisible();
  expect((await snapshot(page)).profile).toEqual(before.profile);
 });
}

test('a goal selected from results goes to preparation without reviving the finished run',async({page})=>{
  await scenario(page,'record-experiment'); await page.locator('[data-result-entry="branch:sweep"]').click();
  await page.locator('[data-codex-entry="branch:duelist"]').click();
  await page.locator('[data-codex-goal]').click(); await page.locator('[data-goal-prepare]').click();
  const state=await snapshot(page);expect(state.phase).toBe('ready');expect(state.goal).toBe('branch:duelist');
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('[data-close-codex]')).toHaveText('← 출발 준비');
  await page.locator('[data-close-codex]').click();
  expect((await snapshot(page)).phase).toBe('ready');
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`next build keeps earned rewards first on phones and prepares a fresh run at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  const plan=page.locator(`${viewport.width===1280 ? '.result-summary' : '.result-ledger'} .next-experiment`);
  await expect(plan).toHaveCount(1); await expect(page.locator('.next-experiment')).toHaveCount(1);
  const result=await snapshot(page);
  if(viewport.width===1280) await expect(plan.locator('[data-experiment]')).toBeInViewport();
  await page.screenshot({path:`test-results/captures/field-result-${viewport.width}.png`,animations:'disabled'});
  await plan.locator('[data-experiment]').click();
  const ready=await snapshot(page);expect(ready.phase).toBe('ready');expect(ready.experiment).toBe('duelist');expect(ready.ranks.duelist).toBe(0);
  expect(ready.profile.runs).toBe(result.profile.runs); expect(ready.profile.history).toEqual(result.profile.history);
  await expect(page.locator('#start-game')).toBeInViewport();
 });
}

test('resizing a result keeps one next-build control, keyboard focus and the same earned run',async({page})=>{
 await scenario(page,'record-experiment');
 const control=page.locator('.result-summary [data-experiment]');await control.focus();
 const before=await snapshot(page);
 await page.setViewportSize({width:320,height:568});
 await expect(page.locator('.next-experiment')).toHaveCount(1);
 await expect(page.locator('.result-ledger [data-experiment]')).toBeFocused();
 await page.setViewportSize({width:1280,height:720});
 await expect(control).toBeFocused();await expect(control).toBeInViewport();
 expect((await snapshot(page)).profile).toEqual(before.profile);
});
