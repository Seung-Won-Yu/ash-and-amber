// The lobby: preparation, companions, keepsakes, settings and how it fits each screen.
import { test, expect, snapshot, reload, scenario, overflow } from './stage.mjs';

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
  test(`departure comparisons match selected equipment and remain visible at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'grove',bestTime:300,totalKills:500,wins:1,altarRuns:1,buildDiscoveries:['sweep','wildfire'],discoveries:['dawn'],keepsake:'crown'})));
    await reload(page);
    const before=await snapshot(page), stat=key=>page.locator(`[data-departure-stat="${key}"]`);
    for(const [id,hp,speed] of [['ash',115,160],['ember',110,176],['grove',140,148]]) {
      await page.locator(`[data-character="${id}"]`).click();
      await expect(stat('hp')).toHaveText(String(hp));await expect(stat('speed')).toHaveText(String(speed));
      await expect(page.locator('.departure-stats')).toBeInViewport({ratio:1});
    }
    await page.locator('[data-preparation-tab="keepsake"]').click();
    const seed=page.locator('[data-keepsake="seed"]');
    await expect(seed).toContainText('140 → 115');await expect(seed).toContainText('148 → 156');await expect(seed).toContainText('64 → 92');
    await seed.click();await expect(seed).toBeFocused();
    await expect(seed.locator('.keepsake-comparison')).toHaveCount(0);
    await expect(stat('hp')).toHaveText('115');await expect(stat('magnet')).toHaveText('92');
    await expect(page.locator('[data-keepsake="crown"]')).toContainText('115 → 140');
    await page.screenshot({path:`test-results/captures/preparation-comparison-${viewport.width}.png`,animations:'disabled'});
    await page.locator('[data-keepsake="bookmark"]').click();
    await page.locator('[data-preparation-tab="vow"]').click();
    await expect(page.locator('.vow-growth')).toContainText('첫 60초 획득 경험치 +20%');
    await page.locator('[data-vow="mist"]').click();
    await expect(page.locator('.vow-growth')).toContainText('첫 60초 획득 경험치 +35% · 이후 +15%');
    await page.locator('[data-preparation-tab="keepsake"]').click();
    await expect(page.locator('[data-keepsake="bookmark"]')).toContainText('첫 60초 획득 경험치 +35% · 이후 +15%');
    await reload(page);
    expect((await snapshot(page)).profile.runs).toBe(before.profile.runs);
    expect((await snapshot(page)).profile.history).toEqual(before.profile.history);
    await expect(stat('hp')).toHaveText('125');
    await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
    await expect(page.locator('.companion-roster')).toBeInViewport({ratio:1});
    expect(await page.locator('.preparation-editor').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
    expect(await overflow(page)).toEqual({x:0,y:0});
    await page.locator('#start-game').click();
    const started=await snapshot(page);expect(started.phase).toBe('playing');expect(started.vow).toBe('mist');expect(started.keepsake).toBe('bookmark');
    expect(started.player.maxHp).toBe(125);expect(started.ranks.orbit).toBe(1);expect(started.level).toBe(1);
  });
}

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:640,height:360}]) {
  test(`app settings stay modal, persistent and separate from progression at ${viewport.width}`, async ({page}) => {
    await page.setViewportSize(viewport);
    const before = await snapshot(page);
    await page.locator('[data-app-settings]').click();
    const dialog = page.getByRole('dialog', {name:'게임 설정'});
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button',{name:'설정 닫기'})).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(()=>!!document.activeElement.closest('dialog'))).toBe(true);
    await dialog.locator('[data-preference="damageNumbers"]').uncheck();
    await dialog.locator('[data-preference="motion"]').selectOption('reduced');
    await expect(dialog.locator('[data-preference-status]')).toContainText('기억했어요');
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('[data-app-settings]')).toBeFocused();
    expect((await snapshot(page)).profile).toEqual(before.profile);
    expect((await snapshot(page)).phase).toBe('ready');
    await page.locator('[data-open-codex]').click();
    await page.locator('[data-app-settings]').click();
    await expect(dialog.locator('[data-preference="damageNumbers"]')).not.toBeChecked();
    await dialog.getByRole('button',{name:'설정 닫기'}).click();
    await expect(page.locator('.is-codex')).toBeVisible();
    await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
    await page.locator('#start-game').click();
    await page.keyboard.press('Escape');
    await page.locator('[data-pause-tab="settings"]').click();
    await expect(page.locator('[data-preference="damageNumbers"]')).not.toBeChecked();
    await expect(page.locator('[data-preference="motion"]')).toHaveValue('reduced');
    expect(await overflow(page)).toEqual({x:0,y:0});
  });
}

test('app navigation preserves mission focus and distinct editor disclosure state', async ({page}) => {
  await page.locator('.companion-guide summary').click();
  await page.locator('[data-preparation-tab="keepsake"]').click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.journey-board summary').click();
  await page.locator('[data-open-codex]').click();
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('#prepare-keepsake')).toBeVisible();
  await page.locator('[data-preparation-tab="inheritance"]').click();
  await expect(page.locator('.companion-guide')).toHaveAttribute('open','');
  await page.locator('.camp-mission').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.camp-mission')).toBeFocused();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.mastery-board')).toHaveAttribute('open','');
  await expect(page.locator('.journey-board')).not.toHaveAttribute('open','');
});

test('app fullscreen reflects browser state and handles a rejected request', async ({page}) => {
  const button=page.locator('[data-app-fullscreen]');
  test.skip(!await button.isVisible(), 'Fullscreen is unavailable in this browser.');
  await button.click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
  await expect(button).toHaveAttribute('aria-label','전체 화면 종료');
  await button.click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
  await expect(button).toHaveAttribute('aria-pressed','false');
  await page.locator('[data-open-codex]').click();
  await button.click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
  await expect(page.locator('.is-codex')).toBeVisible();
  await page.evaluate(()=>{ document.documentElement.requestFullscreen=()=>Promise.reject(new Error('Unavailable')); });
  await button.click();
  await expect(page.locator('[data-app-status]')).toContainText('열 수 없어요');
  await expect(button).toHaveAttribute('aria-pressed','false');
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
  test(`discovered inheritance is selectable, saved per companion and ready at departure ${viewport.width}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await expect(page.locator('[data-inheritance="sweep"]')).toBeDisabled();
    await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1,bestTime:90,totalKills:230,buildDiscoveries:['sweep','wildfire']})));
    await reload(page);
    await page.locator('[data-inheritance="sweep"]').click();
    await expect(page.locator('[data-inheritance="sweep"]')).toHaveAttribute('aria-pressed','true');
    expect((await snapshot(page)).ranks.sweep).toBe(1);
    await reload(page);expect((await snapshot(page)).inheritance).toBe('sweep');
    await page.locator('[data-character="ember"]').click();expect((await snapshot(page)).inheritance).toBeNull();
    await page.locator('[data-open-codex]').click();
    await page.locator('[data-codex-entry="branch:wildfire"]').click();
    await page.locator('[data-prepare-inheritance="wildfire"]').click();
    expect((await snapshot(page)).inheritance).toBe('wildfire');
    await expect(page.locator('[data-preparation-tab="inheritance"]')).toContainText('번지는 불꽃');
    await page.locator('[data-character="ash"]').click();expect((await snapshot(page)).inheritance).toBe('sweep');
    const layout=await page.evaluate(()=>({outer:document.documentElement.scrollHeight-innerHeight,start:document.getElementById('start-game').getBoundingClientRect().bottom,height:innerHeight}));
    expect(layout.outer).toBeLessThanOrEqual(1);expect(layout.start).toBeLessThanOrEqual(layout.height);
    await page.screenshot({path:`test-results/captures/rhythm-camp-${viewport.width}.png`});
    await page.getByRole('button',{name:'숲에 들어가기'}).click();
    await expect(page.locator('#signature-control-name')).toHaveText('결의 검격');
    await expect(page.locator('#signature-control-state')).toHaveText(/^\d+%$/);
    await page.screenshot({path:`test-results/captures/rhythm-hud-${viewport.width}.png`});
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const frozen=await snapshot(page);await page.waitForTimeout(250);expect((await snapshot(page)).signature).toEqual(frozen.signature);
    await page.screenshot({path:`test-results/captures/rhythm-${viewport.width}.png`});
  });
}

test('three real run discoveries unlock an equippable growth keepsake and its selection survives reload',async({page})=>{
  // The ended-run fixture has a branch, an evolution and a relic; recordRun owns the unlock.
  await scenario(page,'record-experiment');
  await expect(page.locator('.result-takeaway')).toContainText('첫빛의 책갈피');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeEnabled();
  await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="bookmark"]').click();
  await expect(page.locator('[data-keepsake="bookmark"][aria-pressed="true"]')).toContainText('첫 60초 획득 경험치 +20%');
  await reload(page);await expect(page.locator('[data-keepsake="bookmark"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-filter="keepsakes"]').click();
  await expect(page.locator('[data-codex-entry="keepsake:bookmark"]')).toHaveClass(/is-found/);
  await page.locator('[data-close-codex]').click();
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  const state=await snapshot(page);expect(state.keepsake).toBe('bookmark');expect(state.player.maxHp).toBe(100);
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect(page.locator('.build-summary')).toContainText('첫빛의 책갈피');
  await expect(page.locator('.build-summary')).toContainText('효과');
});

test('an experiment allows another branch and can be cleared before departure', async ({page}) => {
  await scenario(page, 'record-experiment');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await scenario(page, 'experiment-offer');
  await page.locator('[data-upgrade="sweep"]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.experiment-progress.is-changed')).toContainText('반월 검법으로 방향을 바꿨어요');
  expect((await snapshot(page)).ranks.duelist).toBe(0);
  await scenario(page, 'defeat');
  await page.getByRole('button', {name:'출발 준비',exact:true}).click();
  await page.getByRole('button', {name:'목표 지우기'}).click();
  await expect(page.locator('.experiment-plan')).toHaveCount(0);
  await reload(page); expect((await snapshot(page)).profile.experiment).toBeNull();
});

test('selecting another companion clears an incompatible experiment and saves that choice', async ({page}) => {
  await scenario(page, 'record-experiment');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await page.locator('[data-character="ember"]').click();
  await expect(page.locator('.experiment-plan')).toHaveCount(0);
  await reload(page); const state = await snapshot(page);
  expect(state.characterId).toBe('ember'); expect(state.experiment).toBeNull(); expect(state.profile.experiment).toBeNull();
});

test('keepsake selection preserves the experiment without granting its specialization', async ({page}) => {
  await scenario(page, 'record-journey');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.journey-board')).toHaveAttribute('open','');
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="seed"]').click();
  await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
  await reload(page); await page.getByRole('button', {name:'숲에 들어가기'}).click();
  const state = await snapshot(page);
  expect(state.keepsake).toBe('seed'); expect(state.player.maxHp).toBe(90); expect(state.experiment).toBe('duelist'); expect(state.ranks.duelist).toBe(0);
});

test('a failed save keeps the experiment usable in memory and reports its limit', async ({page}) => {
  await page.addInitScript(() => {Storage.prototype.setItem = () => {throw new Error('quota');};});
  await reload(page); await scenario(page, 'record-experiment');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await expect(page.locator('.storage-note')).toHaveCount(1);
  await expect(page.locator('.storage-note')).toContainText('기록을 저장하지 못했어요');
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.storage-note')).toBeVisible();
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
  await page.getByRole('button', {name:'숲에 들어가기'}).click();
  expect((await snapshot(page)).experiment).toBe('duelist');
});

for(const viewport of [{width:320,height:640},{width:390,height:844},{width:740,height:360}]){
  test(`camp and unlocked results stay accessible at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    for(const selector of ['.companion-grid','.companion-detail','#start-game']){const box=await page.locator(selector).boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(viewport.width);}
    await page.screenshot({path:`test-results/captures/camp-${viewport.width}.png`,animations:'disabled'});
    await scenario(page,'record-unlock');
    await expect(page.locator('.result-takeaway')).toBeVisible();
    await page.getByRole('button',{name:'출발 준비',exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:`test-results/captures/result-unlock-${viewport.width}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'출발 준비',exact:true}).click();
    await page.locator('[data-character="grove"]').click();
    await page.getByRole('button',{name:'숲에 들어가기'}).click();
    expect((await snapshot(page)).characterId).toBe('grove');
  });
}

test('a short desktop keeps departure visible while the journal scrolls inside its own workspace',async({page})=>{
  await page.setViewportSize({width:1280,height:600});
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.camp-records summary').scrollIntoViewIfNeeded();
  await expect(page.locator('.camp-records summary')).toBeVisible();
  expect(await page.locator('.camp-journal').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  expect(await page.locator('#panel').evaluate(el=>el.scrollTop)).toBe(0);
  expect(await page.locator('#overlay').evaluate(el=>el.scrollTop)).toBe(0);
  await expect(page.locator('#start-game')).toBeInViewport();
  const panel=await page.locator('#panel').boundingBox();expect(panel.y+panel.height).toBeLessThanOrEqual(600);
  await expect(page.getByRole('heading',{name:'숙련과 기록',exact:true})).toBeInViewport();
});

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`journey reward selection persists and starts a fresh run at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.journey-board')).toHaveAttribute('open','');
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('[data-keepsake="seed"]')).toBeDisabled();
  await scenario(page,'record-journey');
  await expect(page.locator('.result-takeaway')).toContainText('제단의 씨앗');
  await expect(page.locator('.result-takeaway')).toContainText('갈림길의 리본');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.journey-board')).toHaveAttribute('open','');
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('[data-challenge="altar"]')).toContainText('완료');
  await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="seed"]').click();
  await expect(page.locator('[data-keepsake="seed"]')).toBeFocused();
  await expect(page.locator('[data-keepsake="seed"]')).toBeInViewport();
  await expect(page.locator('[data-keepsake="seed"]')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`test-results/captures/journey-${viewport.width}.png`,animations:'disabled'});
  await reload(page);
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toContainText('제단의 씨앗');
  await expect(page.locator('.journey-preview')).toContainText('보상: 재의 왕관 조각');
  expect((await snapshot(page)).profile.runs).toBe(1);
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  expect((await snapshot(page)).keepsake).toBe('seed');expect((await snapshot(page)).player.maxHp).toBe(90);
  await page.getByRole('button',{name:'일시정지',exact:true}).click();await expect(page.locator('.build-summary')).toContainText('수집 거리 +28');
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await scenario(page,'defeat');await page.getByRole('button',{name:'다시 숲으로'}).click();
  expect((await snapshot(page)).player.maxHp).toBe(90);expect((await snapshot(page)).relics).toEqual([]);
 });
}

test('legacy earned rewards and storage failure keep optional loadout usable',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,wins:1,buildDiscoveries:['duelist','wildfire']})));
 await reload(page);await page.locator('.camp-tabs [data-camp-section="journal"]').click();await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
 await expect(page.locator('[data-keepsake="crown"]')).toBeEnabled();
 await expect(page.locator('[data-keepsake="seed"]')).toBeDisabled();
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Quota','QuotaExceededError');};});
 await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="crown"]').click();
 await expect(page.locator('.storage-note')).toBeVisible();
 await page.getByRole('button',{name:'숲에 들어가기'}).click();expect((await snapshot(page)).player.maxHp).toBe(115);
});

for (const viewport of [{width:1280,height:720},{width:1280,height:600},{width:390,height:844},{width:320,height:568},{width:640,height:360},{width:740,height:360}]) {
  test(`departure stays visible across workspaces and scrolling at ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.locator('#panel').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const before = await page.locator('#start-game').boundingBox();
    await expect(page.locator('#start-game')).toBeInViewport();
    await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="bookmark"]').scrollIntoViewIfNeeded();
    const after = await page.locator('#start-game').boundingBox();
    expect(after).toEqual(before);
    await page.locator('.camp-tabs [data-camp-section="journal"]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.camp-journal')).toBeVisible(); await expect(page.locator('.camp-controls')).toBeHidden();
    await page.locator('.camp-records summary').scrollIntoViewIfNeeded();
    await expect(page.locator('#start-game')).toBeInViewport();
    await page.locator('[data-open-codex]').click(); await page.keyboard.press('Escape');
    await expect(page.locator('.camp-journal')).toBeVisible(); await expect(page.locator('[data-open-codex]')).toBeFocused();
    await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
    await page.locator('[data-character="ash"]').click();
    await expect(page.locator('[data-character="ash"]')).toBeFocused();
    expect(await page.evaluate(() => ({y:document.documentElement.scrollHeight-innerHeight,x:document.documentElement.scrollWidth-innerWidth,panel:document.querySelector('#panel').scrollTop}))).toEqual({y:0,x:0,panel:0});
    await expect(page.locator('#start-game')).toBeInViewport();
    const roster = page.locator('.companion-roster');
    await expect(roster).toBeInViewport({ratio:1});
    for (const id of ['ash','ember','grove']) await expect(roster.locator(`[data-character="${id}"]`)).toBeInViewport({ratio:1});
    await page.locator('[data-preparation-tab="inheritance"]').click();
    const readable = await page.locator('.companion-signature').evaluate(el => {
      const channels=value=>value.match(/[\d.]+/g).map(Number);
      const foreground=channels(getComputedStyle(el).color),surface=channels(getComputedStyle(el.closest('.camp-controls')).backgroundColor),alpha=surface[3]??1;
      // A white backing is the least favorable backdrop for this light text
      // on a translucent dark panel; no exact palette value is required.
      const background=surface.slice(0,3).map(c=>c*alpha+255*(1-alpha));
      const luminance=rgb=>rgb.slice(0,3).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
      const light=luminance(foreground),dark=luminance(background);
      return {size:parseFloat(getComputedStyle(el).fontSize),contrast:(Math.max(light,dark)+.05)/(Math.min(light,dark)+.05)};
    });
    expect(readable.size).toBeGreaterThanOrEqual(12);
    expect(readable.contrast).toBeGreaterThanOrEqual(4.5);
    if(viewport.width>680) {
      const hero=await page.locator('.camp-scene .hero-art').boundingBox(),caption=await page.locator('.camp-stage-caption').boundingBox();
      expect(Math.min(hero.x+hero.width,caption.x+caption.width)-Math.max(hero.x,caption.x)<=0||Math.min(hero.y+hero.height,caption.y+caption.height)-Math.max(hero.y,caption.y)<=0).toBe(true);
    } else if(viewport.height>viewport.width) {
      const caption=await page.locator('.camp-stage-caption').boundingBox(), rosterBox=await roster.boundingBox();
      expect(caption.y+caption.height).toBeLessThanOrEqual(rosterBox.y+1);
    }
    await page.screenshot({path:`test-results/captures/polish-preparation-${viewport.width}x${viewport.height}.png`,animations:'disabled'});
    await page.locator('#start-game').click(); expect((await snapshot(page)).phase).toBe('playing');
  });
}

test('all illustrated companions load, follow selection and keep motion optional', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:230})));
  await reload(page);
  for (const id of ['ash','ember','grove']) {
    await page.locator(`[data-character="${id}"]`).click();
    const portrait = page.locator('.camp-portrait');
    await expect(portrait).toHaveAttribute('src',`/art/portrait-${id}-v1.webp`);
    await expect.poll(() => portrait.evaluate(img => img.complete && img.naturalWidth === 1024 && img.naturalHeight === 1536)).toBe(true);
    expect((await snapshot(page)).characterId).toBe(id);
    await page.screenshot({path:`test-results/captures/illustrated-${id}.png`,animations:'disabled'});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-character="ash"]').click();
  expect(await page.locator('.camp-portrait').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await page.locator('.companion-guide summary').click();
  await expect(page.locator('.companion-guide')).toContainText('검 적중 6회로 충전');
  await expect(page.locator('.companion-guide')).toContainText('E 또는 고유기 버튼');
  await page.locator('#start-game').click();expect((await snapshot(page)).characterId).toBe('ash');
});

test('a saved alternate inheritance yields to a branch goal when switching companions', async ({page}) => {
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'ash',bestTime:90,buildDiscoveries:['detonation'],inheritances:{ember:'detonation'}})));
  await reload(page);await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="branch:wildfire"]').click();await page.locator('[data-codex-goal]').click();
  await page.locator('[data-close-codex]').click();await page.locator('[data-character="ember"]').click();
  const state=await snapshot(page);expect(state.goal).toBe('branch:wildfire');expect(state.inheritance).toBeNull();expect(state.ranks.detonation).toBe(0);
  expect(state.profile.inheritances.ember).toBeNull();
  await reload(page);expect((await snapshot(page)).inheritance).toBeNull();
  await expect(page.locator('[data-inheritance="none"]')).toHaveAttribute('aria-pressed','true');
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
  test(`preparation tabs and next mission stay reachable at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    const before=(await snapshot(page)).profile;
    for(const section of ['keepsake','vow','inheritance']) {
      await page.locator(`[data-preparation-tab="${section}"]`).click();
      await expect(page.locator(`[data-preparation-tab="${section}"]`)).toBeFocused();
      await expect(page.locator(`[data-preparation-tab="${section}"]`)).toHaveAttribute('aria-selected','true');
      await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
      await expect(page.locator(`[data-preparation-section="${section}"]`)).toBeVisible();
      await expect(page.locator(`[data-preparation-section="${section}"] button`).first()).toBeInViewport({ratio:.5});
      await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
      await expect(page.locator('.camp-mission')).toBeInViewport({ratio:1});
    }
    await page.locator('.camp-mission').click();
    await expect(page.locator('.codex-detail h2')).toHaveText('불씨술사');
    if(viewport.width<=680) await expect(page.locator('.codex-detail h2')).toBeFocused();
    expect((await snapshot(page)).profile).toEqual(before);
    await page.keyboard.press('Escape');
    expect(await overflow(page)).toEqual({x:0,y:0});
    await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
  });
  test(`journey equipment inspection freezes the run and keeps resume visible at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.locator('#start-game').click();
    await page.locator('[data-inspect-weapon="sword"]').click();
    await expect(page.locator('[data-build-weapon="sword"]')).toBeFocused();
    const before=await snapshot(page);
    await page.locator('[data-pause-tab="settings"]').click();
    await page.locator('[data-preference="damageNumbers"]').uncheck();
    await page.locator('[data-preference="motion"]').selectOption('reduced');
    await page.locator('[data-preference="motion"]').press('p');
    await page.locator('[data-preference="motion"]').press('Escape');
    expect((await snapshot(page)).phase).toBe('paused');
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await expect(page.locator('#resume-game')).toBeInViewport({ratio:1});
    const after=await snapshot(page);
    expect(after.time).toBe(before.time); expect(after.ranks).toEqual(before.ranks); expect(after.profile).toEqual(before.profile);
    expect(after.phase).toBe('paused');
    await page.screenshot({path:`test-results/captures/journey-settings-${viewport.width}.png`});
    await page.locator('#resume-game').click();
    await expect.poll(async()=>(await snapshot(page)).time).toBeGreaterThan(before.time);
    await reload(page);
    expect((await snapshot(page)).preferences).toEqual({motion:'reduced',damageNumbers:false,haptics:true,music:6,effects:10});
    expect((await snapshot(page)).profile).toEqual(before.profile);
  });
}

test('preparation tabs preserve choice, support arrow keys and return from the codex', async ({page}) => {
  const saved=(await snapshot(page)).profile;
  await page.locator('[data-preparation-tab="inheritance"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toBeFocused();
  await expect(page.locator('#prepare-keepsake')).toBeVisible();
  await page.locator('[data-keepsake="none"]').click();
  await expect(page.locator('[data-keepsake="none"]')).toBeFocused();
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toHaveAttribute('aria-selected','true');
  await page.locator('[data-open-codex]').click(); await page.keyboard.press('Escape');
  await expect(page.locator('#prepare-keepsake')).toBeVisible();
  await expect(page.locator('[data-open-codex]')).toBeFocused();
  await page.locator('[data-preparation-tab="keepsake"]').focus(); await page.keyboard.press('End');
  await expect(page.locator('[data-preparation-tab="vow"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-preparation-tab="inheritance"]')).toBeFocused();
  expect((await snapshot(page)).profile).toEqual(saved);
});

test('keyboard can scroll locked preparation choices without moving the page',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.locator('[data-preparation-tab="keepsake"]').click();
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toBeFocused();
  await page.locator('.preparation-editor').focus();
  await page.keyboard.press('End');
  await expect.poll(()=>page.locator('.preparation-editor').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeInViewport();
  await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>document.documentElement.scrollTop)).toBe(0);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:640,height:360},{width:320,height:568}]) {
 test(`outpost lobby keeps navigation clear of settings and departure reachable at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
  const geometry=await page.evaluate(()=>{
   const box=selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
   return {nav:box('.app-navigation'),tools:box('.app-tools'),start:box('#start-game'),outer:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]};
  });
  const {nav,tools,start}=geometry;
  expect(Math.min(nav.right,tools.right)-Math.max(nav.left,tools.left)<=0||Math.min(nav.bottom,tools.bottom)-Math.max(nav.top,tools.top)<=0).toBe(true);
  expect(start.height).toBeGreaterThanOrEqual(44);expect(geometry.outer).toEqual([0,0]);
  await expect(page.locator('[data-character="ash"]')).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:`test-results/captures/outpost-lobby-${viewport.width}.png`,animations:'disabled'});
  const before=await snapshot(page);
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('.codex-workspace')).toBeVisible();
  await page.screenshot({path:`test-results/captures/outpost-codex-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-close-codex]').click();
  expect((await snapshot(page)).profile).toEqual(before.profile);
  await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
 });
}

for (const viewport of [{width:1280,height:720},{width:390,height:844}]) {
 test(`camp preparation stays in place through equipment and journal selection at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:300,totalKills:500,wins:1,altarRuns:1,buildDiscoveries:['sweep','wildfire'],discoveries:['dawn'],goal:'evolution:lunar'})));
  await reload(page);
  await expect.poll(()=>page.locator('.camp-portrait').evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
  const scene=await page.locator('.camp-scene').elementHandle(), art=await page.locator('.camp-portrait').elementHandle();
  await page.locator('[data-preparation-tab="keepsake"]').click();
  await page.locator('[data-keepsake="bookmark"]').scrollIntoViewIfNeeded();
  const scroll=await page.locator('.preparation-editor').evaluate(el=>el.scrollTop);
  await page.locator('[data-keepsake="bookmark"]').click();
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeFocused();
  expect(await scene.evaluate(el=>el===document.querySelector('.camp-scene'))).toBe(true);
  expect(await art.evaluate(el=>el===document.querySelector('.camp-portrait'))).toBe(true);
  const position=await page.locator('.preparation-editor').evaluate(el=>({top:el.scrollTop,max:el.scrollHeight-el.clientHeight}));
  expect(Math.abs(position.top-Math.min(scroll,position.max))).toBeLessThanOrEqual(1);
  const tab=await page.locator('[data-preparation-tab="keepsake"]').elementHandle();
  await page.locator('[data-preparation-tab="vow"]').click();
  await page.locator('[data-preparation-tab="keepsake"]').click();
  expect(await tab.evaluate(el=>el===document.activeElement)).toBe(true);
  expect(await page.locator('.preparation-editor').evaluate(el=>el.scrollTop)).toBe(position.top);
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  expect(await scene.evaluate(el=>el===document.querySelector('.camp-scene'))).toBe(true);
  expect(await art.evaluate(el=>el===document.querySelector('.camp-portrait'))).toBe(true);
  if(viewport.width===1280) {
   const hint=await page.locator('.camp-mission small').evaluate(el=>({width:el.scrollWidth,client:el.clientWidth}));
   expect(hint.width).toBeLessThanOrEqual(hint.client+1);
  }
  await page.screenshot({path:`test-results/captures/camp-selection-${viewport.width}.png`,animations:'disabled'});
 });
}
