import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile,readFile,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {CreativeWorkspace} from '../plugins/cocode-director/workspace.js'
import {createHash} from 'node:crypto'
import {rename} from 'node:fs/promises'
import {cachedFileValid} from '../plugins/cocode-director/render-cache.js'
import {renderFingerprint} from '../plugins/cocode-director/render-cache.js'

for(const scenario of ['deep','missing','corrupt','large','literal','legacy','rollback','stream','manifest','wide','restart','committed','invalid-config']){
 test('workspace '+scenario,async t=>{
  const root=await mkdtemp(join(tmpdir(),'vf-test-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const w=new CreativeWorkspace(root)
  const file=scenario==='deep'?'a/b/c/d/e/f/g/title.txt':'title.txt'
  await w.write(file,'old')
  if(scenario==='restart'||scenario==='committed'){
   const stage=join(root,'.restore-abc123')
   await mkdir(join(stage,'old'),{recursive:true})
   await writeFile(join(stage,'journal.json'),JSON.stringify({current:[{path:file}],wanted:[file,'extra']}))
   await rename(join(root,file),join(stage,'old',file))
   await w.write(file,'new')
   await w.write('extra','partial')
   if(scenario==='committed')await writeFile(join(stage,'committed'),'ok')
   await w.recoverRestore()
   await w.recoverRestore()
   assert.equal((await w.read(file)).content,scenario==='restart'?'old':'new')
   if(scenario==='restart')assert.equal(await readFile(join(stage,'interrupted','extra'),'utf8'),'partial')
   return
  }
  if(scenario==='invalid-config'){
   const v=await w.snapshot('no config')
   await w.write(file,'keep')
   await assert.rejects(w.restore(v.id,async stage=>{await readFile(join(stage,'project.json'))}))
   assert.equal((await w.read(file)).content,'keep')
   return
  }
  if(scenario==='wide'){
   for(let i=0;i<2050;i+=50)await Promise.all(Array.from({length:50},(_,j)=>writeFile(join(root,String(i+j)),'x')))
   assert.equal((await w.files()).length,2051)
   return
  }
  if(scenario==='stream'){
   const data=Buffer.alloc(5*1024*1024,42)
   const path=join(root,'movie.mp4')
   await writeFile(path,data)
   const digest=createHash('sha256').update(data).digest('hex')
   assert.ok(await cachedFileValid(path,digest))
   data[0]=0
   await writeFile(path,data)
   assert.equal(await cachedFileValid(path,digest),false)
   return
  }
  if(scenario==='legacy'){
   const id='123-abcdef12',folder=join(root,'versions',id)
   await mkdir(folder,{recursive:true})
   await writeFile(join(folder,'version.json'),JSON.stringify({id,files:[{path:file,bytes:3}]}))
   await writeFile(join(folder,file),'abc')
   await w.restore(id)
   assert.equal((await w.read(file)).content,'abc')
   return
  }
  if(scenario==='literal'){
   await w.edit(file,'old','$&')
   assert.equal((await w.read(file)).content,'$&')
   return
  }
  if(scenario==='large'){
   await mkdir(join(root,'exports'))
   for(let i=0;i<2100;i+=50)await Promise.all(Array.from({length:50},(_,j)=>writeFile(join(root,'exports',String(i+j)),'x')))
   const start=performance.now()
   for(let i=0;i<5;i++)await renderFingerprint(w,{})
   console.log('5 fingerprints ms',performance.now()-start)
  }
  const before=await renderFingerprint(w,{})
  const v=await w.snapshot('base')
  await w.write(file,'new')
  await w.write('extra','keep')
  if(scenario==='rollback'||scenario==='manifest'){
   if(scenario==='rollback'){
    await rm(join(root,file))
    await mkdir(join(root,file))
    await w.write(file+'/child','safe')
   }else{
    const path=join(root,'versions',v.id,'version.json')
    const meta=JSON.parse(await readFile(path,'utf8'))
    await writeFile(path,JSON.stringify({...meta,files:[]}))
   }
   await assert.rejects(w.restore(v.id))
   assert.equal((await w.read('extra')).content,'keep')
   if(scenario==='rollback')assert.equal((await w.read(file+'/child')).content,'safe')
   return
  }
  if(scenario==='missing'||scenario==='corrupt'){
   const folder=join(root,'versions',v.id)
   const manifest=JSON.parse(await readFile(join(folder,'version.json'),'utf8'))
   const path=join(folder,manifest.format===2?'data':'',file)
   if(scenario==='missing')await rm(path)
   else await writeFile(path,'bad')
   await assert.rejects(w.restore(v.id))
   assert.equal(await readFile(join(root,'extra'),'utf8'),'keep')
   assert.equal((await w.read(file)).content,'new')
   return
  }
  await rm(join(root,'extra'))
  assert.notEqual(await renderFingerprint(w,{}),before)
  await w.restore(v.id)
  assert.equal((await w.read(file)).content,'old')
 })
}
