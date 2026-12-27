// The fight itself: weapons, enemies, the sovereign and what the HUD says about them.
import { test, expect, snapshot, artReady, reload, scenario, overflow } from './stage.mjs';
import { BOSS } from '../../src/rules/boss.js';

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`ordinary opening choices lead into a breakable swarm and earned harvest at ${viewport.width}`,async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize(viewport);
  await page.evaluate(()=>window.__ASH_QA__.prepareRun('ash','blade',42));
  await page.getByRole('button',{name:'숲에 들어가기',exact:true}).click();
  await expect.poll(async()=>!!(await snapshot(page)).swarms.active,{timeout:45_000}).toBe(true);
  const arrival=await snapshot(page);
  expect(arrival.time).toBeLessThan(25);expect(arrival.ranks.sweep).toBe(1);expect(arrival.ranks.sword).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#phase-label')).toContainText('무리 돌파');
  // The pilot can open/resolve a growth choice between frames. The visible
  // pause control waits for the field to be interactive before clicking.
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  const paused=await snapshot(page);expect(paused.phase).toBe('paused');
  await page.waitForTimeout(150);const still=await snapshot(page);
  expect(still.time).toBe(paused.time);expect(still.swarms).toEqual(paused.swarms);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect.poll(async()=>(await snapshot(page)).swarms.cleared,{timeout:40_000}).toBe(1);
  await expect(page.locator('#phase-label')).toContainText('경험치 수확');
  const cleared=await snapshot(page);expect(cleared.kills).toBeGreaterThanOrEqual(14);expect(cleared.swarms.active).toBeNull();
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/flow-harvest-${viewport.width}.png`});
 });
}

test('start, keyboard movement, pause, mute and resume', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.screenshot({ path: 'test-results/captures/start-desktop.png', animations: 'disabled' });
  await page.getByRole('button', { name: '숲에 들어가기' }).click();
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(40);
  await page.keyboard.up('d');
  await page.getByRole('button', { name: '일시정지', exact: true }).click();
  const paused = await snapshot(page);
  await page.waitForTimeout(200);
  expect((await snapshot(page)).time).toBe(paused.time);
  await page.getByRole('button', { name: '전투 계속하기' }).click();
  await page.waitForTimeout(200);
  expect((await snapshot(page)).player.x).toBe(paused.player.x);
  await page.getByRole('button', { name: '소리 끄기' }).click();
  await expect(page.getByRole('button', { name: '소리 켜기' })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect((await snapshot(page)).phase).toBe('paused');
  expect(errors).toEqual([]);
});

test('auto attack drops XP that can be collected through movement', async ({ page }) => {
  await scenario(page, 'combat');
  await expect.poll(async () => (await snapshot(page)).kills).toBe(1);
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).xp).toBe(2);
  await page.keyboard.up('d');
});

test('upgrade resumes real combat before a banked level opens fresh choices', async ({ page }) => {
  await scenario(page, 'overflow');
  const paused = await snapshot(page);
  await expect(page.locator('[data-upgrade]')).toHaveCount(3);
  await page.waitForTimeout(200);
  expect((await snapshot(page)).time).toBe(paused.time);
  await expect(page.locator('[data-upgrade="ember"]')).toHaveAttribute('data-choice-kind','new');
  await page.locator('[data-upgrade="ember"]').click();
  expect((await snapshot(page)).phase).toBe('playing');
  await expect(page.locator('#reward-notice')).toBeVisible();
  const resumed=await snapshot(page);
  await page.keyboard.down('d');
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(resumed.player.x+5);
  await page.keyboard.up('d');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const resting=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(resting.time);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect(page.locator('.level-medal b')).toHaveText('3');
  await expect(page.locator('.previous-choice')).toContainText('추적 불씨');
  await expect(page.locator('#reward-notice')).toBeHidden();
  await expect(page.locator('[data-upgrade="orbit"]')).toBeVisible();
  const queued = await snapshot(page), first = queued.choices[0];
  expect(queued.time-paused.time).toBeGreaterThanOrEqual(2.98);
  await expect(page.locator('[data-upgrade]').first()).toHaveAttribute('data-upgrade', first);
  await page.screenshot({ path: 'test-results/captures/upgrade-desktop.png', animations: 'disabled' });
  await page.keyboard.press('1');
  const chosen = await snapshot(page);
  expect(chosen.ranks[first]).toBe(queued.ranks[first] + 1);
  for (const key of Object.keys(queued.ranks).filter(key => key !== first)) expect(chosen.ranks[key]).toBe(queued.ranks[key]);
  expect((await snapshot(page)).phase).toBe('playing');
  await expect(page.locator('#overlay')).toBeHidden();
});

test('grown loadout attacks, victory and defeat restart cleanly', async ({ page }) => {
  await scenario(page, 'grown');
  await expect.poll(async () => (await snapshot(page)).damageDealt.ember).toBeGreaterThan(0);
  await expect.poll(async () => (await snapshot(page)).damageDealt.orbit).toBeGreaterThan(0);
  await expect(page.locator('#overlay')).toBeHidden();
  await page.screenshot({ path: 'test-results/captures/combat-desktop.png', animations: 'disabled' });
  for (const outcome of ['victory', 'survived', 'defeat']) {
    await scenario(page, outcome);
    await expect(page.getByRole('heading', { name: outcome === 'victory' ? '재의 군주를 쓰러뜨렸어요' : outcome === 'survived' ? '살아 돌아왔어요' : '잠시 쓰러졌을 뿐' })).toBeVisible();
    await page.getByRole('button', { name: '다시 숲으로' }).click();
    const fresh = await snapshot(page);
    expect(fresh.phase).toBe('playing');
    expect(fresh.kills).toBe(0);
    expect(fresh.ranks.ember).toBe(0);
    expect(fresh.player.hp).toBe(100);
    expect(fresh.time).toBeLessThan(1);
  }
});

test('earned evolution changes the weapon belt and produces piercing crescents', async ({ page }) => {
  await scenario(page, 'evolution');
  await expect(page.locator('#weapons [data-weapon="sword"]')).toHaveClass(/is-ready/);
  await expect(page.locator('#weapons [data-weapon="sword"] .weapon-state')).toHaveText('진화 가능');
  await expect(page.locator('[data-upgrade]').first()).toHaveAttribute('data-upgrade','dawn');
  await expect(page.locator('[data-upgrade="dawn"]')).toHaveAttribute('data-choice-kind','evolution');
  await expect(page.locator('[data-upgrade="dawn"] .pick-label')).toContainText('지금 진화하기');
  await expect(page.locator('.growth-recipe')).toContainText('조건 완성');
  await page.screenshot({ path: 'test-results/captures/evolution-choice.png', animations: 'disabled' });
  await page.locator('[data-upgrade="dawn"]').click();
  await expect(page.locator('#phase-label')).toContainText('진화의 여세');
  expect((await snapshot(page)).pacing.kind).toBe('evolution');
  await expect(page.locator('#weapons .is-evolved')).toHaveAttribute('aria-label','여명의 검 3단계');
  await expect(page.locator('#weapons [data-weapon="sword"]')).not.toHaveClass(/is-ready/);
  await expect(page.locator('#evolution-hint')).toContainText('월광 고리 진화');
  expect((await snapshot(page)).ranks.dawn).toBe(1);
  await scenario(page, 'evolved');
  await expect.poll(async () => (await snapshot(page)).crescents).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/captures/evolved-combat.png', animations: 'disabled' });
  await scenario(page, 'defeat');
  await page.getByRole('button', {name:'다시 숲으로'}).click();
  expect((await snapshot(page)).ranks.dawn).toBe(0);
  expect((await snapshot(page)).pacing.kind).toBe('build');
  await expect(page.locator('#weapons .is-evolved')).toHaveCount(0);
});

for(const [key,name,effect] of [['comet','잿불 혜성','ember-burst'],['lunar','월광 고리','lunar-pulse']]){
  test(`${name} evolution changes the weapon and performs its distinct attack`,async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await scenario(page,`evolution-${key}`);
    await expect(page.locator(`[data-upgrade="${key}"]`)).toBeVisible();
    await page.locator(`[data-upgrade="${key}"]`).click();
    await expect(page.locator('#phase-label')).toContainText('진화의 여세');
    await expect(page.locator('#weapons .is-evolved')).toHaveAttribute('aria-label',`${name} 3단계`);
    await scenario(page,key);
    await page.waitForFunction(effect=>window.__ASH_QA__.snapshot().effects.includes(effect),effect);
    await page.screenshot({path:`test-results/captures/evolution-${key}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    await page.locator('.run-notes summary').first().click(); await page.locator('.build-guide summary').click();
    await expect(page.locator('.build-guide')).toContainText('진화 완료');
    await expect(page.locator('.build-guide')).toContainText('여명의 검');
    await expect(page.locator('.build-guide')).toContainText('잿불 혜성');
    await expect(page.locator('.build-guide')).toContainText('월광 고리');
    await page.getByRole('button',{name:'전투 계속하기'}).click();
    expect((await snapshot(page)).phase).toBe('playing');
  });
}

for (const reduced of [false,true]) test(`boss damage meter follows real HP and freezes on pause, reduced motion ${reduced}`,async({page})=>{
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await scenario(page,'boss-practice');
  await page.waitForFunction(()=>{
    const current=parseFloat(document.querySelector('#boss-health i').style.width);
    return current>0 && current<100;
  });
  await page.keyboard.press('Escape');
  const paused=await snapshot(page);
  const widths=()=>page.locator('#boss-health i').evaluateAll(nodes=>nodes.map(n=>parseFloat(n.style.width)));
  const frozen=await widths();
  expect(frozen[0]).toBeCloseTo(paused.boss.hp/paused.boss.maxHp*100,5);
  if (reduced) expect(frozen[1]).toBe(frozen[0]);else expect(frozen[1]).toBeGreaterThan(frozen[0]);
  await expect(page.locator('#boss-health-value')).toHaveText(`체력 ${Math.ceil(paused.boss.hp/paused.boss.maxHp*100)}%`);
  await page.waitForTimeout(300);expect(await widths()).toEqual(frozen);
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await scenario(page,'boss');
  await expect.poll(widths).toEqual([100,100]);
});

test('manual boss practice keeps real damage, weapon clocks and the pause controls',async({page})=>{
  await page.goto('/?qa&scene=boss-practice');await artReady(page);
  await expect(page.locator('#boss-hud')).toBeVisible();
  await page.waitForFunction(()=>window.__ASH_QA__?.snapshot().hurtFeedback?.source==='charge');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const paused=await snapshot(page);
  expect(paused.player.hp).toBe(72);
  expect(paused.boss.hp).toBeLessThan(paused.boss.maxHp);
  expect(paused.phase).toBe('paused');
  await page.waitForTimeout(150);
  expect((await snapshot(page)).time).toBe(paused.time);
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  expect((await snapshot(page)).phase).toBe('playing');
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
  test(`expiring fruit guidance stays readable and pause-safe at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'field-practice');
    await page.locator('#resume-game').click();
    const hint=page.locator('#recovery-hint');
    await expect(hint).toContainText('회복 열매 +25 · 오른쪽 · 거리 110');
    await expect(hint).toContainText('초 뒤 사라짐');
    const boxes=await page.locator('#recovery-hint, #weapons, #touch').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().toJSON()).filter(b=>b.width&&b.height));
    for(let i=0;i<boxes.length;i++) {
      const a=boxes[i];expect(a.x).toBeGreaterThanOrEqual(0);expect(a.right).toBeLessThanOrEqual(viewport.width);
      expect(a.y).toBeGreaterThanOrEqual(0);expect(a.bottom).toBeLessThanOrEqual(viewport.height);
      for(const b of boxes.slice(i+1))expect(a.x>=b.right||b.x>=a.right||a.y>=b.bottom||b.y>=a.bottom).toBe(true);
    }
    await page.screenshot({path:`test-results/captures/field-guidance-${viewport.width}.png`});
    await page.keyboard.press('Escape');const paused=await snapshot(page);
    await page.waitForTimeout(250);expect((await snapshot(page)).supplies).toEqual(paused.supplies);
    await page.locator('#resume-game').click();
    await page.keyboard.down('d');await page.waitForTimeout(590);await page.keyboard.up('d');
    await page.keyboard.down('s');
    await expect.poll(async()=> (await snapshot(page)).healing.field).toBe(25);
    await page.keyboard.up('s');
    await expect(hint).not.toContainText('초 뒤 사라짐');
    expect(await overflow(page)).toEqual({x:0,y:0});
  });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
  test(`boss patterns and HUD are readable at ${viewport.width}x${viewport.height}`,async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize(viewport);await scenario(page,'boss');
    await expect(page.locator('#boss-hud')).toBeVisible();
    await expect(page.locator('#boss-caption')).toContainText('돌진 예고');
    await page.screenshot({path:`test-results/captures/boss-charge-${viewport.width}.png`,animations:'disabled'});
    const box=await page.locator('#boss-hud').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(viewport.width);
    for(const selector of ['.clock-pocket','.health-pocket','.hud-actions']) {
      const other=await page.locator(selector).boundingBox();
      expect(box.x>=other.x+other.width || other.x>=box.x+box.width || box.y>=other.y+other.height || other.y>=box.y+box.height,`boss does not overlap ${selector}`).toBe(true);
    }
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const paused=await snapshot(page);await page.waitForTimeout(150);
    expect((await snapshot(page)).boss.pattern).toEqual(paused.boss.pattern);
    await page.getByRole('button',{name:'전투 계속하기'}).click();
    await scenario(page,'boss-thorns');
    await expect.poll(async()=>(await snapshot(page)).thorns).toBeGreaterThan(0);
    await expect(page.locator('#boss-caption')).toContainText('가시 잔류');
    await page.screenshot({path:`test-results/captures/boss-thorns-${viewport.width}.png`,animations:'disabled'});
    await scenario(page,'boss-kill');
    await expect(page.getByRole('heading',{name:'재의 군주를 쓰러뜨렸어요'})).toBeVisible();
    expect((await snapshot(page)).bossDefeated).toBe(true);
    await expect(page.locator('#boss-hud')).toBeHidden();
    await page.getByRole('button',{name:'다시 숲으로'}).click();
    expect((await snapshot(page)).boss).toBeNull();
    expect((await snapshot(page)).thorns).toBe(0);expect(errors).toEqual([]);
  });
}

for (const width of [1280,390]) {
  test(`elite telegraph is avoidable and matches impact timing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({width,height:width===390?844:720});
    await scenario(page,'slam');
    await expect.poll(async () => (await snapshot(page)).slams[0]?.age).toBeGreaterThan(.2);
    await page.screenshot({ path:`test-results/captures/slam-${width}.png`,animations:'disabled' });
    // Capture has variable latency. Start a fresh attack to measure a 250ms reaction.
    await scenario(page,'slam');
    await page.waitForFunction(()=>window.__ASH_QA__.snapshot().slams[0]?.age>=.25);
    await page.keyboard.down('a');
    await expect.poll(async () => (await snapshot(page)).slams[0]?.hit).toBe(true);
    await page.keyboard.up('a');
    expect((await snapshot(page)).player.hp).toBe(100);
    await scenario(page,'slam');
    await expect.poll(async () => (await snapshot(page)).player.hp).toBe(76);
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const paused=await snapshot(page);await page.waitForTimeout(150);
    expect((await snapshot(page)).slams).toEqual(paused.slams);
  });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
  test(`recovery fruit is readable, pause-safe and collected by movement at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'recovery');
    await expect(page.locator('#recovery-hint')).toContainText('회복 열매 +25');
    const box=await page.locator('#recovery-hint').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({path:`test-results/captures/recovery-${viewport.width}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'일시정지',exact:true}).click();const paused=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).supplies).toEqual(paused.supplies);
    await page.getByRole('button',{name:'전투 계속하기'}).click();
    await page.keyboard.down('d');await page.keyboard.down('s');
    await expect.poll(async()=>(await snapshot(page)).healing.field).toBe(25);
    await page.keyboard.up('d');await page.keyboard.up('s');expect((await snapshot(page)).player.hp).toBe(65);
    await expect(page.locator('#recovery-hint')).toBeHidden();
  });
}

test('spores warn before damage, freeze on pause and disappear after expiry',async({page})=>{
 await scenario(page,'enemy-spores');expect((await snapshot(page)).player.hp).toBe(100);
 await page.getByRole('button',{name:'일시정지',exact:true}).click();const paused=await snapshot(page);
 await page.waitForTimeout(250);expect((await snapshot(page)).spores).toEqual(paused.spores);
 await page.getByRole('button',{name:'전투 계속하기'}).click();
 await expect.poll(async()=> (await snapshot(page)).damageTaken.spore).toBeGreaterThan(0);
 await page.keyboard.down('d');await expect.poll(async()=> (await snapshot(page)).player.x).toBeGreaterThan(80);await page.keyboard.up('d');
 const hp=(await snapshot(page)).player.hp;await expect.poll(async()=> (await snapshot(page)).spores.length).toBe(0);
 expect((await snapshot(page)).player.hp).toBe(hp);
});

test('hound warning stays fixed while lateral movement dodges the dash',async({page})=>{
 await scenario(page,'enemy-hound');await expect.poll(async()=> (await snapshot(page)).hunts.length).toBe(1);
 const angle=(await snapshot(page)).hunts[0].angle;
 await page.keyboard.down('s');await expect.poll(async()=> (await snapshot(page)).player.y).toBeGreaterThan(100);await page.keyboard.up('s');
 expect((await snapshot(page)).hunts[0].angle).toBe(angle);
 await expect.poll(async()=> (await snapshot(page)).hunts.length).toBe(0);
 expect((await snapshot(page)).damageTaken.hunt).toBe(0);
});

test('ordinary giant warns then deals its distinct slam damage',async({page})=>{
 await scenario(page,'enemy-giant');await expect.poll(async()=> (await snapshot(page)).slams.length).toBe(1);
 expect((await snapshot(page)).slams[0].radius).toBe(62);
 await expect.poll(async()=> (await snapshot(page)).damageTaken.slam).toBe(18);
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`new enemy warnings render with reduced motion at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});await scenario(page,'enemy-warnings');
  await page.getByRole('button',{name:'전투 계속하기'}).click();await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const state=await snapshot(page);expect(state.spores.length).toBe(1);expect(state.hunts.length).toBe(1);expect(state.slams.length).toBe(1);
  const pixels=await page.locator('#world').evaluate(c=>c.toDataURL());
  await test.info().attach('enemy-warnings.png',{body:Buffer.from(pixels.split(',')[1],'base64'),contentType:'image/png'});
  const {writeFile}=await import('node:fs/promises');await writeFile(`test-results/captures/enemy-warnings-${viewport.width}.png`,Buffer.from(pixels.split(',')[1],'base64'));
 });
}

for (const weapon of ['sword','ember','orbit']) test(`basic ${weapon} contact renders and freezes with pause`,async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  // Observe actual Web Audio nodes, including the contact transient, after a gesture.
  await page.evaluate(()=>{
    window.__contactAudio=[];
    const proto=AudioBufferSourceNode.prototype, original=proto.start;
    proto.start=function(...args){window.__contactAudio.push(this.context.currentTime);return original.apply(this,args);};
  });
  await scenario(page,`impact-${weapon}`);
  await page.waitForFunction(kind=>window.__ASH_QA__.snapshot().effects.includes(kind),`${weapon}-contact`,{polling:'raf'});
  expect((await snapshot(page)).damageDealt[weapon]).toBeGreaterThan(0);
  // Pause within an actual contact so its presentation must use simulation time.
  await page.evaluate(kind=>new Promise(resolve=>{
    const check=()=>{
      if(window.__ASH_QA__.snapshot().effects.includes(kind)){
        document.querySelector('#pause').click();resolve();
      }else requestAnimationFrame(check);
    };check();
  }),`${weapon}-contact`);
  const paused=await snapshot(page);
  expect(paused.phase).toBe('paused');expect(paused.impacts.length).toBeGreaterThan(0);
  await page.waitForTimeout(220);expect((await snapshot(page)).impacts).toEqual(paused.impacts);
  // Hide only the pause dialog for the visual fixture; simulation stays paused.
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`test-results/captures/impact-${weapon}.png`});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:`test-results/captures/impact-${weapon}-reduced-mobile.png`});
  expect((await snapshot(page)).time).toBe(paused.time);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  if(weapon!=='orbit') expect(await page.evaluate(()=>window.__contactAudio.length)).toBeGreaterThan(0);
  await page.getByRole('button',{name:'계속하기'}).click();
  await expect.poll(async()=>(await snapshot(page)).time).toBeGreaterThan(paused.time);
});

test('sword animation reads as windup, strike and recovery while pause and reduced motion stay stable',async({page})=>{
  const poses={};
  for(const stage of ['windup','strike','recovery']){
    await scenario(page,`attack-pose-${stage}`);
    const state=await snapshot(page);expect(state.phase).toBe('paused');poses[stage]=state.attackPose;
    await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
    await page.screenshot({path:`test-results/captures/weight-${stage}.png`});
    await page.waitForTimeout(100);expect((await snapshot(page)).attackPose).toEqual(state.attackPose);
    await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  }
  expect(poses.windup.x).toBeLessThan(0);expect(poses.strike.x).toBeGreaterThan(10);
  expect(poses.recovery.x).toBeLessThan(poses.strike.x*.1);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect((await snapshot(page)).attackPose).toEqual({});
});

for(const [weapon,hz] of [['sword',2200],['ember',65],['orbit',1040]]) test(`evolved ${weapon} adds its contact ornament and sound layer`,async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await page.evaluate(()=>{
    window.__weightNotes=[];const original=AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime=function(value,...args){window.__weightNotes.push(value);return original.call(this,value,...args);};
  });
  await scenario(page,`impact-evolved-${weapon}`);
  await page.waitForFunction(hz=>window.__weightNotes.includes(hz),hz);
  await page.evaluate(()=>new Promise(resolve=>{
    const check=()=>{
      if(window.__ASH_QA__.snapshot().impacts.some(e=>e.evolved)){document.querySelector('#pause').click();resolve();}
      else requestAnimationFrame(check);
    };check();
  }));
  expect((await snapshot(page)).impacts.some(e=>e.evolved)).toBe(true);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`test-results/captures/weight-evolved-${weapon}.png`});
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:`test-results/captures/weight-evolved-${weapon}-mobile.png`});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844}]) test(`elite finish is visible, pause-safe and expires at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'elite-finish');
  await page.evaluate(()=>new Promise(resolve=>{
    const check=()=>{
      if(window.__ASH_QA__.snapshot().eliteFinish){document.querySelector('#pause').click();resolve();}
      else requestAnimationFrame(check);
    };check();
  }));
  const paused=await snapshot(page);expect(paused.phase).toBe('paused');expect(paused.eliteKills).toBe(1);expect(paused.player.hp).toBe(75);
  await page.waitForTimeout(150);expect((await snapshot(page)).eliteFinish).toEqual(paused.eliteFinish);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`test-results/captures/weight-elite-${viewport.width}.png`});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.screenshot({path:`test-results/captures/weight-elite-${viewport.width}-reduced.png`});
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  await page.getByRole('button',{name:'계속하기'}).click();
  await expect.poll(async()=>(await snapshot(page)).eliteFinish).toBe(null);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568}]) test(`player damage direction, loss trail and recovery remain readable at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await scenario(page,'player-hurt');
  await expect(page.locator('#hero-name')).toHaveText('−8 · 접촉');
  expect((await snapshot(page)).hurtFeedback.pose.x).toBeGreaterThan(0);
  expect((await snapshot(page)).player.hp).toBe(92);
  await expect(page.locator('#hp-loss')).toHaveAttribute('style',/100%/);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`test-results/captures/hurt-${viewport.width}.png`});
  const state=await snapshot(page);await page.waitForTimeout(150);
  expect((await snapshot(page)).hurtFeedback).toEqual(state.hurtFeedback);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect((await snapshot(page)).hurtFeedback.pose).toEqual({});
  await expect(page.locator('#hp-loss')).toHaveAttribute('style',/92%/);
  await page.screenshot({path:`test-results/captures/hurt-reduced-${viewport.width}.png`});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await page.keyboard.down('d');
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(35);
  await page.keyboard.up('d');
  await expect.poll(async()=>(await snapshot(page)).hurtFeedback).toBeNull();
  await expect(page.locator('#hero-name')).toHaveText('잿빛 검사');
  await scenario(page,'combat');expect((await snapshot(page)).player.impact).toBeNull();
});

test('hurt sound cuts through foreground cooldown and briefly reserves contact audio',async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const record=await page.evaluate(async()=>{
    const {createAudio}=await import('/src/sound/audio.js');
    const NativeContext=window.AudioContext,context=new NativeContext(),notes=[];
    let audio;
    // Isolate this emitter; observing every AudioParam also observes the game.
    try {
      window.AudioContext=function(){return context;};
      audio=createAudio();audio.unlock();
    } finally { window.AudioContext=NativeContext; }
    try {
      for(let i=0;i<20&&audio.state()!=='running';i++)await new Promise(r=>setTimeout(r,20));
      if(audio.state()!=='running')throw new Error('Audio context did not unlock');
      const createOscillator=context.createOscillator.bind(context);
      context.createOscillator=()=>{
        const voice=createOscillator(),set=voice.frequency.setValueAtTime.bind(voice.frequency);
        voice.frequency.setValueAtTime=(value,...args)=>{notes.push(value);return set(value,...args);};
        return voice;
      };
      // The hardware clock can advance during native node creation on a busy
      // runner. Verify the gate's time boundaries, not that setup took <180ms.
      const start=context.currentTime;let now=start;
      Object.defineProperty(context,'currentTime',{configurable:true,get:()=>now});
      audio.play('level');audio.play('hurt');
      await new Promise(r=>setTimeout(r,220)); // Wall time alone cannot expire this clock's window.
      audio.play('blade-impact');const immediate=[...notes];
      now=start+.179;audio.play('blade-impact');const reserved=[...notes];
      now=start+.181;audio.play('blade-impact');const resumed=[...notes];
      return {immediate,reserved,resumed};
    } finally { await context.close(); }
  });
  expect(record.immediate).toContain(145);expect(record.immediate).toContain(72);
  expect(record.immediate).not.toContain(170);expect(record.reserved).not.toContain(170);expect(record.resumed).toContain(170);
});

test('long player damage labels fit the narrow HUD',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await scenario(page,'enemy-hound');
  await page.waitForFunction(()=>window.__ASH_QA__.snapshot().hurtFeedback?.source==='hunt');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect(page.locator('#hero-name')).toHaveText('−12 · 사냥개 돌진');
  const fits=await page.evaluate(()=>{
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    const text=box('#hero-name'),clear=other=>text.right<=other.left||other.right<=text.left||text.bottom<=other.top||other.bottom<=text.top;
    const label=document.querySelector('#hero-name');
    return text.left>=0&&label.scrollWidth<=label.clientWidth&&['#level-badge','.health','#weapons','.clock-pocket'].every(name=>clear(box(name)));
  });
  expect(fits).toBe(true);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:'test-results/captures/hurt-hound-320.png'});
});

for (const viewport of [{width:1280,height:720},{width:320,height:740},{width:740,height:360}]) {
  test(`combat pacing countdown freezes and stays readable at ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    for (const [name, kind, label] of [['pacing-surge','surge','밀려오는 무리'],['pacing-rest','rest','숨 고르기']]) {
      await scenario(page, name);
      await expect(page.locator('#phase-label')).toContainText(label);
      await expect(page.locator('#phase-label')).toHaveAttribute('data-pacing',kind);
      const bounds = await page.locator('#phase-label').boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByRole('button',{name:'일시정지',exact:true}).click();
      const paused = await snapshot(page);
      await page.waitForTimeout(150);
      expect((await snapshot(page)).pacing.remaining).toBe(paused.pacing.remaining);
      await page.getByRole('button',{name:'전투 계속하기'}).click();
      await expect.poll(async () => (await snapshot(page)).pacing.remaining).toBeLessThan(paused.pacing.remaining);
      await page.screenshot({path:`test-results/captures/${name}-${viewport.width}.png`});
    }
    await scenario(page,'pacing-boss');
    await expect(page.locator('#phase-label')).toHaveText('최후의 대결');
    expect((await snapshot(page)).boss).not.toBeNull();
  });
}

test('actual flame release is visible while kiting in both directions and stays compact',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {createRenderer,createArt}=await import('/src/draw/render.js');
    const {createGame,startGame,spawnEnemy,updateGame}=await import('/src/rules/game.js');
    const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px';document.body.append(canvas);
    // Fix the readback backend before renderer creation; repeated pixel reads must not switch rasterizers.
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}),renderer=createRenderer(canvas,await createArt('/').rest());
    const reports=[];
    for(const facing of [-1,1]) {
      const g=createGame(42,'ember');startGame(g);g.spawnClock=999;g.emberClock=0;
      const e=spawnEnemy(g,0,false,{x:facing*180,y:0});e.speed=0;
      updateGame(g,1/60,{x:-facing,y:0});g.phase='paused';
      const launch=g.effects.find(e=>e.kind==='ember-launch');
      renderer.render(g); // The first frame fills the scenery caches.
      const before=JSON.stringify(g),{scale}=renderer.render(g),ratio=canvas.width/800;const lit=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      g.effects=g.effects.filter(e=>e!==launch);renderer.render(g);const base=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let count=0,reach=0,meanX=0;
      // Measure the bright cue, above low-contrast edge rasterization differences.
      for(let i=0;i<base.length;i+=4)if(Math.abs(lit[i]-base[i])+Math.abs(lit[i+1]-base[i+1])+Math.abs(lit[i+2]-base[i+2])>50){
        count++;const x=((i/4)%canvas.width-canvas.width/2)/ratio/scale,y=(Math.floor(i/4/canvas.width)-canvas.height*.53)/ratio/scale;
        meanX+=x;reach=Math.max(reach,Math.hypot(x,y));
      }
      g.effects.push(launch);const stable=JSON.stringify(g);renderer.render(g);
      reports.push({facing,count,reach,meanX:meanX/(count||1),stable:stable===JSON.stringify(g),emitted:JSON.parse(before).shots.length});
    }
    canvas.remove();return reports;
  });
  for(const r of result){expect(r.emitted).toBeGreaterThan(0);expect(r.count).toBeGreaterThan(15);expect(r.reach).toBeLessThan(76);expect(r.meanX*r.facing).toBeGreaterThan(18);expect(r.stable).toBe(true);}
});

test('journey damage-number preference keeps impact rendering and the simulation intact',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {createRenderer,createArt}=await import('/src/draw/render.js'),{createGame}=await import('/src/rules/game.js');
    const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px';document.body.append(canvas);
    const preferences={damageNumbers:true,motion:'system'},renderer=createRenderer(canvas,await createArt('/').rest(),preferences),g=createGame(42);
    g.phase='paused';g.effects=[{kind:'damage',x:160,y:0,text:42,tone:'#ffe0a0',age:.1,life:.55},{kind:'slash',x:0,y:0,angle:0,range:130,halfAngle:1.2,life:.22,age:.06}];
    const ctx=canvas.getContext('2d'),draw=ctx.fillText.bind(ctx);let numbers=[];
    ctx.fillText=(text,...args)=>{if(String(text)==='42')numbers.push(text);return draw(text,...args);};
    const before=JSON.stringify(g); renderer.render(g);const withNumbers=numbers.length;numbers=[];
    preferences.damageNumbers=false;renderer.render(g);const withoutNumbers=numbers.length;
    const impacted=ctx.getImageData(0,0,canvas.width,canvas.height).data.slice();const unchanged=before===JSON.stringify(g);
    g.effects=[];renderer.render(g);const clear=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const visibleImpact=impacted.some((v,i)=>v!==clear[i]);canvas.remove();return {withNumbers,withoutNumbers,unchanged,visibleImpact};
  });
  expect(result.withNumbers).toBeGreaterThan(0);expect(result.withoutNumbers).toBe(0);
  expect(result.unchanged).toBe(true);expect(result.visibleImpact).toBe(true);
});

test('fractional XP stays precise while its HUD text stays readable',async({page})=>{
  await scenario(page,'fractional-xp');
  const before=await snapshot(page);
  expect(before.xp).toBeCloseTo(1.6,10);
  await expect(page.locator('#xp-bar')).toHaveAttribute('aria-valuetext',/^1\.6 \/ 15 /);
  await page.locator('[data-upgrade]').first().click();
  await page.locator('#pause').click();
  expect((await snapshot(page)).xp).toBe(before.xp);
});

test.describe('combined combat HUD priorities', () => {
  test.use({hasTouch: true});
  for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
    test(`boss, curse, notice and recovery remain distinct at ${viewport.width}px`, async ({page}) => {
      await page.setViewportSize(viewport); await scenario(page, 'boss-hud-stack');
      await expect(page.locator('#encounter-hud')).toContainText('접촉 피해 +25%');
      // Where the field is short, the running contract outranks a toast.
      if (viewport.width === 320 || viewport.height < 571) await expect(page.locator('#notice')).toBeHidden();
      else await expect(page.locator('#notice')).toBeVisible();
      await expect(page.locator('#recovery-hint')).toBeVisible();
      await expect(page.locator('#evolution-hint')).toBeHidden();
      await expect(page.locator('#coach')).toBeHidden();
      await expect(page.locator('#preview-rewards')).toBeHidden();
      // Read geometry atomically before the brief notice expires.
      const boxes = await page.evaluate(() => {
        const selectors = ['.health-pocket','.clock-pocket','.hud-actions','.xp-pocket','#boss-hud','#encounter-hud','#notice','#recovery-hint','#weapons','#touch'];
        return selectors.flatMap(selector => {
          const e=document.querySelector(selector), b=e.getBoundingClientRect();
          return b.width && b.height ? [{selector,x:b.x,y:b.y,right:b.right,bottom:b.bottom}] : [];
        });
      });
      for (let i=0;i<boxes.length;i++) {
        const a=boxes[i];
        expect(a.x,a.selector).toBeGreaterThanOrEqual(0);expect(a.right,a.selector).toBeLessThanOrEqual(viewport.width);
        expect(a.y,a.selector).toBeGreaterThanOrEqual(0);expect(a.bottom,a.selector).toBeLessThanOrEqual(viewport.height);
        for (const b of boxes.slice(i+1)) expect(a.x>=b.right || b.x>=a.right || a.y>=b.bottom || b.y>=a.bottom,`${a.selector} vs ${b.selector}`).toBe(true);
      }
      const progress = await snapshot(page);
      await expect(page.locator('#xp-bar')).toHaveAttribute('aria-valuetext',new RegExp(`다음 레벨 ${progress.level + 1}$`));
      if (viewport.width === 320) {
        const messages = await page.locator('.combat-messages').boundingBox();
        expect(messages.y + messages.height, 'warnings leave the central player visible').toBeLessThan(viewport.height * .43);
      }
      await page.screenshot({path:`test-results/captures/hud-stack-${viewport.width}.png`});
      await page.locator('#pause').click();
      const paused=await snapshot(page);await page.waitForTimeout(150);
      expect((await snapshot(page)).time).toBe(paused.time);
    });
  }
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`earned feedback respects simultaneous boss and contract warnings at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'boss-hud-reward');
  await page.locator('[data-upgrade="vitality"]').click();
  await expect(page.locator('#boss-hud')).toBeVisible();await expect(page.locator('#encounter-hud')).toBeVisible();
  if(viewport.width===320) await expect(page.locator('#reward-notice')).toBeHidden();
  else {
   await expect(page.locator('#reward-notice')).toBeVisible();
   const boxes=await page.locator('#reward-notice, #boss-hud, #encounter-hud, #notice.show, #weapons, #recovery-hint').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().toJSON()).filter(b=>b.width&&b.height));
   for(let i=0;i<boxes.length;i++) for(const b of boxes.slice(i+1)){
    const a=boxes[i];expect(a.x>=b.right||b.x>=a.right||a.y>=b.bottom||b.y>=a.bottom).toBe(true);
   }
  }
 });
}

test('authored blade contact scenes show actual fresh-target damage and pause-safe continuation state',async({page})=>{
 for(const [stage,count] of [['first',1],['second',2],['third',3]]) {
  await scenario(page,`chain-five-contact-${stage}`);const contact=await snapshot(page);
  expect(contact.phase).toBe('paused');expect(contact.bladeTargets.filter(e=>e.hp<50000)).toHaveLength(count);
  const damage=contact.bladeTargets.filter(e=>e.hp<50000).map(e=>50000-e.hp);
  expect(new Set(damage).size).toBe(1);
  expect(contact.signature.charge).toBeCloseTo(count/6,8);
  await page.waitForTimeout(80);expect((await snapshot(page)).bladeChain).toEqual(contact.bladeChain);
 }
});

test('moving rune heads use the physical stretched geometry and freeze with the pause journal',async({page})=>{
 await scenario(page,'motion-orbit-five');await page.keyboard.down('d');
 await expect.poll(async()=>(await snapshot(page)).orbitShape.xx).toBeGreaterThan(1.4);
 await page.keyboard.up('d');await page.keyboard.press('Escape');
 const frozen=await snapshot(page);expect(frozen.orbitShape.yy).toBeLessThan(.75);expect(frozen.orbitHeads).toHaveLength(4);
 await page.waitForTimeout(80);expect((await snapshot(page)).orbitHeads).toEqual(frozen.orbitHeads);
 await page.screenshot({path:'test-results/captures/moving-rune-physical.png'});
 await page.keyboard.press('Escape');await expect.poll(async()=>(await snapshot(page)).orbitShape.xx).toBeLessThan(1.02);
});

test('flame leap is a real moving continuation with a visited target and pause-safe lifetime',async({page})=>{
 await scenario(page,'motion-ember-five');
 await expect.poll(async()=>(await snapshot(page)).emberHops.some(s=>s.kind==='ember-hop'&&s.hitIds.length>0),{intervals:[20],timeout:3000}).toBe(true);
 await page.keyboard.press('Escape');const frozen=await snapshot(page);expect(frozen.emberHops.some(s=>s.kind==='ember-hop')).toBe(true);
 await page.waitForTimeout(80);expect((await snapshot(page)).emberHops).toEqual(frozen.emberHops);
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`boss pair shows a recovery cue then re-aims a fully warned thorn followup at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
  await scenario(page,'boss');await page.keyboard.down('s');await page.waitForTimeout(900);await page.keyboard.up('s');
  await expect(page.locator('#boss-caption')).toContainText('돌진 후 빈틈 · 지금 공격하세요');
  await page.keyboard.press('Escape');const recovery=await snapshot(page);
  expect(recovery.boss.pattern.kind).toBe('charge');expect(recovery.boss.pattern.age).toBeGreaterThanOrEqual(1.65);
  await page.waitForTimeout(80);expect((await snapshot(page)).boss.pattern).toEqual(recovery.boss.pattern);
  await page.keyboard.press('Escape');
  await expect.poll(async()=>(await snapshot(page)).boss.pattern?.kind,{intervals:[30],timeout:1500}).toBe('thorns');
  await expect(page.locator('#boss-caption')).toContainText('가시 예고');
  await page.keyboard.press('Escape');const followup=await snapshot(page);
  // The rest after a charge, then a fifth of a second before the thorns are aimed.
  expect(followup.time-recovery.time).toBeLessThanOrEqual(BOSS.recovery + .2 + 1e-9);expect(followup.boss.pattern.age).toBeLessThan(1);
  expect(Math.abs(followup.boss.pattern.angle-recovery.boss.pattern.angle)).toBeGreaterThan(.5);
  expect(followup.thorns).toBe(0);
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/boss-pair-warning-${viewport.width}.png`});
  await page.keyboard.press('Escape');await expect.poll(async()=>(await snapshot(page)).thorns).toBeGreaterThan(0);
  await expect(page.locator('#boss-caption')).toContainText('가시 잔류');
 });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844}]) {
 test(`late marching front freezes and resumes through the real field at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'march-front');
  const before=await snapshot(page);expect(before.swarms.active.marching).toBe(true);
  await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(before.time);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect(page.locator('#phase-label')).toContainText('무리 돌파');
  await page.waitForTimeout(300);
  expect((await snapshot(page)).time).toBeGreaterThan(before.time);
  await page.screenshot({path:`test-results/captures/march-front-${viewport.width}.png`});
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
}

test('a caught gem follows a fast character through real movement and pause',async({page})=>{
 await scenario(page,'pickup-chase');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
 const before=await snapshot(page);expect(before.gems).toBe(1);expect(before.xp).toBe(0);
 await page.waitForTimeout(100);expect((await snapshot(page)).time).toBe(before.time);
 await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
 await page.keyboard.down('d');
 try{await expect.poll(async()=>(await snapshot(page)).gems).toBe(0);}finally{await page.keyboard.up('d');}
 const collected=await snapshot(page);expect(collected.xp).toBe(5);expect(collected.level).toBe(before.level);expect(collected.kills).toBe(0);
 await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`full loot capacity keeps a fresh kill collectible at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'loot-cap');
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect.poll(async()=>(await snapshot(page)).kills).toBe(1);
  const drop=await snapshot(page);expect(drop.gems).toBe(240);expect(drop.xp).toBe(0);
  await page.keyboard.down('d');
  try{await expect.poll(async()=>(await snapshot(page)).xp).toBe(2);}finally{await page.keyboard.up('d');}
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  const collected=await snapshot(page);expect(collected.gems).toBe(239);expect(collected.level).toBe(drop.level);
  await page.waitForTimeout(80);expect((await snapshot(page)).xp).toBe(2);
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/local-loot-cap-${viewport.width}.png`});
 });
}

test('news of the sovereign holds its place, and a tip that lands on it follows',async({page})=>{
  await page.addInitScript(()=>{
    const shown=window.__shown=[];
    document.addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{const text=document.querySelector('#notice').textContent;if(text&&shown.at(-1)?.text!==text)shown.push({text,at:performance.now()});}).observe(document.querySelector('#notice'),{childList:true,characterData:true,subtree:true}));
  });
  await reload(page);await scenario(page,'sovereign-arrival');
  const seen=()=>page.evaluate(()=>window.__shown);
  await expect.poll(async()=>{const list=await seen(),i=list.findIndex(n=>n.text.includes('재의 군주 출현'));return i>=0&&list.length>i+1;},{timeout:12_000}).toBe(true);
  const list=await seen(),i=list.findIndex(n=>n.text.includes('재의 군주 출현'));
  expect(list[i+1].at-list[i].at).toBeGreaterThan(1300);
});
