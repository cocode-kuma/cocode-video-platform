import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {CreativeKnowledge} from '../plugins/cocode-director/knowledge.js'
import {sceneCache} from '../plugins/cocode-director/scene-cache.js'

test('skill pages avoid a catalog scan and reflect edits',async t=>{
 const root=await mkdtemp(join(tmpdir(),'vf-doc-'))
 t.after(()=>rm(root,{force:true,recursive:true}))
 let scans=0
 const k=new CreativeKnowledge({root,async catalog(){scans++;return {revision:'1',files:[]}}},[{name:'project',path:root}])
 const dir='a/b/c/d/e/f/g/h/i'
 await mkdir(join(root,dir),{recursive:true})
 const id=dir+'/SKILL.md'
 await writeFile(join(root,id),'before')
 assert.equal((await k.read('project/'+id,2,3)).content,'for')
 await writeFile(join(root,id),'change')
 assert.equal((await k.read('project/'+id)).content,'change')
 assert.equal(scans,0)
 await Promise.all(Array.from({length:20},()=>k.requiredSkills()))
 assert.equal(scans,1)
 assert.deepEqual(await k.requiredSkills(),['project/'+id])
 await assert.rejects(k.read('project/../file.md'))
})
test('scene cache requires publication and verifies both input and output',async t=>{
 const root=await mkdtemp(join(tmpdir(),'vf-scene-'))
 t.after(()=>rm(root,{force:true,recursive:true}))
 const file=join(root,'index.html')
 await writeFile(file,'validated')
 const cache=await sceneCache(root,'scene A')
 assert.equal(cache.hit,null)
 await cache.publish('validated')
 assert.equal((await sceneCache(root,'scene A')).hit,'validated')
 assert.equal((await sceneCache(root,'scene B')).hit,null)
 await writeFile(file,'modified')
 assert.equal((await sceneCache(root,'scene A')).hit,null)
})
