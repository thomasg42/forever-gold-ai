// Run against a local build only. No third-party widgets, calls or leads.
import assert from 'node:assert/strict';
import {loadPlaywright} from './dev-deps.mjs';
import {mkdirSync} from 'node:fs';
const out=process.argv[2];
if(out) mkdirSync(out,{recursive:true});
const {chromium}=loadPlaywright();
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const [width,height,mode='normal'] of [[390,844],[320,568],[430,932],[768,1024],[844,390],[390,844,'fallback'],[390,844,'reduce'],[900,768],[1440,900],[1470,835]]){
    const key=width+'x'+height+'-'+mode;
    const page=await browser.newPage({viewport:{width,height},isMobile:width<900,hasTouch:width<900,reducedMotion:mode==='reduce'?'reduce':'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const base='http://127.0.0.1:'+(Number(process.env.PORT)||4182)+'/';
    await page.route('**/*',async r=>{
      const url=r.request().url();
      if(!url.startsWith(base)||r.request().method()!=='GET')return r.abort();
      if(mode==='fallback'&&/site\.(css|js)/.test(url)){
        const res=await r.fetch();
        return r.fulfill({response:res,body:(await res.text()).replaceAll('animation-timeline:','no-timeline:')});
      }
      return r.continue();
    });
    await page.goto(base);
    await page.waitForFunction(()=>window.__fgaiReady);
    if(mode!=='reduce')await page.waitForSelector('.valley-ready');
    const scroll=async y=>{await page.evaluate(top=>scrollTo({top,behavior:'instant'}),y);await page.waitForTimeout(185);};
    const shot=async name=>{if(out)await page.screenshot({path:out+'/'+key+'-'+name+'.jpg',quality:88});};
    const scale=()=>page.locator('.hero-layer').nth(3).evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).a);
    const phone=width<900;
    await scroll(0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),key+' overflow');
    const tel=page.locator('.header-phone');
    assert.equal(await tel.getAttribute('href'),'tel:+14066986693');
    assert.ok((await tel.boundingBox()).height>=48);
    await shot('opening');
    if(phone&&mode!=='reduce'){
      assert.equal(await page.locator('[data-svc].is-on').count(),0);
      const session=await page.context().newCDPSession(page);
      for(const f of [.88,.68,.48,.23]){
        await session.send('Input.dispatchTouchEvent',{type:f===.88?'touchStart':'touchMove',touchPoints:[{x:width/2,y:height*f}]});
      }
      await page.waitForTimeout(160);
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.ok(await scale()>1.02,key+' flick');
      await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.5});
      await session.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
      let previous=0;
      for(const i of [0,1,2,3,4]){
        await scroll(height*(.36+.44*i));
        const s=await scale();
        assert.ok(s>previous,key+' stalled');
        previous=s;
        const active=page.locator('[data-svc].is-on');
        assert.equal(await active.getAttribute('data-svc'),String(i));
        const box=await active.boundingBox();
        assert.ok(box.y>=72&&box.y+box.height<=height-64,key+' service '+i);
        if(i===2||i===4)await shot('service'+i);
      }
      await scroll(0);
      assert.equal(await scale(),1);
      const gem=page.locator('.hero-gem');
      const [top,span]=await gem.evaluate(el=>[el.parentElement.getBoundingClientRect().top-73,el.parentElement.offsetHeight-el.offsetHeight]);
      assert.ok(span>height*2,key+' gem skipped');
      for(const lit of [0,1,2,3,4,5,6,3,0]){
        await scroll(top+span*(lit+.4)*.8/6);
        assert.ok(Math.abs((await gem.boundingBox()).y-73)<2,key+' gem pin');
        assert.equal(await page.locator('[data-facet].is-on').count(),lit);
        assert.equal(await page.locator('[data-chip].is-on').count(),lit);
        if(lit===3||lit===6)await shot('gem'+lit);
      }
      for(const [i,scene] of (await page.locator('.story-scene,.has-clip').all()).entries()){
        const [y,travel]=await scene.evaluate(e=>[scrollY+e.getBoundingClientRect().top-73,e.offsetHeight-e.firstElementChild.offsetHeight]);
        if(i<4)assert.ok(travel>=height*(i===0?1.39:1.04),key+' missing photo hold '+i);
        if(i===0){
          await scroll(y+10);
          for(const f of [.86,.63,.41,.22])await session.send('Input.dispatchTouchEvent',{type:f===.86?'touchStart':'touchMove',touchPoints:[{x:width/2,y:height*f}]});
          await page.waitForTimeout(120);
          await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          assert.ok(Math.abs((await scene.locator('.story-media').boundingBox()).y-73)<2,key+' truck released');
        }
        await scroll(y+travel*.5);
        if(travel>1)assert.ok(Math.abs((await scene.locator('.story-media,.clip-stage').first().boundingBox()).y-73)<2,key+' sticky '+i);
        if(i<4)await shot('story'+i);
        if(i>=4&&width===390&&mode==='normal'){
          const video=scene.locator('video');
          const times=[];
          for(const fraction of [.1,.82,.1]){
            await scroll(y+Math.max(travel,180)*fraction);
            await page.waitForTimeout(150);
            times.push(await video.evaluate(v=>v.currentTime));
          }
          assert.ok(times[1]>times[0]+.15&&Math.abs(times[0]-times[2])<.1,'Video seek '+i+' '+times);
          console.log('clip',i-3,times);
        }
      }
      await scroll(0);
      await page.locator('.nav-toggle').tap();
      await page.locator('.nav-toggle').tap();
      await page.setViewportSize({width:1024,height:768});
      await page.waitForTimeout(120);
      await page.setViewportSize({width,height});
      await page.waitForTimeout(180);
      assert.equal(await page.locator('[data-svc].is-on').count(),0);
    }else if(phone){
      assert.equal(await page.locator('.hero-services .is-on').count(),5);
      await scroll(200);
      assert.equal(await scale(),1);
    }else{
      await scroll(height*6);
      assert.ok(await scale()>1.05);
      assert.equal(await page.locator('[data-svc].is-on').count(),1);
    }
    assert.deepEqual(errors,[]);
    console.log(key,'passed');
    await page.close();
  }
} finally {await browser.close();}
