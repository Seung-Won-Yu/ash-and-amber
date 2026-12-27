// Breaking through and the signature: the two things the player sets off.
import { test, expect, snapshot, scenario, overflow } from './stage.mjs';

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]){
 test(`landing combinations join real secondary weapons and freeze with the field at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
  await scenario(page,'landing-combo');const before=await snapshot(page);
  await page.keyboard.press('Space');
  await expect.poll(async()=>(await snapshot(page)).landingCombo.orbitAngle,{intervals:[20]}).toBeGreaterThan(0);
  await page.keyboard.press('Escape');const frozen=await snapshot(page);
  expect(frozen.burst.uses).toBe(1);expect(frozen.burst.active).toBe(false);
  expect(frozen.orbitHeads.length).toBe(before.orbitHeads.length);expect(frozen.landingCombo.orbitRemaining).toBeGreaterThan(0);
  expect(frozen.ranks).toEqual(before.ranks);expect(frozen.profile).toEqual(before.profile);
  await page.waitForTimeout(120);const still=await snapshot(page);
  expect(still.landingCombo).toEqual(frozen.landingCombo);expect(still.orbitHeads).toEqual(frozen.orbitHeads);
  await page.keyboard.press('Escape');
  await expect.poll(async()=>{const s=await snapshot(page);return s.damageDealt.ember>0&&s.damageDealt.orbit>0;}).toBe(true);
  await page.keyboard.press('Escape');
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
}

test.describe('touch landing combinations',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('the existing thumb breakthrough launches its acquired secondary weapons',async({page})=>{
  await scenario(page,'landing-combo');await page.locator('#burst').tap();
  await expect.poll(async()=>(await snapshot(page)).damageDealt.ember).toBeGreaterThan(0);
  const s=await snapshot(page);expect(s.burst.uses).toBe(1);expect(s.damageDealt.orbit).toBeGreaterThan(0);
 });
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`landing harvest connects a real breakthrough to earned growth at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
  await scenario(page,'burst-harvest');await page.waitForTimeout(300);
  const before=await snapshot(page);expect(before.level).toBe(1);expect(before.xp).toBe(0);
  await expect(page.locator('#burst')).toHaveAttribute('title',/주변의 경험치/);
  await page.keyboard.press('Space');
  await expect.poll(async()=>(await snapshot(page)).phase,{timeout:4000}).toBe('upgrade');
  const earned=await snapshot(page);expect(earned.level).toBe(2);expect(earned.kills).toBe(3);
  expect(earned.burst.active).toBe(false);expect(earned.burst.uses).toBe(1);expect(earned.player.x).toBeCloseTo(120);
  expect(earned.player.hp).toBe(before.player.hp);expect(earned.profile).toEqual(before.profile);
  await page.keyboard.press('Space');await page.waitForTimeout(100);
  expect((await snapshot(page)).ranks).toEqual(earned.ranks);expect((await snapshot(page)).time).toBe(earned.time);
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/burst-harvest-growth-${viewport.width}.png`});
 });
}

test.describe('touch landing harvest',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('a thumb breakthrough pulls existing loot into its next choice',async({page})=>{
  await scenario(page,'burst-harvest');await page.locator('#burst').tap();
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('upgrade');
  const earned=await snapshot(page);expect(earned.level).toBe(2);expect(earned.burst.uses).toBe(1);
  expect(earned.kills).toBe(3);await expect(page.locator('[data-upgrade]')).toHaveCount(3);
 });
});

test('a breakthrough pressed a moment early leaves when it is ready; one pressed long before does not', async ({page}) => {
  await scenario(page, 'burst-lane');
  const uses = async () => (await snapshot(page)).burst.uses, start = await uses();
  await page.locator('#burst').dispatchEvent('pointerdown');
  await expect.poll(uses).toBe(start + 1);
  await page.locator('#burst').dispatchEvent('pointerdown'); // seconds too early
  await page.waitForTimeout(500); expect(await uses()).toBe(start + 1);
  await page.evaluate(() => new Promise(resolve => {
    const look = () => { const s = window.__ASH_QA__.snapshot(), left = s.burst.readyAt - s.time;
      if (left < .15) { document.getElementById('burst').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); resolve(left); } else requestAnimationFrame(look); };
    look();
  }));
  await expect.poll(uses, {timeout: 1000}).toBe(start + 2);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:640,height:360}]) {
 test(`Space breakthrough moves, hits and waits through pause at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'burst-lane');
  await expect(page.locator('#burst')).toBeInViewport({ratio:1});await expect(page.locator('#burst')).toBeEnabled();
  const before=await snapshot(page);
  await page.keyboard.press('Space');
  await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(1);
  await expect.poll(async()=>(await snapshot(page)).burst.active).toBe(false);
  const after=await snapshot(page);
  expect(after.player.x-before.player.x).toBeCloseTo(120,2);expect(after.kills).toBe(3);expect(after.burst.hitIds).toHaveLength(3);
  expect(after.damageDealt.sword).toBe(45);expect(after.player.hp).toBe(100);
  await expect(page.locator('#burst')).toBeDisabled();await page.keyboard.press('Space');
  expect((await snapshot(page)).burst.uses).toBe(1);
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const paused=await snapshot(page);await page.waitForTimeout(150);
  expect((await snapshot(page)).time).toBe(paused.time);expect((await snapshot(page)).burst).toEqual(paused.burst);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect(page.locator('#burst')).toBeEnabled({timeout:6000});
  expect((await snapshot(page)).burst.uses).toBe(1);
  await page.screenshot({path:`test-results/captures/breakthrough-ready-${viewport.width}.png`,animations:'disabled'});
 });
}

test('Space on another HUD button keeps its native action instead of consuming breakthrough',async({page})=>{
 await scenario(page,'burst-lane');
 await page.getByRole('button',{name:'일시정지',exact:true}).focus();await page.keyboard.press('Space');
 expect((await snapshot(page)).phase).toBe('paused');expect((await snapshot(page)).burst.uses).toBe(0);
 await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
 await page.locator('#burst').focus();await page.keyboard.press('Space');
 await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(1);
});

test('a breakthrough key tap cannot accidentally buy a growth or relic choice',async({page})=>{
 for(const name of ['upgrade','ember-coal']) {
  await scenario(page,name);const before=await snapshot(page);
  await page.locator('[data-upgrade],[data-relic]').first().focus();
  await page.keyboard.press('Space');
  const after=await snapshot(page);expect(after.phase).toBe(before.phase);expect(after.ranks).toEqual(before.ranks);expect(after.relics).toEqual(before.relics);
  if(name==='upgrade') {
   await page.getByRole('button',{name:/성장 다시 뽑기/}).focus();await page.keyboard.press('Space');
   await expect.poll(async()=>(await snapshot(page)).rerollsUsed).toBe(before.rerollsUsed+1);
   expect((await snapshot(page)).ranks).toEqual(before.ranks);
   await page.locator('[data-upgrade]').first().focus();
  }
  await page.keyboard.press('Enter');
  expect((await snapshot(page)).phase).toBe('playing');
 }
});

test.describe('explicit touch breakthrough',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('a thumb tap activates a separate action with a reachable target',async({page})=>{
  await scenario(page,'burst-lane');
  const button=page.locator('#burst'),box=await button.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
  await expect(button).toBeInViewport({ratio:1});await expect(page.locator('#touch')).toBeVisible();
  const stick=await page.locator('#touch').boundingBox();expect(stick.x+stick.width).toBeLessThan(box.x);
  await button.tap();await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(1);
  await expect.poll(async()=>(await snapshot(page)).kills).toBe(3);
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
 test(`a deliberate breakthrough stops an ordinary preparation at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'interrupt-giant');
  const before=await snapshot(page);expect(before.slams).toHaveLength(1);expect(before.burst.interrupts).toBe(0);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await page.locator('#burst').click();await expect.poll(async()=>(await snapshot(page)).burst.interrupts).toBe(1);
  await expect(page.locator('#notice')).toContainText('공격 끊음');
  const hit=await snapshot(page);expect(hit.slams).toHaveLength(0);expect(hit.kills).toBe(0);expect(hit.xp).toBe(0);expect(hit.burst.uses).toBe(1);
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  const paused=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(paused.time);
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}])for(const character of ['ash','ember','grove']) {
 test(`manual signature ${character} holds charge and accepts a distinct action at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,`manual-${character}`);
  const skill=page.locator('#release-signature');await expect(skill).toBeEnabled();
  expect(await skill.getAttribute('data-weapon')).toBeNull();
  await expect(page.locator(`[data-weapon="${character==='ash'?'sword':character==='ember'?'ember':'orbit'}"]`)).toHaveCount(1);
  const held=await snapshot(page);await page.waitForTimeout(120);
  expect((await snapshot(page)).signature.activations).toBe(0);
  await expect(page.locator('#coach')).toContainText('고유기 충전 완료');
  if(character==='ember')await expect(skill).toHaveAttribute('title',/발사각만 보정.*발사 뒤 직진/);
  const box=await skill.boundingBox(),burst=await page.locator('#burst').boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y+box.height<=burst.y || box.x+box.width<=burst.x).toBe(true);
  await expect(skill).toBeInViewport({ratio:1});
  if(viewport.width===1280)await page.keyboard.press('e');else await skill.click();
  await expect.poll(async()=>(await snapshot(page)).signature.activations).toBe(1);
  expect((await snapshot(page)).burst.uses).toBe(held.burst.uses);
  if(character==='grove')expect((await snapshot(page)).signature.guard).toBe(20);
  else await expect.poll(async()=>(await snapshot(page)).damageDealt[character==='ash'?'sword':'ember']).toBeGreaterThan(0);
  await page.keyboard.press('Escape');const paused=await snapshot(page);
  await page.keyboard.press('e');await page.waitForTimeout(80);
  expect((await snapshot(page)).signature).toEqual(paused.signature);expect((await snapshot(page)).time).toBe(paused.time);
  expect(await overflow(page)).toEqual({x:0,y:0});
  await page.screenshot({path:`test-results/captures/manual-signature-${character}-${viewport.width}.png`});
 });
}

test.describe('manual signature touch input',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('the signature thumb target fires independently of movement and breakthrough',async({page})=>{
  await scenario(page,'manual-ember');const skill=page.locator('#release-signature');
  const stick=await page.locator('#touch').boundingBox(),box=await skill.boundingBox();
  expect(stick.x+stick.width).toBeLessThan(box.x);
  await skill.tap();await expect.poll(async()=>(await snapshot(page)).signature.activations).toBe(1);
  expect((await snapshot(page)).burst.uses).toBe(0);await expect(skill).toBeDisabled();
  await page.keyboard.press('Escape');
 });
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`a real support-weapon kill readies held guardian power at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'guardian-kills');
  await expect(page.locator('#release-signature')).toHaveAttribute('title',/적 처치/);
  await expect.poll(async()=>(await snapshot(page)).kills).toBe(1);
  await expect(page.locator('#release-signature')).toBeEnabled();
  const ready=await snapshot(page);expect(ready.damageDealt.sword).toBeGreaterThan(0);expect(ready.damageDealt.orbit).toBe(0);
  expect(ready.signature.activations).toBe(0);expect(ready.xp).toBe(0);
  await page.locator('#release-signature').click();
  await expect.poll(async()=>(await snapshot(page)).signature.activations).toBe(1);
  expect((await snapshot(page)).signature.guard).toBe(20);
  await page.keyboard.press('Escape');const paused=await snapshot(page);await page.waitForTimeout(80);
  expect((await snapshot(page)).signature).toEqual(paused.signature);
  expect(await overflow(page)).toEqual({x:0,y:0});
 });
}
