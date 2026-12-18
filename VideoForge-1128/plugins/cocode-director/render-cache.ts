import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {fileDigest} from './workspace.js';
import type {CreativeWorkspace} from './workspace.js';

export const captureVersion='browser-png-v3';
export async function renderFingerprint(workspace:CreativeWorkspace,parameters:unknown,visual=false){
  return (await renderFingerprints(workspace,[parameters],visual))[0];
}
export async function renderFingerprints(workspace:CreativeWorkspace,parameters:unknown[],visual=false){
  const hashes=parameters.map(p=>createHash('sha256').update(JSON.stringify(p)).update(captureVersion));
  const files=(await workspace.files('', ['exports','previews'])).filter(f=>!/^((exports|previews)\/)/.test(f.path)&&
    !/^(final(?:-audio)?\.mp4|captioned\.mp4|review\.json|delivery\.json|captions\.ass|audio-analysis\.pcm|build-manifest\.json)$/.test(f.path));
  const code=await Promise.all(files.filter(f=>!f.path.startsWith('shots/')&&/\.(html|css|[cm]?js|tsx?|jsx|glsl|py)$/.test(f.path)).map(f=>readFile(workspace.root+'/'+f.path,'utf8')));
  const references=code.join('\n');
  for(const file of files.sort((a,b)=>a.path.localeCompare(b.path))){
    if(!/^(runtime|shots)\//.test(file.path)&&file.path.endsWith('.md')&&!references.includes(file.path))continue;
    if(!/^(runtime|shots)\//.test(file.path)&&visual&&(file.path==='audio-plan.json'||/\.(mp3|wav|ogg|m4a|srt|vtt|ass)$/.test(file.path))&&!references.includes(file.path))continue;
    const path=await workspace.path(file.path);
    const digest=file.bytes<262144?createHash('sha256').update(await readFile(path)).digest('hex'):await fileDigest(path);
    for(const hash of hashes)hash.update(JSON.stringify(file.path)).update(digest);
  }
  return hashes.map(hash=>hash.digest('hex'));
}
export async function cachedFileValid(path:string,expected:string){
  try{if(!(await stat(path)).size)return false;return await fileDigest(path)===expected;}catch{return false;}
}
