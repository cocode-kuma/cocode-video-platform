import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readConfig} from '../shared/config.js';
import {DataStore} from '../plugins/cocode-data-store/index.js';
import {CreativeHarness} from '../plugins/cocode-director/harness.js';
import {runProcess} from '../plugins/cocode-director/process.js';
import {cleanExecutionEnv} from '../plugins/cocode-director/creative-runtime.js';
import {readAllSkills} from './skill-fixtures.js';

test('studio incremental shots, preview, subtitles and audio',{skip:process.env.VF_SHOTS_TEST!=='1'},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'vf-audio-cache-')),runtime=readConfig();
 const store=new DataStore({...runtime,dataRoot:join(dir,'projects'),logsRoot:join(dir,'logs')});await store.init();
 const signal=new AbortController().signal;const updates:any[]=[];
 try{
  const user=await store.register('audio-cache@example.com','password-audio','Audio','kuma','192.0.2.104'),project=await store.createProject(user.id,'Audio');
  const job=await store.enqueue(user.id,project.id,{prompt:'带配音视频',duration:1,aspect:'16:9',style:'minimal',narrationEnabled:true});
  const root=join(await store.projectDir(user.id,project.id),'renders',job.id,'workspace');await mkdir(join(root,'audio'),{recursive:true});
  const h=new CreativeHarness(store,{userId:user.id,projectId:project.id,jobId:job.id,signal,tokenUsage:{calls:0,promptTokens:0,completionTokens:0,totalTokens:0}},root,{emit:()=>{},progress:async p=>{updates.push(p);},input:async()=>[]});
  await readAllSkills(h)
  const spec={engine:'browser' as const,entry:'shots.json',duration:1,width:320,height:180,fps:12}
  await h.workspace.write('shots.json',JSON.stringify({...spec,shots:[{id:'a',frames:6},{id:'b',frames:6}]}))
  const paint=(id:string,color:string)=>h.workspace.write('shots/'+id+'/index.html','<body style="background:'+color+'"><script>if(document.cookie.includes("shot=")&&!document.cookie.includes("shot='+id+'"))throw Error("shot cookie leaked");document.cookie="shot='+id+'";window.render=t=>{}</script>')
  await paint('a','red');await paint('b','blue')
  const tool=(name:string)=>h.tools().find(t=>t.name===name)!
  await tool('set_project').execute(spec)
  await runProcess(runtime.ffmpeg,['-y','-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=440:duration=0.4',join(root,'audio/voice.wav')],root,signal,30000,undefined,cleanExecutionEnv());
  await h.workspace.write('title.srt','1\n00:00:00,100 --> 00:00:00,800\nTest\n')
  await h.workspace.write('audio-plan.json',JSON.stringify({cues:[{file:'audio/voice.wav',sceneId:'one',start:0,duration:.4}],subtitles:'title.srt'}))
  await h.runtime.render(spec,'previews/both.mp4',{start:0,duration:1})
  const part=await h.runtime.render(spec,'previews/last.mp4',{start:.75,duration:.25})
  assert.ok('shots' in part && Array.isArray(part.shots))
  assert.deepEqual(part.shots.map(s=>s.id),['b'])
  assert.equal((await runProcess(runtime.ffprobe,['-v','error','-show_entries','stream=nb_frames','-of','csv=p=0','previews/last.mp4'],root,signal,30000)).trim(),'3')
  await tool('export_video').execute({})
  await paint('b','yellow')
  await tool('export_video').execute({})
  assert.deepEqual(updates.filter(p=>p.exportMetrics).at(-1).exportMetrics.shots.map((s:any)=>s.hit),[true,false])
  await h.runtime.renderStills(spec,[{at:0,path:'previews/start.png'},{at:.999,path:'previews/end.png'}],1)
  assert.ok((await stat(join(root,'previews/end.png'))).size>0)
  await tool('render_preview').execute({start:.25,duration:.5,scale:.5,output:'previews/part.mp4'})
  const preview=await runProcess(runtime.ffprobe,['-v','error','-show_entries','stream=width,height,nb_frames','-of','csv=p=0','previews/part.mp4'],root,signal,30000)
  const boundary=await h.runtime.render(spec,'previews/boundary.mp4',{start:.499,duration:2/12})
  assert.ok('shots' in boundary && Array.isArray(boundary.shots))
  assert.deepEqual(boundary.shots.map(s=>s.id),['a','b'])
  const decoded=await runProcess(runtime.ffmpeg,['-v','error','-i','previews/boundary.mp4','-vf','signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-','-f','null','-'],root,signal,30000)
  const levels=Array.from(decoded.matchAll(/YAVG=([\d.]+)/g),m=>Number(m[1]))
  assert.equal(levels.length,2)
  assert.ok(levels[1]>levels[0]+60,'red then yellow')
  assert.match(preview,/160,90,6/)
  const probe=JSON.parse(await runProcess(runtime.ffprobe,['-v','error','-show_entries','format=duration:stream=codec_type,width,height','-of','json',join(root,'exports/final.mp4')],root,signal,30000));
  assert.ok(probe.streams.some((s:any)=>s.codec_type==='audio'));assert.ok(probe.streams.some((s:any)=>s.codec_type==='video'&&s.width===320&&s.height===180));assert.ok(Math.abs(Number(probe.format.duration)-1)<.05);
 }finally{await rm(dir,{recursive:true,force:true});}
});
