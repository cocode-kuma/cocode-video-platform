import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {DataStore} from '../plugins/cocode-data-store/index.js'
import {CreativeHarness} from '../plugins/cocode-director/harness.js'
import {fileDigest} from '../plugins/cocode-director/workspace.js'
import {readConfig} from '../shared/config.js'
import {readAllSkills} from '../tests/skill-fixtures.js'

const dir=await mkdtemp(join(tmpdir(),'vf-repeat-'))
try{
 const store=new DataStore({...readConfig(dir),root:process.cwd(),dataRoot:join(dir,'data'),logsRoot:join(dir,'logs'),apiKey:''})
 await store.init()
 const user=await store.register('repeat@example.com','password-reuse','Repeat','kuma','192.0.2.102')
 const project=await store.createProject(user.id,'Repeat')
 const job=await store.enqueue(user.id,project.id,{prompt:'视频',duration:15,aspect:'16:9',style:'minimal'})
 const root=join(await store.projectDir(user.id,project.id),'renders',job.id,'workspace')
 await mkdir(root,{recursive:true})
 const scope={userId:user.id,projectId:project.id,jobId:job.id,signal:new AbortController().signal,tokenUsage:{calls:0,promptTokens:0,completionTokens:0,totalTokens:0}}
 let hits=0
 const h=new CreativeHarness(store,scope,root,{emit:()=>{},progress:async p=>{if(p.exportCache?.final)hits++},input:async()=>[]})
 await h.workspace.write('index.html','<body style="margin:0;background:#102030"><div style="width:60px;height:100px;background:orange"></div><script>window.render=t=>document.querySelector("div").style.transform="translateX("+Math.round(t*30)+"px)"</script>')
 await readAllSkills(h)
 await h.tools().find(t=>t.name==='set_project')!.execute({engine:'browser',entry:'index.html',duration:15,width:640,height:360,fps:24})
 const times:number[]=[]
 let expected=''
 for(let i=0;i<=10;i++){
   const start=performance.now()
   await h.tools().find(t=>t.name==='export_video')!.execute({})
   times.push(performance.now()-start)
   const digest=await fileDigest(join(root,'exports/final.mp4'))
   if(i===0)expected=digest
   else assert.equal(digest,expected)
 }
 assert.equal(hits,10)
 const cold=times.shift()!
 times.sort((a,b)=>a-b)
 const median=(times[4]+times[5])/2
 const frames=execFileSync(store.config.ffmpeg,['-loglevel','error','-i',join(root,'exports/final.mp4'),'-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(l=>l.startsWith('0,'))
 assert.equal(frames.length,360)
 const pixels=createHash('sha256').update(frames.join('\n')).digest('hex')
 const {metrics}=JSON.parse(await readFile(join(root,'.cache/last-render.json'),'utf8'))
 console.log({cold,median,max:times[9],hits,pixels,metrics})
}finally{await rm(dir,{recursive:true,force:true})}
