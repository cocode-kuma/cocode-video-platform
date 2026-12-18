// Offline Node 24 test entry.
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
registerHooks({
 resolve(id,ctx,next){
  if(id.endsWith('.js')&&id.startsWith('.'))return next(id.slice(0,-3)+'.ts',ctx)
  return next(id,ctx)
 },
 load(url,ctx,next){
  if(!url.endsWith('.ts'))return next(url,ctx)
  const source=readFileSync(new URL(url),'utf8')
  return {format:'module',shortCircuit:true,source:stripTypeScriptTypes(source,{mode:'transform'})}
 }
})
