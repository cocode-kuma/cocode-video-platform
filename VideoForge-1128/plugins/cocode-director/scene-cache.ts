import {createHash,randomUUID} from 'node:crypto'
import {readFile,writeFile,rename,rm} from 'node:fs/promises'
import {join} from 'node:path'

function digest(body:string){return createHash('sha256').update(body).digest('hex')}

// Reuse only validated HTML within this job. Never reuse a repair request.
export async function sceneCache(dir:string,request:string){
  const key=digest(request)
  const path=join(dir,'.validated-scene.json')
  const record=await readFile(path,'utf8').then(JSON.parse).catch(()=>null)
  const html=record?.key===key?await readFile(join(dir,'index.html'),'utf8').catch(()=>null):null
  return {
    hit:html&&digest(html)===record.sha256?html:null,
    async publish(validated:string){
      const temp=path+'.'+randomUUID()
      try{
        await writeFile(temp,JSON.stringify({key,sha256:digest(validated)}))
        await rename(temp,path)
      }finally{await rm(temp,{force:true})}
    }
  }
}
