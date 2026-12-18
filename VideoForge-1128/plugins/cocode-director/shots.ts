import {readFile,mkdir,rename,writeFile,mkdtemp,rm,copyFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {z} from 'zod'
import {readConfig,type Config} from '../../shared/config.js'
import {CreativeWorkspace,fileDigest} from './workspace.js'
import {CreativeRuntime,TimelineBrowser,type RenderSpec} from './creative-runtime.js'
import {cachedFileValid} from './render-cache.js'
import {runProcess,cleanExecutionEnv} from './process.js'
import {withRenderSlot} from './render-slots.js'
import {readdir} from 'node:fs/promises'

const dimension=z.number().int().min(128).max(3840).multipleOf(2)
const manifest=z.object({width:dimension,height:dimension,fps:z.number().int().min(12).max(60),
 shots:z.array(z.object({id:z.string().regex(/^[a-zA-Z0-9_-]+$/),frames:z.number().int().positive()})).min(1).max(99)})

type Selection={
 intersects:(start:number,end:number)=>boolean
 range?:{first:number;count:number;extract:(file:string,relative:number)=>Promise<void>}
 onClip?:(file:string,start:number,end:number)=>Promise<void>
}

export async function exportShots(root:string,signal:AbortSignal,config:Config=readConfig(),expected?:RenderSpec,output='exports/shots.mp4',selection?:Selection){
 return withRenderSlot('shots:'+root,1,signal,()=>renderTimeline(root,signal,config,expected,output,selection))
}
async function renderTimeline(root:string,signal:AbortSignal,config:Config,expected:RenderSpec|undefined,output:string,selection?:Selection){
 const project=new CreativeWorkspace(root)
 const {width,height,fps,shots}=manifest.parse(JSON.parse(await readFile(await project.path('shots.json'),'utf8')))
 const total=shots.reduce((sum,s)=>sum+s.frames,0)
 if(expected&&(width!==expected.width||height!==expected.height||fps!==expected.fps||total!==Math.round(expected.duration*fps)))throw Error('分镜清单与工程规格不一致')
 if(total>fps*600)throw Error('总时长超过 600 秒')
 const cache=await project.path('.cache/shots',true)
 await mkdir(cache,{recursive:true})
 const stage=await mkdtemp(join(cache,'run-'))
 const timeline=new TimelineBrowser()
 const retained=new Set<string>()
 const report:{offset:number;id:string;frames:number;hit:boolean;ms:number}[]=[]
 try{
  const libraries=new CreativeWorkspace(join(stage,'libraries'))
  await new CreativeRuntime(config,libraries,signal).prepareLibraries()
  const dependencies=new Map<string,string>()
  for(const f of await libraries.files())dependencies.set(f.path,await fileDigest(await libraries.path(f.path)))
  const sequence:string[]=[]
  let cursor=0
  for(const {id,frames} of shots){
   const offset=cursor,i=report.length
   cursor+=frames
   if(selection&&!selection.intersects(offset,cursor))continue
   signal.throwIfAborted()
   const start=performance.now()
   const source=new CreativeWorkspace(await project.path('shots/'+id))
   const spec={engine:'browser' as const,width,height,fps,duration:frames/fps,entry:'index.html'}
   await source.path(spec.entry)
   const inputs=new Map(dependencies)
   const files=await source.files()
   for(const f of files){
    if(/^(runtime|exports|previews)(\/|$)/i.test(f.path))throw Error('镜头内含保留目录')
    inputs.set(f.path,await fileDigest(await source.path(f.path)))
   }
   const hash=createHash('sha256').update(JSON.stringify([1,spec,config.ffmpeg,process.env.PRODUCER_HEADLESS_SHELL_PATH]))
   for(const path of [...inputs.keys()].sort((a,b)=>a.localeCompare(b)))
    hash.update(JSON.stringify(path)).update(inputs.get(path)!)
   const key=hash.digest('hex'),clip=join(cache,key+'.mp4')
   retained.add(key)
   sequence.push(key)
   const checksum=await readFile(clip+'.sha256','utf8').catch(()=>'')
   const hit=!!checksum&&await cachedFileValid(clip,checksum)
   if(!hit){
    const local=new CreativeWorkspace(join(stage,String(i)))
    await mkdir(local.root)
    for(const f of files)await copyFile(await source.path(f.path),await local.path(f.path,true))
    const runtime=new CreativeRuntime(config,local,signal,undefined,timeline)
    await runtime.prepareLibraries()
    const snapshot=await local.files()
    if(snapshot.length!==inputs.size)throw Error('渲染依赖发生变化，请重试')
    for(const f of snapshot){
     if(await fileDigest(await local.path(f.path))!==inputs.get(f.path))throw Error('镜头素材发生变化，请重试')
    }
    await runtime.render(spec,'exports/clip.mp4')
    const file=await local.path('exports/clip.mp4')
    const digest=await fileDigest(file)
    await rename(file,clip)
    await writeFile(join(stage,'digest'),digest)
    await rename(join(stage,'digest'),clip+'.sha256')
   }
   const range=selection?.range
   if(range&&offset<=range.first&&cursor>=range.first+range.count){
    await range.extract(clip,range.first-offset)
    return [{offset,id,frames,hit,ms:Math.round(performance.now()-start)}]
   }
   if(selection?.onClip)await selection.onClip(clip,offset,cursor)

   report.push({offset,id,frames,hit,ms:Math.round(performance.now()-start)})
  }
  if(!report.length)throw Error('预览范围不在影片内')
  if(selection?.onClip)return report
  const target=await project.path(output,true)
  const manifestPath=join(cache,'assembled.json')
  const signature=createHash('sha256').update(JSON.stringify(sequence)).digest('hex')
  if(!selection&&report.every(s=>s.hit)){
   const previous=await readFile(manifestPath,'utf8').then(JSON.parse).catch(()=>null)
   if(previous?.signature===signature&&await cachedFileValid(target,previous.sha256))return report
  }
  for(const [i,key] of sequence.entries())await copyFile(join(cache,key+'.mp4'),join(stage,i+'.mp4'))
  await writeFile(join(stage,'clips.txt'),report.map((_,i)=>'file '+i+'.mp4').join('\n'))
  const run=(exe:string,args:string[])=>runProcess(exe,args,stage,signal,config.renderTimeout,undefined,cleanExecutionEnv())
  await run(config.ffmpeg,['-v','error','-f','concat','-safe','1','-i','clips.txt','-c:v','copy','-an','result.mp4'])
  const probe=await run(config.ffprobe,['-v','error','-select_streams','v:0','-count_frames','-show_entries','stream=nb_read_frames','-of','csv=p=0','result.mp4'])
  if(Number(probe.trim())!==report.reduce((n,s)=>n+s.frames,0))throw Error('合并后的帧数不正确')
  const result=join(stage,'result.mp4')
  if(!selection)await writeFile(join(stage,'assembled.json'),JSON.stringify({signature,sha256:await fileDigest(result)}))
  await rename(result,target)
  if(!selection)await rename(join(stage,'assembled.json'),manifestPath)
  if(!selection)for(const name of await readdir(cache)){
   if(/^[a-f0-9]{64}\.mp4(?:\.sha256)?$/.test(name)&&!retained.has(name.slice(0,64)))
    await rm(join(cache,name),{force:true}).catch(()=>{})
  }
  return report
 }finally{
  try{await timeline.close()}finally{await rm(stage,{recursive:true,force:true})}
 }
}
