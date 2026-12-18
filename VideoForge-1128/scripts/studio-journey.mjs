import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const origin='http://localhost:3091';
const out='.test-artifacts/experience';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
const page=await browser.newPage({viewport:{width:1455,height:739},reducedMotion:'reduce'});
page.setDefaultTimeout(5000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const click=name=>page.getByRole('button',{name,exact:true}).click();
const input=page.getByLabel('视频创意');
async function check(name){
 await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 if(name.startsWith('home-')||name.startsWith('library-')){
  assert.ok(await page.locator('.glass-dock').evaluate(el=>{
   const r=el.getBoundingClientRect();
   return r.bottom<=innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }),name+' navigation');
 }
 const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('.studio,.main-shell,.preview-panel,.composer,.sidebar,.composer-options,.project-list')).filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.clientWidth,el.scrollWidth]));
 assert.deepEqual(overflow,[],name+' '+JSON.stringify(overflow));
 await page.screenshot({path:out+'/'+name+'.png'});
}
try{
 await page.goto(origin+'/studio');
 await click('免费注册');
 for(const [name,val] of Object.entries({name:'设计验收',email:Date.now()+'@example.com',inviteCode:'kuma',password:'vf-test-journey-123'}))await page.locator('input[name='+name+']').fill(val);
 await page.locator('.auth-submit').click();
 await input.fill('给耳机做一支产品宣传片');
 await page.reload();await input.waitFor();
 assert.match(await input.inputValue(),/耳机/);
 await page.route('**/api/projects',r=>r.abort());
 await page.reload();
 await click('作品');
 await page.getByRole('button',{name:'重新加载'}).waitFor();
 assert.equal(await page.locator('.empty-projects').filter({hasText:'还没有作品'}).count(),0);
 await page.unroute('**/api/projects');
 await page.route('**/api/usage',r=>r.abort());
 await click('重新加载');
 await page.locator('.empty-projects').filter({hasText:'还没有作品'}).waitFor();
 await click('首页');
 await page.locator('.credits').filter({hasText:'积分暂不可用'}).waitFor();
 await page.unroute('**/api/usage');
 await page.locator('.credits').click();
 await page.locator('.credits .vf-count').waitFor();
 await page.getByText(/生成服务未配置/).waitFor();
 assert.ok(await page.locator('.generate-button').isDisabled());
 for(const [width,height] of [[320,680],[390,844],[844,390],[1024,768],[1455,739]]){
  await page.setViewportSize({width,height});
  await check('home-'+width);
 }
 await page.locator('.composer-options input[type=file]').setInputFiles('plugins/cocode-studio-ui/client/reel0.jpg');
 await page.locator('.vf-assets img').evaluate(i=>i.decode());
 await page.getByRole('separator').waitFor();
 await check('split');
 await click('创作参数');
 const src=page.getByLabel('素材来源链接');
 await src.fill('https://example.org/sample-a');
 await page.locator('.return-home').click();
 await click('打开预览工作台');await click('创作参数');
 assert.equal(await src.inputValue(),'');
 await page.locator('.return-home').click();
 await click('作品');
 await page.locator('.vf-cover').first().waitFor();
 await page.locator('.vf-actions button[title="收藏"]').click();await click('置顶');await click('列表视图');await click('网格视图');
 await click('复制项目');
 await page.locator('.topbar strong').filter({hasText:'副本'}).waitFor();
 await page.locator('.vf-assets img').evaluate(i=>i.decode());
 await page.locator('.return-home').click();await click('作品');
 await page.locator('.project-row').nth(1).waitFor();
 for(const [width,height] of [[1455,739],[844,390],[390,844],[320,680]]){
  await page.setViewportSize({width,height});await check('library-'+width);
 }
 await page.locator('.phase-filter').getByText('收藏').click();assert.equal(await page.locator('.project-row').count(),1);
 await page.locator('.project-item').first().click();
 await page.getByRole('tab',{name:'作品预览'}).click();await click('创作参数');
 assert.equal(await src.inputValue(),'https://example.org/sample-a');
 assert.deepEqual(errors,[]);
 console.log('Refresh, offline guard, aspect isolation, upload, copy, library and layout checks passed');
}finally{await browser.close()}
