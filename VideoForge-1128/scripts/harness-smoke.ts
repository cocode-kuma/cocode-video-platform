import {createServer} from 'node:http';
import {mkdir,mkdtemp,readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {DataStore} from '../plugins/cocode-data-store/index.js';
import {Director} from '../plugins/cocode-director/index.js';
import {readConfig} from '../shared/config.js';
import {fixtureBoard} from '../tests/fixtures.js';
import {createApp} from '../plugins/cocode-studio-ui/index.js';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {polishKnowledge} from '../plugins/cocode-director/prompt-polish.js';

const root=process.cwd(),out=resolve('.test-artifacts/harness-smoke');await mkdir(out,{recursive:true});
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="#254738"/><path d="M35 50h75v55q0 28-37 28t-38-28z" fill="#e3b981"/><path d="M110 59h10q20 0 20 18t-30 18" fill="none" stroke="#e3b981" stroke-width="9"/></svg>';
const html=`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:320px;height:180px;overflow:hidden;background:#193229;color:#f4e6cb;font:24px sans-serif}img{position:absolute;left:16px;top:44px;width:100px}h1{position:absolute;left:130px;top:45px;font-size:24px}canvas{position:absolute;left:130px;top:112px}</style></head><body><img src="assets/cup.png"><h1>COFFEE<br>灵感成片</h1><canvas width="160" height="50"></canvas><script src="runtime/gsap.min.js"></script><script>const ctx=document.querySelector('canvas').getContext('2d');const tl=gsap.timeline({paused:true}).to('img',{y:-6,duration:1}).to('img',{y:0,duration:1});window.render=t=>{tl.seek(t,false);ctx.clearRect(0,0,160,50);ctx.fillStyle='#f4c788';ctx.fillRect(0,14,30+t*50,8);};render(0);</script></body></html>`;
const board={...fixtureBoard,title:'播放器回归测试素材',scenes:[
  {...fixtureBoard.scenes[0],duration:1,narration:'',headline:'COFFEE',caption:'灵感成片'},
  {...fixtureBoard.scenes[1],title:'杯子落回原位',duration:1,narration:'',headline:'COFFEE',caption:'灵感成片'},
]};
const score={bpm:120,notes:[{beat:0,length:1,midi:60,gain:.12,voice:'bell'},{beat:2,length:1,midi:67,gain:.1,voice:'pad'}]};
const skillReads:[string,unknown][]=[];
const knowledge=polishKnowledge(readConfig(root));
for(const path of await knowledge.requiredSkills()){
  let offset=0;for(;;){skillReads.push(['read_skill',{path,offset,length:32000}]);const page=await knowledge.read(path,offset,32000);if(page.nextOffset===null)break;offset=page.nextOffset;}
}
const steps:[string,unknown][]=[
  ['inspect_environment',{}],['set_plan',{steps:[{title:'制作杯子和背景素材',status:'active'},{title:'编排并检查动作',status:'pending'},{title:'配乐并交付',status:'pending'}]}],
  ...skillReads,['write_file',{path:'assets/cup.svg',content:svg}],['process_image',{input:'assets/cup.svg',output:'assets/cup.png'}],
  ['write_file',{path:'index.html',content:html.replace('render(0);','window.render=()=>{throw Error("broken-motion-fixture")};')}],['set_project',{engine:'browser',entry:'index.html',duration:2,width:320,height:180,fps:12}],
  ['render_still',{at:.5,output:'previews/broken.png'}],['edit_file',{path:'index.html',before:'window.render=()=>{throw Error("broken-motion-fixture")};',after:'render(0);'}],
  ['render_still',{at:.5,output:'previews/keyframe.png'}],['inspect_artifact',{path:'previews/keyframe.png'}],['checkpoint_version',{label:'原始杯子'}],
  ['render_contact_sheet',{times:[1.75,.25,1.75]}],
  ['edit_file',{path:'index.html',before:"ctx.fillStyle='#f4c788'",after:"ctx.fillStyle='#fda56c'"}],['render_preview',{duration:1,scale:.5,output:'previews/motion.mp4'}],
  ['synthesize_music',{score,duration:2,output:'audio/music.wav'}],['set_audio',{cues:[],music:'audio/music.wav'}],
  ['export_video',{}],['review_video',{path:'exports/final.mp4'}],['set_plan',{steps:[{title:'制作杯子和背景素材',status:'done'},{title:'编排并检查动作',status:'done'},{title:'配乐并交付',status:'done'}]}],
  ['submit_delivery',{storyboard:board,summary:'独立 SVG、图像处理、GSAP/Canvas 动画和实际音乐已合成；已响应修改要求。'}],
];
const reviewSteps:[string,unknown][]=[
  ...skillReads,
  ['inspect_artifact',{path:'previews/review-source.mp4',at:.333}],
  ['edit_file',{path:'index.html',before:"ctx.fillStyle='#fda56c'",after:"ctx.fillStyle='#4cadff'"}],
  ['render_contact_sheet',{times:[.333,.75]}],
  ['export_video',{}],['review_video',{}],
  ['submit_delivery',{storyboard:board,summary:'已复核标记时间并调整进度线。'}],
];
let calls=0,reviews=0,sawSteering=false,sawDiagnostic=false,reviewCalls=0,sawReviewNote=false,revising=false;
const provider=createServer(async(req,res)=>{
  let body='';for await(const c of req)body+=c;const request=JSON.parse(body);
  if(request.response_format){reviews++;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({passed:true,issues:[],summary:'需求与代码一致，当前测试仅做代码评审。'})},finish_reason:'stop'}],usage:{prompt_tokens:50,completion_tokens:20,total_tokens:70}}));return;}
  if(request.messages.some((m:any)=>typeof m.content==='string'&&m.content.includes('暖橙色')))sawSteering=true;
  if(request.messages.some((m:any)=>m.role==='tool'&&m.content.includes('broken-motion-fixture')))sawDiagnostic=true;
  if (request.messages.some((m:any)=>typeof m.content==='string'&&m.content.includes('[0:00.333]')&&m.content.includes('时间点改稿验证'))) sawReviewNote=true;
  const step = revising ? reviewSteps[reviewCalls++] : steps[calls];
  if(!step){res.writeHead(400);res.end('Test fixture exhausted its expected tool sequence');return;}
  const [name,args]=step;
  const index=calls++;
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  res.write('data: '+JSON.stringify({choices:[{delta:{content:'我会继续当前工程，',reasoning_content:'private test reasoning'}}]})+'\n\n');
  res.end('data: '+JSON.stringify({choices:[{delta:{content:'完成这一步并观察结果。',tool_calls:[{index:0,id:'call-'+index,type:'function',function:{name,arguments:JSON.stringify(args)}}]},finish_reason:'tool_calls'}],usage:{prompt_tokens:50,completion_tokens:20,total_tokens:70}})+'\n\ndata: [DONE]\n\n');
}).listen(0,'127.0.0.1');await new Promise<void>(r=>provider.once('listening',r));
const testRoot=await mkdtemp(join(tmpdir(),'vf-harness-'));
const config={...readConfig(root),dataRoot:join(testRoot,'data'),logsRoot:join(testRoot,'logs'),creationMode:'harness' as const,baseUrl:'http://127.0.0.1:'+(provider.address() as {port:number}).port,
  apiKey:'test-only',visionBaseUrl:'',visionApiKey:'',visionModel:'',mailApiUrl:'',officialQuotaApiUrl:'',officialAccountsOnly:false,secure:false};
const store=new DataStore(config);await store.init();const director=new Director(store);
let web:ReturnType<ReturnType<typeof createApp>['listen']>|undefined;
try {
  const user=await store.register('harness-'+Date.now()+'@example.com','password-12345','Harness','kuma','192.0.2.92'),project=await store.createProject(user.id,'界面回归演示');
  const observations:any[]=[];director.subscribe(user.id,project.id,e=>observations.push(e));
  const job=await director.submit(user.id,project.id,{prompt:'制作两秒咖啡片，用 SVG 杯子、Canvas 和 GSAP，实际生成配乐。',duration:2,aspect:'16:9',style:'minimal',music:'generated'});
  await director.steer(user.id,project.id,'保留杯子和标题，把进度线换成暖橙色。');
  let finished;
  for(let i=0;i<600;i++){finished=await store.loadProject(user.id,project.id);if(['completed','failed'].includes(finished.renders.at(-1)!.status))break;await new Promise(r=>setTimeout(r,200));}
  const record=finished!.renders.at(-1)!;
  await writeFile(join(out,'events.json'),JSON.stringify(observations,null,2));await writeFile(join(out,'result.json'),JSON.stringify({render:record,calls,reviews,sawSteering,sawDiagnostic},null,2));
  if(record.status!=='completed')throw new Error(record.error+'\n'+JSON.stringify(observations.filter(e=>e.type==='tool'&&e.data.status==='error')));
  const errors=observations.filter(e=>e.type==='tool'&&e.data.status==='error');if(errors.length!==1||errors[0].data.name!=='render_still'||!sawDiagnostic||!record.qualityReport?.repairs)throw new Error('Expected runtime error and repair were not observed: '+JSON.stringify(errors));
  if(!sawSteering||!observations.some(e=>e.type==='message'&&e.data.streaming)||!observations.some(e=>e.type==='artifact'))throw new Error('Missing steering, streaming or artifact events');
  await copyFile(await store.artifact(user.id,project.id,record.video!),join(out,'final.mp4'));
  const sheet = finished!.messages.flatMap(m => m.attachments ?? []).find(a => a.label === '关键画面拼图');
  assert.ok(sheet, 'Missing rendered contact sheet');
  const originalWorkspace = join(await store.projectDir(user.id,project.id), 'renders', job.id, 'workspace');
  const sheetFile = join(originalWorkspace, sheet.path);
  const sheetBytes = await readFile(sheetFile);
  const tile = (left: number, top = 0) => sharp(sheetBytes).extract({left,top,width:312,height:175}).raw().toBuffer();
  assert.deepEqual(await tile(0), await tile(0,204), 'Repeated time produced different pixels');
  assert.notDeepEqual(await tile(0), await tile(312), 'Different times produced the same pixels');
  // Verify the actual frontend can display the final messages and artifact cards through authenticated routes.
  web=createApp(store,director).listen(0,'127.0.0.1');await new Promise<void>(r=>web!.once('listening',r));
  const origin='http://127.0.0.1:'+(web.address() as {port:number}).port;
  config.origin=origin;
  const browser=await chromium.launch({headless:true,executablePath:process.env.PRODUCER_HEADLESS_SHELL_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  try {
    const context=await browser.newContext({viewport:{width:1440,height:960}});await context.addCookies([{name:'cocode_session',value:await store.newSession(user.id),url:origin}]);
    const page=await context.newPage();await page.goto(origin+'/studio');
    const chatTab = page.getByRole('tab',{name:'创作对话'});
    const previewTab = page.getByRole('tab',{name:'作品预览'});
    await page.getByRole('button',{name:'打开预览工作台'}).click();
    await page.getByText('暂无成片',{exact:true}).waitFor();
    await page.getByRole('button',{name:'去创作'}).click();
    await page.getByRole('button',{name:'作品',exact:true}).click();
    await page.getByText('界面回归演示',{exact:true}).first().click();
    await page.locator('.completion-summary > summary').click();
    await page.getByRole('button',{name:/关键画面拼图.*查看画面/}).first().click();
    await page.getByRole('img',{name:'关键画面拼图'}).evaluate((image: HTMLImageElement)=>image.decode());
    await page.getByRole('button',{name:'关闭画面预览'}).click();
    await page.getByRole('button',{name:'预览成片',exact:false}).click();
    const modal = page.getByRole('dialog',{name:'成片预览'});
    await modal.getByRole('slider',{name:'播放位置'}).waitFor();
    await modal.getByRole('button',{name:'打开预览面板'}).click();
    const panel = page.locator('#workspace-preview');
    const slider = panel.getByRole('slider',{name:'播放位置'});
    await panel.locator('button[aria-label="下一帧"]:enabled').waitFor();
    assert.ok((await panel.locator('.review-video').boundingBox())!.width >= 730);
    assert.equal(await page.locator('#workspace-chat').isVisible(), false);
    await slider.press('Home');
    await panel.getByRole('button',{name:'下一帧'}).click();
    assert.equal(await slider.getAttribute('aria-valuetext'), '0:00.083');
    await panel.getByRole('button',{name:/杯子落回原位/}).click();
    await page.waitForFunction(()=>document.querySelector('#workspace-preview input[aria-label="播放位置"]')
      ?.getAttribute('aria-valuetext') === '0:01.000');
    assert.equal(await slider.getAttribute('aria-valuetext'), '0:01.000');
    await panel.getByRole('combobox',{name:'播放速度'}).selectOption('0.5');
    assert.equal(await panel.locator('video').evaluate((video: HTMLVideoElement)=>video.playbackRate), .5);
    await slider.press('Home');
    for(let f=0;f<4;f++)await panel.getByRole('button',{name:'下一帧'}).click();
    await panel.getByRole('button',{name:'标记此刻'}).click();
    await panel.getByRole('textbox',{name:'第 1 条改稿意见'}).fill('时间点改稿验证：进度线换成蓝色。');
    await panel.getByRole('button',{name:'创作参数'}).click();
    await panel.getByRole('button',{name:'视频预览'}).click();
    await panel.getByRole('button',{name:'跳到 0:00.333'}).click();
    assert.equal(await slider.getAttribute('aria-valuetext'), '0:00.333');
    await panel.getByText('创作简报',{exact:true}).click();
    assert.ok(await panel.getByText(board.concept,{exact:true}).isVisible());
    const video = panel.locator('video');
    await video.evaluate((element: HTMLVideoElement)=>element.play());
    await previewTab.press('ArrowLeft');
    assert.equal(await chatTab.getAttribute('aria-selected'),'true');
    assert.ok(await video.evaluate((element: HTMLVideoElement)=>element.paused));
    await page.locator('.composer textarea').fill('切换视图保留对话草稿');
    await chatTab.press('ArrowRight');
    assert.equal(await previewTab.getAttribute('aria-selected'),'true');
    await panel.getByRole('button',{name:'跳到 0:00.333'}).click();
    await page.screenshot({path:join(out,'workbench-demo-desktop.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await chatTab.click();
    assert.equal(await page.locator('.composer textarea').inputValue(), '切换视图保留对话草稿');
    await previewTab.click();
    assert.ok((await panel.locator('.review-video').boundingBox())!.width >= 310);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await panel.getByRole('textbox',{name:'第 1 条改稿意见'}).inputValue(),'时间点改稿验证：进度线换成蓝色。');
    await panel.getByRole('button',{name:'提交改稿'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:join(out,'workbench-demo-mobile.png'),fullPage:true});
    const hidden=await page.request.get(origin+`/api/projects/${project.id}/jobs/${job.id}/artifact?path=.harness/checkpoint.json`);if(hidden.status()!==404)throw new Error('Private checkpoint exposed');
    const zip=await page.request.get(origin+`/api/projects/${project.id}/jobs/${job.id}/source`);if(zip.status()!==200)throw new Error('Source archive route failed');
    await writeFile(join(out,'source.zip'),await zip.body());
    const response = page.waitForResponse(r=>r.url().endsWith('/video-review') && r.request().method()==='POST');
    revising=true;
    await panel.getByRole('button',{name:'提交改稿'}).click();
    const submitted=await response;
    assert.equal(submitted.status(),202,await submitted.text());
    await panel.waitFor({state:'hidden'});
    const revision=await submitted.json();
    assert.equal(revision.reviewOf,job.id);
    for(let i=0;i<600;i++){
      finished=await store.loadProject(user.id,project.id);
      if(['completed','failed'].includes(finished.renders.at(-1)!.status))break;
      await new Promise(r=>setTimeout(r,200));
    }
    const reviewed=finished!.renders.at(-1)!;
    assert.equal(reviewed.status,'completed',reviewed.error);
    assert.ok(sawReviewNote, 'Agent did not receive the original timestamp and note');
    assert.match(await readFile(join(await store.projectDir(user.id,project.id),'renders',reviewed.id,'workspace/index.html'),'utf8'),/#4cadff/);
    assert.match(await readFile(join(originalWorkspace,'index.html'),'utf8'),/#fda56c/);
    const stale=await page.request.post(origin+`/api/projects/${project.id}/video-review`,{
      headers:{Origin:origin,'X-Cocode-Request':'studio'},
      data:{sourceJobId:job.id,notes:[{time:.333,text:'旧版本测试'}]},
    });
    assert.equal(stale.status(),409);
    await page.goto(origin+'/studio');
    await page.getByRole('button',{name:'作品',exact:true}).click();
    await page.getByRole('button',{name:'预览成片',exact:true}).first().click();
    const history=page.getByLabel('历史版本');
    await history.selectOption(job.id);
    await page.getByText('回到最新版本改稿').click();
    assert.equal(await history.inputValue(),reviewed.id);
  } finally {await browser.close();}
  console.log('Harness 工具循环、真实音视频、关键画面拼图、工作室播放器和时间点改稿通过');
} finally {await director.dispose();await new Promise<void>(r=>provider.close(()=>r()));if(web)await new Promise<void>(r=>web!.close(()=>r()));await rm(testRoot,{recursive:true,force:true});}
