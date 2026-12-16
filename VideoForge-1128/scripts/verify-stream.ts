import {mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {readConfig} from '../shared/config.js'
import {CreativeRuntime} from '../plugins/cocode-director/creative-runtime.js'
import {CreativeWorkspace} from '../plugins/cocode-director/workspace.js'

const config=readConfig()
const root=await mkdtemp(join(process.cwd(),'.test-artifacts/stream-'))
await writeFile(join(root,'index.html'),'<body style="margin:0;background:#102030"><div style="width:60px;height:100px;background:orange"></div><script>window.render=t=>document.querySelector("div").style.transform="translateX("+Math.round(t*120)+"px)"</script>')
const runtime=new CreativeRuntime(config,new CreativeWorkspace(root),new AbortController().signal)
const spec={engine:'browser' as const,entry:'index.html',width:320,height:180,fps:24,duration:2}
let reference:string[]=[]
for(const stream of [false,true]){
  const path='exports/'+(stream?'pipe':'disk')+'.mp4'
  const start=performance.now()
  await runtime.render(spec,path,{benchmark:{capture:'cdp',workers:2,stream}})
  const ms=performance.now()-start
  const frames=execFileSync(config.ffmpeg,['-loglevel','error','-i',join(root,path),'-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(l=>l.startsWith('0,'))
  assert.equal(frames.length,48)
  assert.ok(new Set(frames.map(f=>f.split(',').at(-1))).size>30)
  if(stream)assert.deepEqual(frames,reference)
  else reference=frames
  console.log({stream,ms,frames:frames.length})
}
