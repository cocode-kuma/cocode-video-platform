import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {orderedFrames} from '../plugins/cocode-director/ordered-frames.js'
import {withRenderSlot} from '../plugins/cocode-director/render-slots.js'
import {PngEncoder} from '../plugins/cocode-director/png-encoder.js'
import {runProcess,captureEnvironment} from '../plugins/cocode-director/process.js'

test('macOS capture defaults to stable path with explicit opt-in',()=>{
 assert.equal(captureEnvironment('darwin',{}).PRODUCER_EXPERIMENTAL_FAST_CAPTURE,'false')
 assert.equal(captureEnvironment('darwin',{PRODUCER_EXPERIMENTAL_FAST_CAPTURE:'true'}).PRODUCER_EXPERIMENTAL_FAST_CAPTURE,'true')
 assert.deepEqual(captureEnvironment('linux',{}),{})
})

test('ordered capture and bounded concurrency',async()=>{
 let active=0,peak=0
 const result:number[]=[]
 await orderedFrames(31,4,new AbortController().signal,async(f,i)=>{
  peak=Math.max(++active,peak)
  await new Promise(r=>setTimeout(r,4-i))
  active--
  return Buffer.from([f])
 },async(_,b)=>{result.push(b[0])})
 assert.equal(peak,4)
 assert.deepEqual(result,Array.from({length:31},(_,i)=>i))
})
test('cancelled waiter releases queue and failure returns slot',async()=>{
 const c=new AbortController(),live=new AbortController().signal
 const first=withRenderSlot('pool',1,live,async()=>{await new Promise(r=>setTimeout(r,10));throw Error('fail')})
 const second=withRenderSlot('pool',1,c.signal,async()=>assert.fail())
 const third=withRenderSlot('pool',1,live,async()=>42)
 c.abort()
 await Promise.all([assert.rejects(first,/fail/),assert.rejects(second,/abort/i)])
 assert.equal(await third,42)
 await assert.rejects(withRenderSlot('pool',0,live,async()=>0),RangeError)
})
test('timeout stops subprocess',{timeout:6000},async()=>{
 await assert.rejects(runProcess(process.execPath,['-e','setInterval(()=>{},1000)'],process.cwd(),new AbortController().signal,100),/超时/)
})
test('abort before encoder launch',()=>{
 assert.throws(()=>new PngEncoder('ffmpeg',24,'unused',process.cwd(),AbortSignal.abort(),5000),/abort/i)
})
test('actual ffmpeg stream matches disk decode',{skip:process.env.VF_MEDIA_TEST!=='1',timeout:30000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'vf-media-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 const ff=(...args:string[])=>execFileSync('ffmpeg',['-loglevel','error',...args],{cwd:dir})
 ff('-f','lavfi','-i','testsrc2=size=320x180:rate=24','-frames:v','48','%d.png')
 ff('-framerate','24','-i','%d.png','-c:v','libx264','-pix_fmt','yuv420p','disk.mp4')
 const signal=new AbortController().signal
 const encoder=new PngEncoder('ffmpeg',24,'pipe.mp4',dir,signal,15000)
 try{
  await orderedFrames(48,4,signal,f=>readFile(join(dir,(f+1)+'.png')),(_,b)=>encoder.write(b))
  await encoder.finish()
 }finally{await encoder.dispose()}
 const digest=(file:string)=>ff('-i',file,'-f','framemd5','-').toString().split('\n').filter(l=>l.startsWith('0,'))
 const frames=digest('pipe.mp4')
 assert.equal(frames.length,48)
 assert.deepEqual(frames,digest('disk.mp4'))
})
test('ordered stream recycles a free slot before a slow frame finishes',{timeout:2000},async()=>{
 let resolve!:()=>void
 const ready=new Promise<void>(r=>{resolve=r})
 const order:number[]=[]
 await orderedFrames(4,2,new AbortController().signal,async f=>{
  if(f===1)await ready
  if(f===2)resolve()
  return Buffer.from([f])
 },async(_,b)=>{order.push(b[0])})
 assert.deepEqual(order,[0,1,2,3])
})
test('ordered stream drains pending captures after write failure or cancellation',async()=>{
 for(const abort of [false,true]){
  const ctrl=new AbortController()
  const seen:number[]=[]
  await assert.rejects(orderedFrames(8,2,ctrl.signal,async f=>{
   if(f===1)await new Promise(r=>setTimeout(r,10))
   seen.push(f)
   return Buffer.from([f])
  },async()=>{
   if(abort)ctrl.abort()
   else throw Error('pipe failed')
  }),abort?/abort/i:/pipe failed/)
  assert.deepEqual(seen,[0,1])
 }
})
