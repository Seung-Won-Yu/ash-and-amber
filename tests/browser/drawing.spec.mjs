// How the field is painted, and how much it costs.
import { test, expect, snapshot, scenario } from './stage.mjs';
import { BOSS } from '../../src/rules/boss.js';

test('a crowd stamps one crisp copy of each painting instead of shrinking it every frame',async({page})=>{
 await page.goto('/?qa');
 const result=await page.evaluate(async()=>{
  const {createShelf}=await import('/src/draw/shelf.js');
  const painting=document.createElement('canvas');painting.width=painting.height=120;
  const paint=painting.getContext('2d');for(let i=0;i<120;i+=12){paint.fillStyle=i%24?'#fff':'#a22';paint.fillRect(i,0,12,120);}
  const screen=document.createElement('canvas');screen.width=screen.height=200;const ctx=screen.getContext('2d',{willReadFrequently:true});
  let made=0;const create=document.createElement.bind(document);document.createElement=(...args)=>{made++;return create(...args);};
  const shelf=createShelf();shelf.fit(1);
  const look=(x,y,lean=0,flip=1)=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,200,200);ctx.setTransform(flip,0,0,1,x,y);ctx.rotate(lean);
   shelf.stamp(ctx,painting,-20,-40,40,40);const after=ctx.getTransform();
   return {pixels:[...ctx.getImageData(Math.round(x)-20,Math.round(y)-40,40,40).data].join(),kept:Math.hypot(after.e-x,after.f-y)<1e-3&&ctx.imageSmoothingEnabled};};
  try{
   const whole=look(100,100),between=look(100.4,99.7),many=Array.from({length:60},(_,i)=>look(60+i*.37,90));const standing=made;
   const mirrored=look(100,100,0,-1);look(100,100,.05);look(100,100,-.04);const leaning=made;
   shelf.fit(1);look(100,100);const same=made;shelf.fit(1.5);look(100,100);
   return {same:whole.pixels===between.pixels,kept:[whole,between,mirrored,...many].every(v=>v.kept),painted:/[1-9]/.test(mirrored.pixels),standing,leaning,again:same,resized:made};
  }finally{document.createElement=create;}
 });
 // One copy for standing, one twice the size for leaning, and new ones only for a new window size.
 expect(result).toEqual({same:true,kept:true,painted:true,standing:1,leaning:2,again:2,resized:3});
});

test('a mark every enemy wears is painted once and lands on whole pixels',async({page})=>{
 await page.goto('/?qa');
 const result=await page.evaluate(async()=>{
  const {createShelf}=await import('/src/draw/shelf.js');
  const screen=document.createElement('canvas');screen.width=screen.height=120;const ctx=screen.getContext('2d',{willReadFrequently:true});
  let painted=0;const shelf=createShelf();shelf.fit(1);
  const at=(x,y,name='shadow')=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,120,120);ctx.setTransform(1,0,0,1,x,y);
   shelf.mark(ctx,name,0,0,20,10,ink=>{painted++;ink.fillStyle='#000';ink.beginPath();ink.ellipse(0,0,10,5,0,0,7);ink.fill();});
   const after=ctx.getTransform(),box=ctx.getImageData(Math.round(x)-12,Math.round(y)-7,24,14).data;
   return {middle:box[(7*24+12)*4+3],kept:Math.hypot(after.e-x,after.f-y)<1e-3};};
  const whole=at(60,60),many=Array.from({length:20},(_,i)=>at(40+i*.37,50)),once=painted;at(60,60,'ring');const named=painted;shelf.fit(2);at(60,60);
  return {kept:[whole,...many].every(m=>m.kept&&m.middle===255),once,named,resized:painted};
 });
 expect(result).toEqual({kept:true,once:1,named:2,resized:3});
});

test('maximum rendered load keeps its budgets while landing combinations turn real rune heads',async({page},testInfo)=>{
 await scenario(page,'stress-expansion');
 const measurement=page.evaluate(()=>new Promise(resolve=>{
  const frames=[];let start=0,last=0;
  const sample=now=>{if(!start)start=now;if(last)frames.push(now-last);last=now;
   if(now-start<12000){requestAnimationFrame(sample);return;}
   frames.sort((a,b)=>a-b);resolve({frames:frames.length,p95:frames[Math.floor(frames.length*.95)]});};
  requestAnimationFrame(sample);
 }));
 await page.keyboard.press('Space');
 await expect.poll(async()=>(await snapshot(page)).landingCombo.orbitAngle,{intervals:[20]}).toBeGreaterThan(0);
 await page.waitForTimeout(4300);await page.keyboard.press('Space');
 await page.waitForTimeout(4300);await page.keyboard.press('Space');
 const timing=await measurement,s=await snapshot(page);
 console.log('landing combination stress',JSON.stringify({timing,burstUses:s.burst.uses}));
 await testInfo.attach('landing-combo-timing.json',{body:JSON.stringify({timing,burstUses:s.burst.uses}),contentType:'application/json'});
 expect(s.burst.uses).toBeGreaterThanOrEqual(2);expect(s.enemies).toBe(160);expect(s.shots).toBeLessThanOrEqual(80);
 expect(s.gems).toBeLessThanOrEqual(240);expect(s.remnants).toBeLessThanOrEqual(32);expect(s.phase).toBe('playing');
 expect(timing.p95).toBeLessThanOrEqual(50+1e-6);
});

test.describe('rendered combat priorities',()=>{
  test.use({deviceScaleFactor:2});
  test('a wide sword strike reaches through the crowd while leaving the sector mostly open',async({page})=>{
    const result=await page.evaluate(async()=>{
      const {createRenderer,createArt}=await import('/src/draw/render.js'),{createGame}=await import('/src/rules/game.js');
      const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px';document.body.append(canvas);
      const renderer=createRenderer(canvas,await createArt('/').rest()),g=createGame(42);g.phase='paused';
      const ctx=canvas.getContext('2d',{willReadFrequently:true});renderer.render(g);const beforePixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      g.effects=[{kind:'slash',x:0,y:0,angle:0,range:240,halfAngle:2.15,branch:'sweep',empowered:true,life:.22,age:.06}];
      const before=JSON.stringify(g),{scale}=renderer.render(g),after=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let radius=0,count=0;const ratio=canvas.width/800;
      for(let i=0;i<after.length;i+=4)if(Math.abs(after[i]-beforePixels[i])+Math.abs(after[i+1]-beforePixels[i+1])+Math.abs(after[i+2]-beforePixels[i+2])>8){
        count++;const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
        radius=Math.max(radius,Math.hypot((x-canvas.width/2)/ratio/scale,(y-canvas.height*.53)/ratio/scale+28));
      }
      canvas.remove();return {radius,count,coverage:count/(ratio*scale)**2/(Math.PI*240**2),unchanged:before===JSON.stringify(g)};
    });
    expect(result.count).toBeGreaterThan(30);expect(result.radius).toBeGreaterThan(170);expect(result.radius).toBeLessThan(242);
    expect(result.coverage).toBeLessThan(.15);expect(result.unchanged).toBe(true);
  });
  test('authored poses decode, keep planted feet and give a distinct leap and grounded death',async({page})=>{
    const result=await page.evaluate(async()=>{
      const {createArt}=await import('/src/draw/render.js');
      const arrived=[],art=await createArt('/',key=>arrived.push(key)).rest(),draw=art.actor;
      const canvas=document.createElement('canvas');canvas.width=400;canvas.height=300;const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const capture=(key,index,flip=false,flash=false)=>{
        ctx.clearRect(0,0,400,300);draw(ctx,key,index,200,250,{flip,flash});
        const data=ctx.getImageData(0,0,400,300).data;let hash=0,bottom=0,top=300,left=400,right=0,light=0,count=0;
        for(let y=0;y<300;y++)for(let x=0;x<400;x++){const p=(y*400+x)*4;if(data[p+3]<128)continue;
          hash=(Math.imul(hash,31)+data[p]+data[p+1]*3+data[p+2]*7)>>>0;light+=data[p]+data[p+1]+data[p+2];count++;bottom=Math.max(bottom,y);top=Math.min(top,y);left=Math.min(left,x);right=Math.max(right,x);}
        return {hash,bottom,top,left,right,light:light/count};
      };
      let allocations=0;const create=document.createElement.bind(document);
      document.createElement=(...args)=>{allocations++;return create(...args);};
      try {
        for(const key of Object.keys(art.motion))for(let index=0;index<24;index++) {
          if(key==='ash'&&[12,13].includes(index))continue;
          draw(ctx,key,index,200,250,{flash:true});
        }
      } finally { document.createElement=create; }
      return {arrived,allocations,cacheBytes:draw.cacheBytes(),actors:Object.keys(art.motion).map(key=>({key,walk:Array.from({length:key==='boss'?4:8},(_,i)=>capture(key,i)),death:capture(key,23),ready:capture(key,0),flip:capture(key,0,true),hit:capture(key,0,false,true)})),leap:capture('hound',12)};
    });
    expect(result.arrived).toEqual(['ground','props','mushroom','hound','giant','ash','ember','grove','boss']);
    expect(result.allocations,'all pose canvases are ready before combat').toBe(0);
    expect(result.cacheBytes,'all six actors fit the retained RGBA pose budget').toBeLessThan(50*1024**2);
    console.log('authored pose cache MiB',(result.cacheBytes/1024**2).toFixed(2));
    for(const actor of result.actors){
      expect(new Set(actor.walk.map(p=>p.hash)).size,actor.key).toBeGreaterThanOrEqual(actor.key==='boss'?4:6);
      expect(Math.max(...actor.walk.map(p=>p.bottom))-Math.min(...actor.walk.map(p=>p.bottom)),actor.key).toBeLessThanOrEqual(2);
      expect(actor.death.bottom-actor.death.top,actor.key).toBeLessThan(actor.ready.bottom-actor.ready.top);
      expect(Math.abs(actor.ready.left+actor.flip.right-399),actor.key).toBeLessThanOrEqual(1);
      expect(actor.hit.light,actor.key).toBeGreaterThan(actor.ready.light+20);
      expect([actor.hit.left,actor.hit.right,actor.hit.top,actor.hit.bottom],actor.key).toEqual([actor.ready.left,actor.ready.right,actor.ready.top,actor.ready.bottom]);
      expect(actor.death.left).toBeGreaterThan(80);expect(actor.death.right).toBeLessThan(320);
    }
    expect(result.leap.bottom).toBeLessThan(247);
  });
  for(const viewport of [{width:1280,height:720},{width:320,height:740}]){
    test(`player body survives front-row enemies and friendly effects at ${viewport.width}px`,async({page})=>{
      await page.setViewportSize(viewport);
      const result=await page.evaluate(async()=>{
        const {createRenderer,createArt}=await import('/src/draw/render.js');
        const {createGame,spawnEnemy}=await import('/src/rules/game.js');
        const canvas=document.createElement('canvas');canvas.style.cssText=`width:${innerWidth}px;height:${innerHeight}px;position:absolute;left:0;top:0`;
        document.body.append(canvas);const renderer=createRenderer(canvas,await createArt('/').rest());
        const g=createGame(42);g.phase='paused';g.player.invincible=0;
        const capture=()=>{const {scale}=renderer.render(g);const dpr=canvas.width/innerWidth;
          return [...canvas.getContext('2d').getImageData(Math.round(canvas.width/2),Math.round(canvas.height*.53-65*scale*dpr),4,4).data];};
        const clear=capture();const e=spawnEnemy(g,2,false,{x:0,y:12});e.speed=0;
        g.effects.push({kind:'ember-burst',x:0,y:-65,range:90,age:.1,life:.4});
        const before=JSON.stringify(g),overlap=capture();canvas.remove();
        return {clear,overlap,unchanged:before===JSON.stringify(g)};
      });
      expect(result.overlap).toEqual(result.clear);expect(result.unchanged).toBe(true);
    });
    test(`area and boss danger edges remain above occluding actors and effects at ${viewport.width}px`,async({page})=>{
      await page.setViewportSize(viewport);
      const checks=await page.evaluate(async()=>{
        const {createRenderer,createArt}=await import('/src/draw/render.js');
        const {createGame,spawnEnemy,spawnBoss,spawnChampion,SLAM}=await import('/src/rules/game.js');
        const {CHAMPION_SPORE}=await import('/src/rules/champions.js');
        const {GIANT,SPORE}=await import('/src/rules/enemies.js');const {BOSS}=await import('/src/rules/boss.js');
        const canvas=document.createElement('canvas');canvas.style.cssText=`width:${innerWidth}px;height:${innerHeight}px;position:absolute;left:0;top:0`;
        document.body.append(canvas);const renderer=createRenderer(canvas,await createArt('/').rest()),ctx=canvas.getContext('2d'),checks=[];
        for(const kind of ['giant','elite','spore','royal-spore','charge','thorns']){
          const g=createGame(42);g.phase='paused';g.player.invincible=0;let point;
          if(kind==='giant'||kind==='elite'){
            const rule=kind==='elite'?SLAM:GIANT,e=spawnEnemy(g,2,kind==='elite',{x:-140,y:-90});
            e.slam={x:0,y:0,age:rule.windup*.65,hit:false};point={x:rule.radius,y:0};
          }else if(kind==='spore'||kind==='royal-spore'){const rule=kind==='spore'?SPORE:CHAMPION_SPORE;g.spores=[{x:90,y:0,age:rule.windup*.65,royal:kind==='royal-spore'}];point={x:90+rule.radius,y:0};}
          else{
            const boss=spawnBoss(g);Object.assign(boss,{x:-200,y:-150,entrance:0,pattern:{kind,x:0,y:0,angle:0,age:BOSS.windup*.65}});
            point={x:100,y:kind==='charge'?BOSS.chargeWidth/2:0};
          }
          const patch=()=>{const {scale}=renderer.render(g),dpr=canvas.width/innerWidth;
            return [...ctx.getImageData(Math.round(canvas.width/2+point.x*scale*dpr)-4,Math.round(canvas.height*.53+point.y*scale*dpr)-4,9,9).data];};
          const clear=patch();let brightest=0;
          for(let i=0;i<clear.length;i+=4)if(clear[i]+clear[i+1]+clear[i+2]>clear[brightest]+clear[brightest+1]+clear[brightest+2])brightest=i;
          const e=spawnEnemy(g,2,false,{x:point.x,y:point.y+20});e.speed=0;
          g.effects.push({kind:'ember-burst',...point,range:90,age:.1,life:.4});
          const before=JSON.stringify(g),overlap=patch();
          checks.push({kind,error:Math.max(...[0,1,2].map(c=>Math.abs(clear[brightest+c]-overlap[brightest+c]))),unchanged:before===JSON.stringify(g)});
        }
        canvas.remove();return checks;
      });
      for(const check of checks){expect(check.error,check.kind).toBeLessThanOrEqual(3);expect(check.unchanged,check.kind).toBe(true);}
    });
  }
  test('number clutter stays bounded after clearing a crowd and keeps small hit groups intact',async({page})=>{
    const result=await page.evaluate(async()=>{
      const {createRenderer,createArt}=await import('/src/draw/render.js');const {createGame,spawnEnemy}=await import('/src/rules/game.js');
      const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px;position:absolute;left:0;top:0';document.body.append(canvas);
      const renderer=createRenderer(canvas,await createArt('/').rest()),ctx=canvas.getContext('2d'),draw=ctx.fillText.bind(ctx);let numbers=[];
      ctx.fillText=(text,...args)=>{if(/^\d+$/.test(String(text)))numbers.push(Number(text));return draw(text,...args);};
      const g=createGame(42);g.phase='paused';
      for(let i=0;i<20;i++)g.effects.push({kind:'damage',x:i*4,y:0,text:i+1,tone:'#ffe0a0',age:.1,life:.55});
      renderer.render(g);const sparse=[...numbers];numbers=[];
      for(let i=0;i<12;i++)spawnEnemy(g,0,false,{x:i*3,y:80});
      const before=JSON.stringify(g);renderer.render(g);const crowded=[...numbers],unchanged=before===JSON.stringify(g);
      g.enemies=[];numbers=[];renderer.render(g);const restored=[...numbers];
      g.effects=g.effects.slice(0,3);numbers=[];renderer.render(g);const few=[...numbers];
      canvas.remove();return {sparse,crowded,restored,few,unchanged};
    });
    expect(result.sparse).toEqual([1,2,3,4,5,6,7,8]);expect(result.crowded).toEqual(result.sparse);
    expect(result.restored).toEqual(result.sparse);expect(result.unchanged).toBe(true);
    expect(result.few).toEqual([1,2,3]);
  });
});

test('all companion atlases render in combat and defeat presentation freezes simulation',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [id,weapon] of [['ash','sword'],['ember','ember'],['grove','orbit']]){
    await scenario(page,`character-${id}`);
    await expect.poll(async()=>(await snapshot(page)).damageDealt[weapon]).toBeGreaterThan(0);
    await page.screenshot({path:`test-results/captures/hero-${id}-combat.png`,animations:'disabled'});
  }
  await scenario(page,'defeat');
  await expect(page.locator('#overlay')).toBeHidden();
  const ended=await snapshot(page);
  await expect(page.getByRole('heading',{name:'잠시 쓰러졌을 뿐'})).toBeVisible();
  expect((await snapshot(page)).time).toBe(ended.time);
  expect(errors).toEqual([]);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
test(`late-game entity caps remain stable under a sustained rendered load at ${viewport.width}px`,async({page},testInfo)=>{
  await page.setViewportSize(viewport);await scenario(page,'stress-expansion');
  const timing=await page.evaluate(()=>new Promise(resolve=>{
    const frames=[];let begin=0,last=0;
    function sample(now){if(!begin)begin=now;if(last)frames.push(now-last);last=now;if(now-begin<12000){requestAnimationFrame(sample);return;}frames.sort((a,b)=>a-b);resolve({frames:frames.length,elapsed:now-begin,p50:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)],over50:frames.filter(n=>n>50).length});}
    requestAnimationFrame(sample);
  }));
  const state=await snapshot(page);
  await testInfo.attach('frame-timing.json',{body:JSON.stringify({timing,state:{time:state.time,enemies:state.enemies,gems:state.gems,shots:state.shots}}),contentType:'application/json'});
  console.log('survivor stress timing',JSON.stringify({viewport,...timing}));
  expect(state.enemies).toBe(160);expect(state.gems).toBeLessThanOrEqual(240);expect(state.shots).toBeLessThanOrEqual(80);expect(state.remnants).toBeLessThanOrEqual(32);
  expect(state.phase).toBe('playing');expect(state.time).toBeGreaterThan(250);
  // Match over50: the budget includes 50ms; allow only timestamp roundoff.
  expect(timing.p95).toBeLessThanOrEqual(50 + 1e-6);
  await page.screenshot({path:`test-results/captures/stress-${viewport.width}.png`,animations:'disabled'});
  await page.getByRole('button',{name:'일시정지',exact:true}).click();await expect(page.getByRole('button',{name:'전투 계속하기'})).toBeVisible();
});

}

test('dense combat retains hero and telegraph silhouettes with reduced motion and grayscale',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
  await scenario(page,'stress-expansion');await page.waitForTimeout(1500);
  await page.screenshot({path:'test-results/captures/readability-color.png',animations:'disabled'});
  await page.locator('#world').evaluate(canvas=>{canvas.style.filter='grayscale(1)';});
  await page.screenshot({path:'test-results/captures/readability-gray.png',animations:'disabled'});
  await page.locator('#world').evaluate(canvas=>{canvas.style.filter='';});
  await expect(page.locator('#boss-hud')).toBeVisible();
});

test('evolved attacks keep distinct flame cores and ornaments without simulation changes and freeze while paused', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  const result = await page.evaluate(async () => {
    const {createRenderer, createArt} = await import('/src/draw/render.js');
    const {createGame} = await import('/src/rules/game.js');
    const canvas = document.createElement('canvas'); canvas.style.cssText='width:800px;height:680px;position:absolute;left:0;top:0';
    document.body.append(canvas);
    // Repeated pixel reads must not switch Chrome's canvas between GPU and CPU rasterization.
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}), renderer=createRenderer(canvas, await createArt('/').rest());
    const results=[];
    for (const [key,family,kind] of [['dawn','sword','slash'],['comet','ember','ember-burst'],['comet','ember','projectile'],['lunar','orbit','lunar-pulse']]) {
      const game=createGame(42); game.phase='paused'; game.time=60; game.ranks[family]=3;
      game.effects=[{kind,x:130,y:80,range:60,angle:0,halfAngle:1.28,age:.06,life:.3,evolved:false}];
      // Lunar's pulse only exists after evolution; compare to the same scene without that pulse.
      if (key==='lunar') game.effects=[];
      if (kind==='projectile') {
        game.effects=[];
        game.shots=[{x:130,y:80,vx:290,vy:80,life:1,blast:true}];
      }
      const patch=()=>{const {scale}=renderer.render(game), dpr=canvas.width/800;
        const x=key==='dawn'?169:130, y=key==='lunar'?55:80;
        return [...ctx.getImageData(Math.round((400+x*scale)*dpr)-24,Math.round((680*.53+y*scale)*dpr)-24,48,48).data];};
      const basic=patch(); game.ranks[key]=1;
      game.effects=kind==='projectile'?[]:[{kind,x:130,y:80,range:60,angle:0,halfAngle:1.28,age:.06,life:.3,evolved:true}];
      const before=JSON.stringify(game), evolved=patch(), repeat=patch();
      results.push({key:`${key}:${kind}`, changed:evolved.some((v,i)=>v!==basic[i]), frozen:JSON.stringify(evolved)===JSON.stringify(repeat), pure:JSON.stringify(game)===before});
    }
    canvas.remove(); return results;
  });
  for (const row of result) { expect(row.changed,row.key).toBe(true); expect(row.frozen,row.key).toBe(true); expect(row.pure,row.key).toBe(true); }
});

test('the field stays sharp when the window moves to a denser display', async ({ page, context }) => {
  await scenario(page, 'combat');
  const width = () => page.evaluate(() => document.querySelector('#world').width / document.querySelector('#world').clientWidth);
  const { width: w, height: h } = page.viewportSize(), screen = await context.newCDPSession(page);
  for (const deviceScaleFactor of [1, 2]) {
    await screen.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor, mobile: false });
    await expect.poll(width).toBeCloseTo(deviceScaleFactor, 1);
  }
});
