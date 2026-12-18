import './offline-types.mjs'
import {mkdir,appendFile,mkdtemp} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const {withRenderSlot}=await import('../plugins/cocode-director/render-slots.ts')
const {cachedFileValid}=await import('../plugins/cocode-director/render-cache.ts')
const {fileDigest}=await import('../plugins/cocode-director/workspace.ts')
const clip=resolve('.test-artifacts/render-smoke.mp4')
const digest=await fileDigest(clip)
await mkdir('.test-artifacts',{recursive:true})
const dir=await mkdtemp('.test-artifacts/soak-')
// Include both endpoints of a 72-hour window.
const cycles=Number(process.argv[2]??4321)
assert(Number.isInteger(cycles)&&cycles>0&&cycles<=4321)
console.log(dir,process.pid)
for(let i=1;i<=cycles;i++){
 const start=Date.now()
 let active=0,peak=0
 try{
  const jobs=Array.from({length:32},(_,n)=>{
   const ctrl=new AbortController()
   const work=withRenderSlot('soak',4,ctrl.signal,async()=>{
    peak=Math.max(peak,++active)
    try{await delay(5);return n}finally{active--}
   })
   if(n%5===4)ctrl.abort()
   return work
  })
  const results=await Promise.allSettled(jobs)
  results.forEach((r,n)=>assert.equal(r.status,n%5===4?'rejected':'fulfilled'))
  assert.equal(active,0)
  assert.equal(peak,4)
  assert(await cachedFileValid(clip,digest))
  await appendFile(dir+'/metrics.jsonl',JSON.stringify({i,start,elapsed:Date.now()-start,peak,rss:process.memoryUsage().rss})+'\n')
 }catch(e){await appendFile(dir+'/failure.txt',String(e));throw e}
 if(i<cycles)await delay(Math.max(1,60000-(Date.now()-start)))
}
