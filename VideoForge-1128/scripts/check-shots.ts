import {createHash} from 'node:crypto'
import {mkdtemp,writeFile,rm,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {CreativeWorkspace} from '../plugins/cocode-director/workspace.js'
import {exportShots} from './export-shots.js'
const root=await mkdtemp(join(tmpdir(),'vf-shots-')),w=new CreativeWorkspace(root)
const ids=['a','b','c']
const put=(id:string,color:string)=>w.write('shots/'+id+'/index.html','<body style="background:'+color+'"><div style="width:30px;height:60px;background:black"></div><script>window.render=t=>document.querySelector("div").style.transform="translateX("+Math.round(t*120)+"px)"</script>')
async function run(hits:boolean[]){
 const start=performance.now()
 const report=await exportShots(root,new AbortController().signal)
 console.log(Math.round(performance.now()-start),report)
 assert.deepEqual(report.map(r=>r.hit),hits)
 return execFileSync('ffmpeg',['-v','error','-i',join(root,'exports/shots.mp4'),'-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(l=>l.startsWith('0,'))
}
try{
 await w.write('shots.json',JSON.stringify({width:320,height:180,fps:24,shots:ids.map(id=>({id,frames:24}))}))
 for(const [i,id] of ids.entries())await put(id,['red','green','blue'][i])
 const before=await run([false,false,false])
 await put('b','yellow')
 const after=await run([true,false,true])
 assert.equal(after.length,72)
 console.log('decoded',createHash('sha256').update(after.join('\n')).digest('hex'))
 for(let i=0;i<72;i++)assert.equal(after[i]!==before[i],i>=24&&i<48)
 const cache=join(root,'.cache/shots')
 for(const f of await readdir(cache))if(f.endsWith('.mp4'))await writeFile(join(cache,f),'broken')
 assert.deepEqual(await run([false,false,false]),after)
 assert.deepEqual(await run([true,true,true]),after)
 await writeFile(join(root,'exports/shots.mp4'),'broken')
 assert.deepEqual(await run([true,true,true]),after)
 const reorder=['c','a','b']
 await w.write('shots.json',JSON.stringify({width:320,height:180,fps:24,shots:reorder.map(id=>({id,frames:24}))}))
 const moved=await run([true,true,true])
 assert.deepEqual(moved.map(line=>line.split(',').at(-1)),[...after.slice(48),...after.slice(0,48)].map(line=>line.split(',').at(-1)))
}finally{await rm(root,{recursive:true,force:true})}
