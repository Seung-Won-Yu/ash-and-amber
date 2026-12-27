// Touch, keyboard, controller, vibration and sound.
import { test, expect, snapshot, artReady, reload, scenario } from './stage.mjs';

test.describe('touch viewports', () => {
test.use({ hasTouch: true });
for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 740, height: 360 }]) {
  test(`touch, HUD and upgrade layout at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: '숲에 들어가기' }).click();
    const stick = page.locator('#touch');
    const bounds = await stick.boundingBox();
    expect(bounds).not.toBeNull();
    await page.mouse.move(bounds.x + bounds.width * .8, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(25);
    await page.mouse.up();
    await page.waitForTimeout(100);
    const stopped = (await snapshot(page)).player.x;
    await page.waitForTimeout(100);
    expect((await snapshot(page)).player.x).toBe(stopped);
    for (const selector of ['.health-pocket', '.clock-pocket', '.hud-actions', '#weapons']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.x, selector).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, selector).toBeLessThanOrEqual(viewport.width);
    }
    await scenario(page, 'grown');
    await page.waitForTimeout(150);
    await page.screenshot({ path: `test-results/captures/combat-${viewport.width}.png`, animations: 'disabled' });
    await scenario(page, 'upgrade');
    await expect(page.locator('[data-upgrade]')).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('[data-upgrade]').last().scrollIntoViewIfNeeded();
    const card = await page.locator('[data-upgrade]').last().boundingBox();
    expect(card.x + card.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({ path: `test-results/captures/upgrade-${viewport.width}.png`, animations: 'disabled' });
    await page.locator('[data-upgrade]').last().click();
    expect((await snapshot(page)).phase).toBe('playing');
  });
}
});

test('touch cancellation clears movement and reduced motion keeps controls usable', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('/?qa', test.info().project.use.baseURL).href);
  await artReady(page);
  await page.getByRole('button', { name: '숲에 들어가기' }).tap();
  const session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 128, y: 750 }] });
  await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(10);
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  const x = (await snapshot(page)).player.x;
  await page.waitForTimeout(150);
  expect((await snapshot(page)).player.x).toBe(x);
  await page.getByRole('button', { name: '일시정지', exact: true }).tap();
  await expect(page.getByRole('button', { name: '전투 계속하기' })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test.describe('a phone that can shake', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  test('the vibration setting appears there and silences the knock', async ({page}) => {
    await page.evaluate(() => { window.knocks = []; Object.defineProperty(navigator, 'vibrate', {configurable: true, value: pattern => { window.knocks.push(pattern); return true; }}); });
    const hurt = () => page.evaluate(() => window.__ASH_QA__.scenario('character-ash')).then(() => page.locator('#burst').dispatchEvent('pointerdown'));
    await page.evaluate(() => { document.body.dataset.input = 'touch'; });
    await hurt(); await expect.poll(() => page.evaluate(() => window.knocks.length)).toBeGreaterThan(0);
    await page.locator('#pause').click(); await page.getByRole('tab', {name: '화면·소리'}).click();
    const box = page.locator('[data-preference="haptics"]'); await expect(box).toBeChecked(); await box.uncheck();
    await page.evaluate(() => { window.knocks = []; });
    await hurt(); await page.waitForTimeout(400); expect(await page.evaluate(() => window.knocks.length)).toBe(0);
  });
});

test('audio starts from a gesture, plays caster cues, and suspends on mute and pause',async({page})=>{
  expect((await snapshot(page)).audio).toBe('uninitialized');
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('running');
  await scenario(page,'character-ember');
  await expect.poll(async()=>(await snapshot(page)).damageDealt.ember).toBeGreaterThan(0);
  await page.getByRole('button',{name:'소리 끄기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('suspended');
  await page.getByRole('button',{name:'소리 켜기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('running');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('suspended');
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('running');
});

test('pause tabs are keyboard operable and sound reports unavailable persistence',async({page})=>{
 await page.addInitScript(()=>{ const original=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k==='ash-sound')throw new Error('storage unavailable');return original.call(this,k,v); }; });
 await reload(page); await page.locator('#start-game').click(); await page.keyboard.press('Escape');
 await page.locator('[data-pause-tab="equipment"]').focus(); await page.keyboard.press('ArrowRight');
 await expect(page.locator('[data-pause-tab="settings"]')).toBeFocused();
 await expect(page.locator('#pause-settings')).toBeVisible(); await expect(page.locator('#pause-equipment')).toBeHidden();
 const before=await snapshot(page);
 await page.locator('[data-preference="sound"]').uncheck();
 await expect(page.locator('[data-preference-status]')).toContainText('브라우저 저장은 사용할 수 없어요');
 await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','false');
 expect((await snapshot(page)).time).toBe(before.time); expect((await snapshot(page)).profile).toEqual(before.profile);
 await page.locator('[data-pause-tab="settings"]').press('Home');
 await expect(page.locator('#pause-equipment')).toBeVisible();
 await page.locator('#resume-game').click(); await page.locator('[data-inspect-weapon="sword"]').click();
 await expect(page.locator('[data-build-weapon="sword"]')).toBeFocused();
});

test('letter controls work while the keyboard is in Korean input mode',async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('playing');
  const from=(await snapshot(page)).player.x;
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ㅇ',code:'KeyD',bubbles:true})));
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(from+20);
  await page.evaluate(()=>{document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'ㅇ',code:'KeyD',bubbles:true}));document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Process',code:'KeyP',bubbles:true}));});
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('paused');
});

test('arrow keys move between growth cards in reading order',async({page})=>{
  await scenario(page,'recovery-choice');
  const cards=page.locator('#panel [data-upgrade]');await expect(cards.first()).toBeVisible();
  await cards.nth(0).focus();
  const [a,b]=[await cards.nth(0).boundingBox(),await cards.nth(1).boundingBox()],step=b.y>a.y+a.height/2?['ArrowDown','ArrowUp']:['ArrowRight','ArrowLeft'];
  await page.keyboard.press(step[0]);await expect(cards.nth(1)).toBeFocused();
  await page.keyboard.press(step[1]);await expect(cards.nth(0)).toBeFocused();
  expect((await snapshot(page)).phase).toBe('upgrade');
});

test('music and effects keep separate levels across a reload',async({page})=>{
  await page.locator('[data-app-settings]').click();
  const music=page.locator('[data-preference="music"]'),effects=page.locator('[data-preference="effects"]');
  await expect(music).toHaveValue('6');await expect(effects).toHaveValue('10');
  await music.focus();for(let i=0;i<6;i++)await page.keyboard.press('ArrowLeft');
  await effects.focus();await page.keyboard.press('ArrowLeft');
  await expect(music).toHaveAttribute('aria-valuetext','0%');
  expect((await snapshot(page)).preferences).toMatchObject({music:0,effects:9});
  await reload(page);expect((await snapshot(page)).preferences).toMatchObject({music:0,effects:9});
});

test('a controller departs, moves, breaks through and pauses',async({page})=>{
  await page.addInitScript(()=>{
    const pad={connected:true,mapping:'standard',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    window.__pad=pad;navigator.getGamepads=()=>[pad];
  });
  await reload(page);
  const press=async index=>{await page.evaluate(i=>{window.__pad.buttons[i].pressed=true;},index);await page.waitForTimeout(80);await page.evaluate(i=>{window.__pad.buttons[i].pressed=false;},index);await page.waitForTimeout(80);};
  await page.locator('#start-game').focus();await page.waitForTimeout(500);await press(0);
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('playing');
  const from=await snapshot(page);
  await page.evaluate(()=>{window.__pad.axes=[1,0,0,0];});
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(from.player.x+20);
  await press(0);await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(from.burst.uses+1);
  await expect(page.locator('body')).toHaveAttribute('data-input','pad');
  await page.evaluate(()=>{window.__pad.axes=[0,0,0,0];});await press(9);
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('paused');
  await page.locator('[data-pause-tab="settings"]').click();
  await page.locator('[data-preference="music"]').focus();
  await page.evaluate(()=>{window.__pad.axes=[-1,0,0,0];});await page.waitForTimeout(120);await page.evaluate(()=>{window.__pad.axes=[0,0,0,0];});
  await expect.poll(async()=>(await snapshot(page)).preferences.music).toBe(5);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('ash-preferences-v1')).music)).toBe(5);
  await press(9);await expect.poll(async()=>(await snapshot(page)).phase).toBe('playing');
});

test('a direction held from the fight does not move the choice when growth opens',async({page})=>{
  await scenario(page,'recovery-choice');
  const cards=page.locator('#panel [data-upgrade]');await expect(cards.first()).toBeVisible();await cards.nth(0).focus();
  // The key went down before this screen opened: only its repeats arrive here.
  await page.evaluate(()=>{for(let i=0;i<4;i++)document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',repeat:true,bubbles:true,cancelable:true}));});
  await expect(cards.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowRight');await expect(cards.nth(1)).toBeFocused();
});

test('a browser shortcut never walks the hero away', async ({ page }) => {
  await scenario(page, 'combat');
  const key = (type, code, name, more = {}) => page.evaluate(([type, init]) => document.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })), [type, { code, key: name, ...more }]);
  const walked = async () => { const from = (await snapshot(page)).player; await page.waitForTimeout(300); const to = (await snapshot(page)).player; return Math.hypot(to.x - from.x, to.y - from.y); };
  await key('keydown', 'KeyA', 'a', { metaKey: true }); expect(await walked()).toBeLessThan(1);
  // A Mac reports Command let go, but not the letter that was held under it.
  await key('keydown', 'KeyD', 'd'); expect(await walked()).toBeGreaterThan(10);
  await key('keyup', 'MetaLeft', 'Meta'); await page.waitForTimeout(80); expect(await walked()).toBeLessThan(1);
});
