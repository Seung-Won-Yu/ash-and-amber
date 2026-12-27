// What each night changes: its forest, baiting, openings and vows.
import { test, expect, snapshot, reload, scenario, overflow } from './stage.mjs';

const NIGHTS={hunt:'사냥개의 밤',spore:'포자의 밤',giant:'거인의 밤',moon:'달밤'};
// How much of the field is painted in the gold that only an opening wears.
const goldPaint=page=>page.evaluate(()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.abs(d[i]-255)<10&&Math.abs(d[i+1]-211)<12&&Math.abs(d[i+2]-119)<16)n++;return n;});
// How many opening rings one whole frame draws, whatever else on the field is gold.
const goldRings=page=>page.evaluate(()=>new Promise(resolve=>{
  const ink=CanvasRenderingContext2D.prototype,stroke=ink.stroke;let rings=0;
  requestAnimationFrame(()=>{ink.stroke=function(...args){if(this.strokeStyle==='#ffd377')rings++;return stroke.apply(this,args);};
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ink.stroke=stroke;resolve(rings);}));});
}));

for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:900,height:700},{width:390,height:844},{width:320,height:568},{width:740,height:360}]){
  test(`tonight's forest is written clear of everything else in camp at ${viewport.width}×${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);
    await expect(page.locator('.camp-night')).toHaveCount(0);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:3,bestTime:120,totalKills:400})));await reload(page);
    const note=page.locator('.camp-night');await expect(note).toContainText(NIGHTS.giant);await expect(note).toBeInViewport({ratio:1});
    const crossed=await page.evaluate(()=>{const n=document.querySelector('.camp-night').getBoundingClientRect();return ['.camp-stage-caption','.companion-roster','.camp-controls','.camp-departure','.camp-stage-note'].filter(s=>{const e=document.querySelector(s);if(!e||!e.offsetParent)return false;const r=e.getBoundingClientRect();return r.left<n.right-1&&r.right>n.left+1&&r.top<n.bottom-1&&r.bottom>n.top+1;});});
    expect(crossed).toEqual([]);
  });
}

test('a companion change keeps tonight, and leaving meets the night that was promised',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:2,bestTime:120,totalKills:400})));await reload(page);
  await expect(page.locator('.camp-night strong')).toHaveText(NIGHTS.spore);
  await page.locator('[data-character="ember"]').click();await expect(page.locator('.camp-night strong')).toHaveText(NIGHTS.spore);
  await page.locator('#start-game').click();
  await expect(page.locator('#notice')).toContainText(NIGHTS.spore);
  expect((await snapshot(page)).night).toBe('spore');
});

test('finishing a run names the next night and going again enters it',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:1,wins:1,nightWins:['hunt'],bestTime:120,totalKills:400})));await reload(page);
  await scenario(page,'record-experiment');
  await expect.poll(async()=>(await snapshot(page)).profile.runs).toBe(2);expect((await snapshot(page)).profile.nightWins).toContain('hunt');
  await expect(page.locator('.result-heading')).toContainText(`${NIGHTS.spore}이 기다려요`);
  await page.locator('#restart-game').click();
  await expect.poll(async()=>(await snapshot(page)).night).toBe('spore');
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
  test(`a baited slam fells the crowd, says so once and leaves its giant open at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
    await scenario(page,'lure');
    await expect.poll(async()=>(await snapshot(page)).lured.kills).toBe(9);
    await expect(page.locator('#notice')).toContainText('적의 공격에는 다른 적도 맞아요');
    const after=await snapshot(page);expect(after.player.hp).toBe(after.player.maxHp);expect(after.kills).toBe(9);expect(after.lured.best).toBe(9);
    expect(await overflow(page)).toEqual({x:0,y:0});
    await page.screenshot({path:`test-results/captures/lure-${viewport.width}.png`});
  });
  test(`openings wear a gold ring that closes when the moment is over at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
    await scenario(page,'openings');expect(await goldRings(page)).toBeGreaterThan(0);await expect.poll(()=>goldPaint(page)).toBeGreaterThan(120);
    await page.screenshot({path:`test-results/captures/openings-${viewport.width}.png`});
    await expect.poll(()=>goldRings(page),{timeout:6000}).toBe(0);
  });
  test(`the sovereign of the giants' night warns before it brings the ground down at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'quake');
    await expect(page.locator('#boss-caption')).toContainText('내려찍기 예고');
    await expect.poll(async()=>(await snapshot(page)).boss.pattern?.kind).toBe('quake');
    const warned=await snapshot(page);expect(warned.damageTaken.quake).toBe(0);expect(warned.boss.pattern.spots).toHaveLength(3);
    await page.screenshot({path:`test-results/captures/quake-${viewport.width}.png`});expect(await overflow(page)).toEqual({x:0,y:0});
  });
  test(`a breakthrough leaves a shade that the forest strikes instead at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
    await scenario(page,'shade');
    await expect.poll(async()=>(await snapshot(page)).hunts.length).toBeGreaterThan(1);
    await page.screenshot({path:`test-results/captures/shade-${viewport.width}.png`});
    await expect.poll(async()=>(await snapshot(page)).lured.kills).toBeGreaterThan(2);
    const after=await snapshot(page);expect(after.damageTaken.hunt+after.damageTaken.slam).toBe(0);expect(await overflow(page)).toEqual({x:0,y:0});
  });
  test(`the path of vows opens where the player stands and a new night is one press away at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    const row={runs:3,wins:3,vowWins:2,deepest:2,bestKills:900,bestTime:300,branches:['sweep','duelist'],evolved:true};
    await page.evaluate(row=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:9,wins:6,depth:3,vow:'pack',bestTime:300,totalKills:9000,altarRuns:4,buildDiscoveries:['sweep','duelist','wildfire'],discoveries:['dawn'],relicDiscoveries:['dew'],characters:{ash:row}})),row);await reload(page);
    await expect(page.locator('.camp-mission')).toContainText('메아리치는 밤');
    await page.locator('.camp-mission').click();
    await expect(page.locator('[data-vow="pack"]')).toBeFocused();await expect(page.locator('[data-vow="pack"]')).toBeInViewport({ratio:.9});
    await expect(page.locator('[data-vow]')).toHaveCount(5);await expect(page.locator('[data-vow]:disabled')).toHaveCount(1);
    await expect(page.locator('[data-vow="crown"]')).toContainText('메아리치는 밤에서 군주를 쓰러뜨리면');
    await page.screenshot({path:`test-results/captures/vows-${viewport.width}.png`});
    await page.locator('[data-vow="echo"]').click();expect((await snapshot(page)).vow).toBe('echo');
    await reload(page);expect((await snapshot(page)).vow).toBe('echo');expect(await overflow(page)).toEqual({x:0,y:0});
    await page.locator('[data-preparation-tab="vow"]').click();await page.locator('[data-vow="pack"]').click();
    await scenario(page,'victory');await page.locator('[data-result-vow="echo"]').first().click();
    await expect(page.locator('[data-vow="echo"]')).toHaveAttribute('aria-pressed','true');expect((await snapshot(page)).profile.vow).toBe('echo');
  });
  test(`a lantern mushroom announces itself and freezes with the rest of the forest at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'wisp');
    await expect.poll(async()=>(await snapshot(page)).wisps).toBe(1);
    await expect(page.locator('#notice')).toContainText('등불 버섯 발견');
    await page.screenshot({path:`test-results/captures/wisp-${viewport.width}.png`});expect(await overflow(page)).toEqual({x:0,y:0});
  });
  test(`the result counts what was lured and what fell into an opening at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'lured-result');
    await expect(page.locator('.result-share')).toContainText('유인');await expect(page.locator('.result-share li').last()).toContainText('20%');
    await page.locator('.battle-record summary').click();
    await expect(page.locator('.battle-record')).toContainText('유인해 쓰러뜨린 적 14 · 한 번에 최고 6');
    await expect(page.locator('.battle-record')).toContainText('빈틈에 준 피해 820');expect(await overflow(page)).toEqual({x:0,y:0});
  });
}
