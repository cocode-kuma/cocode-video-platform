import './offline-types.mjs'
const {CreativeKnowledge}=await import('../plugins/cocode-director/knowledge.ts')
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const root=resolve('vendor/hyperframes-skills')
const k=new CreativeKnowledge({root,catalog:async()=>JSON.parse(await readFile(root+'/manifest.json','utf8'))},
 ['creative','remotion'].map(name=>({name,path:resolve('vendor/'+name+'-skills')})))
const id='creative/tutorial/video-creation.md'
const expected=await k.read(id,0,4000)
for(const scan of [true,false]){
 const times=[]
 for(let i=0;i<31;i++){
  const start=performance.now()
  if(scan)assert.ok((await k.entries()).some(e=>e.id===id))
  const result=await k.read(id,0,4000)
  if(i)times.push(performance.now()-start)
  assert.deepEqual(result,expected)
 }
 times.sort((a,b)=>a-b)
 console.log({scan,p50:times[14],p95:times[28]})
}
