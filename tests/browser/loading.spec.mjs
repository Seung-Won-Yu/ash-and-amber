// Leaving while paintings still arrive, and when they never do.
import { test, expect, snapshot, artReady, reload, scenario } from './stage.mjs';

test('failed art loading offers a recoverable reload instead of broken play',async({page})=>{
  await page.route('**/art/mushroom-v1.webp',route=>route.abort());
  await page.reload();
  await expect(page.getByRole('heading',{name:'숲을 불러오지 못했어요'})).toBeVisible();
  await page.unroute('**/art/mushroom-v1.webp');
  await page.getByRole('button',{name:'다시 불러오기'}).click();
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  // Pressed before the art is back, the departure waits and then leaves by itself.
  await expect.poll(async()=>(await snapshot(page)).phase,{timeout:15_000}).toBe('playing');
});

for (const heldImage of ['forest-ground-v1','hero-ash-motion-v1','hound-motion-v1','giant-motion-v1']) test(`departure waits for ${heldImage} without hiding the outpost`, async ({page}) => {
  let releaseGround;
  const held = new Promise(resolve => { releaseGround = resolve; });
  await page.route(`**/art/${heldImage}.webp`, async route => { await held; await route.continue(); });
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    await expect(page.locator('#start-game')).toHaveText(/숲에 들어가기/);
    await page.locator('#start-game').click();
    await expect(page.locator('#start-game')).toHaveText(/숲길을 여는 중 \d+%/);
    expect((await snapshot(page)).phase).toBe('ready');
  } finally { releaseGround(); }
  await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
  await page.evaluate(() => document.fonts.ready);
  // Engines serialize CSS family names with or without surrounding quotes.
  expect(await page.evaluate(() => [...document.fonts].some(font => font.family.replace(/^["']|["']$/g,'') === 'Ash Interface' && font.status === 'loaded'))).toBe(true);
});

for (const heldImage of ['hero-ember-motion-v1','ash-sovereign-motion-v1']) test(`a run leaves before ${heldImage} arrives and the painting joins it on the way`, async ({page}) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route(`**/art/${heldImage}.webp`, async route => { await held; await route.continue(); });
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    await page.locator('#start-game').click();
    await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
    expect(await page.evaluate(() => document.body.dataset.art)).toBeUndefined();
  } finally { release(); }
  await artReady(page);
  expect((await snapshot(page)).phase).toBe('playing');
});

test('a companion chosen before their painting arrives still leaves by one press', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, bestTime:90, totalKills:230})));
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/art/hero-ember-motion-v1.webp', async route => { await held; await route.continue(); });
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    await page.locator('[data-character="ember"]').click();
    await page.locator('#start-game').click();
    await expect(page.locator('#start-game')).toHaveText(/숲길을 여는 중 \d+%/);
    expect((await snapshot(page)).phase).toBe('ready');
  } finally { release(); }
  await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
  expect((await snapshot(page)).characterId).toBe('ember');
});

test('a departure waiting for a painting is called off by another companion, the settings or another window', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, bestTime:90, totalKills:230})));
  const gates = {};
  const hold = async name => { let open; const gate = new Promise(resolve => { open = resolve; }); gates[name] = open; await page.route(`**/art/${name}.webp`, async route => { await gate; await route.continue(); }); };
  const waiting = page.locator('#start-game[data-waiting]'), phase = async () => (await snapshot(page)).phase;
  await hold('hero-ember-motion-v1'); await hold('hero-grove-motion-v1');
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    // The companion who is here takes over: the button is an ordinary one again.
    await page.locator('[data-character="ember"]').click(); await page.locator('#start-game').click(); await expect(waiting).toBeVisible();
    await page.locator('[data-character="ash"]').click(); await expect(waiting).toHaveCount(0);
    // Looking away while it waits.
    await page.locator('[data-character="ember"]').click(); await page.locator('#start-game').click(); await expect(waiting).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await expect(waiting).toHaveCount(0);
    // Opening the settings, however late the painting then arrives.
    await page.locator('#start-game').click(); await expect(waiting).toBeVisible();
    await page.locator('[data-app-settings]').click(); await expect(waiting).toHaveCount(0);
    await page.keyboard.press('Escape'); await expect(page.locator('.app-settings')).toHaveCount(0);
  } finally { Object.values(gates).forEach(open => open()); }
  await artReady(page); expect(await phase()).toBe('ready');
  await page.locator('#start-game').click(); await expect.poll(phase).toBe('playing');
});

test('a painting that never comes neither ends a run nor holds back the others', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, bestTime:90, totalKills:230})));
  const asked = []; page.on('request', request => asked.push(request.url()));
  let lose; const lost = new Promise(resolve => { lose = resolve; });
  await page.route('**/art/hero-ember-motion-v1.webp', async route => { await lost; await route.abort(); });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-character="ember"]').click(); await page.locator('#start-game').click();
  await expect(page.locator('#start-game[data-waiting]')).toBeVisible();
  await page.locator('[data-character="ash"]').click(); await page.locator('#start-game').click();
  await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
  lose();
  await expect.poll(() => asked.some(url => url.includes('ash-sovereign-motion-v1'))).toBe(true);
  expect((await snapshot(page)).phase).toBe('playing'); await expect(page.locator('#retry')).toHaveCount(0);
});

test('a delayed portrait keeps the current stage and cannot undo a later companion choice',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:300})));
 await reload(page);
 await expect.poll(()=>page.locator('.camp-portrait').evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 const art=await page.locator('.camp-portrait').elementHandle();
 let held;
 await page.route('**/portrait-ember-v1.webp',route=>{held=route;});
 try {
  await page.locator('[data-character="ember"]').click();
  await expect.poll(()=>!!held).toBe(true);
  await expect(page.locator('[data-character="ember"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-character="ember"]')).toBeFocused();
  expect(await art.evaluate(el=>el===document.querySelector('.camp-portrait'))).toBe(true);
  await expect(page.locator('.camp-scene')).toHaveAttribute('data-loading','true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-character="grove"]').click();
  await expect(page.locator('.camp-portrait')).toHaveAttribute('src','/art/portrait-grove-v1.webp');
  expect(await page.locator('.camp-scene').evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  const response=page.waitForResponse('**/portrait-ember-v1.webp');
  await held.continue();held=null;await response;
  // Give the older response time to decode; it must not repaint the new choice.
  await page.waitForTimeout(300);
  await expect(page.locator('.camp-portrait')).toHaveAttribute('src','/art/portrait-grove-v1.webp');
  expect((await snapshot(page)).characterId).toBe('grove');
  await expect(page.locator('[data-character="grove"]')).toBeFocused();
 } finally {if(held)await held.abort();}
});

test('a failed large portrait falls back to the selected companion without blocking departure',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:300})));
 await reload(page);
 await page.route('**/portrait-grove-v1.webp',route=>route.abort());
 await page.locator('[data-character="grove"]').click();
 await expect(page.locator('.camp-fallback')).toBeVisible();
 expect(await page.locator('.camp-fallback').evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('companion-grove-v1.webp');
 await expect(page.locator('[data-character="grove"]')).toBeFocused();
 await page.locator('#start-game').click();
 const started=await snapshot(page);expect(started.phase).toBe('playing');expect(started.characterId).toBe('grove');expect(started.ranks.orbit).toBe(1);
});

test('departure takes the latest choice immediately while portrait loading cannot steal combat focus',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:300})));
 await reload(page);
 let held;
 await page.route('**/portrait-ember-v1.webp',route=>{held=route;});
 try {
  await page.locator('[data-character="ember"]').click();
  await expect.poll(()=>!!held).toBe(true);
  await page.evaluate(()=>document.querySelector('#start-game').click());
  const started=await snapshot(page);
  expect(started.phase).toBe('playing');expect(started.characterId).toBe('ember');expect(started.ranks.ember).toBe(1);expect(started.level).toBe(1);
  await held.continue();held=null;
  await page.waitForTimeout(300);
  expect(await page.locator('#overlay').evaluate(el=>el.contains(document.activeElement))).toBe(false);
  expect((await snapshot(page)).profile.runs).toBe(0);
 } finally {if(held)await held.abort();}
});

test('a visitor fetches only the companions they have met', async ({ page }) => {
  const fetched = []; page.on('request', request => { const art = request.url().match(/hero-(\w+)-motion/); if (art) fetched.push(art[1]); });
  await page.evaluate(() => localStorage.clear());
  await page.goto('/'); await artReady(page);
  expect(fetched).toEqual(['ash']);
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({ version: 1, runs: 1, bestTime: 90 })));
  fetched.length = 0; await reload(page);
  expect(fetched.sort()).toEqual(['ash', 'ember']);
});

test('two open tabs share one journey instead of overwriting each other', async ({ page, context }) => {
  const kept = target => target.evaluate(() => { const { runs, wins, vow } = JSON.parse(localStorage.getItem('ash-profile-v1')); return { runs, wins, vow }; });
  await page.locator('[data-preparation-tab="vow"]').click();
  await expect(page.locator('[data-vow="mist"]')).toBeDisabled();
  const other = await context.newPage(); await other.goto('/?qa'); await artReady(other);
  await other.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({ version: 1, runs: 9, wins: 2, bestTime: 300, totalKills: 2000 })));
  // The first tab was opened before those runs. It opens what they earned, and its own choice keeps them.
  await expect(page.locator('[data-vow="mist"]')).toBeEnabled();
  await page.locator('[data-vow="mist"]').click();
  expect(await kept(page)).toEqual({ runs: 9, wins: 2, vow: 'mist' });
  await other.close();
});
