import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
assert(dir,'请指定长稳测试目录')
const rows=(await readFile(join(dir,'metrics.jsonl'),'utf8')).trim().split('\n').map(line=>JSON.parse(line))
const failure=await readFile(join(dir,'failure.txt'),'utf8').catch(e=>{
 if(e.code!=='ENOENT')throw e
 return null
})
let gaps=0,longestMs=0,begin=0,maxIntervalMs=0
for(const [i,row] of rows.entries()){
 assert(Number.isSafeInteger(row.start)&&row.peak===4&&row.elapsed>=0)
 const delta=i?row.start-rows[i-1].start:0
 if(i&&(delta>75000||delta<=0||row.i!==rows[i-1].i+1)){
  gaps++
  begin=i
 }
 maxIntervalMs=Math.max(maxIntervalMs,delta)
 longestMs=Math.max(longestMs,row.start-rows[begin].start)
}
const continuous72h=!failure&&gaps===0&&longestMs>=72*3600000
console.log(JSON.stringify({samples:rows.length,gaps,maxIntervalMs,longestMs,continuous72h,failure},null,2))
if(failure||gaps)process.exitCode=1
