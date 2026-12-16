import {mkdir,readFile,writeFile,rename,lstat,readdir,copyFile,rm,mkdtemp,constants} from 'node:fs/promises';
import {resolve,join,sep,dirname,relative} from 'node:path';
import {createReadStream} from 'node:fs';
export async function fileDigest(path:string){
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(path,{highWaterMark:1024*1024}))hash.update(chunk);
  return hash.digest('hex');
}
import {randomUUID,createHash} from 'node:crypto';
import {AppError} from '../../shared/app-error.js';

/** All agent files live in one project checkout; reject links and traversal on reads AND writes. */
export class CreativeWorkspace {
  constructor(readonly root:string) {}
  async path(input:string,create=false):Promise<string> {
    if(!input||input.includes('\0')||input.includes(':')||input.split(/[\\/]/).some(p=>p==='..'||p.startsWith('.env')))throw new AppError(400,'文件路径不合法');
    const target=resolve(this.root,input);
    if(!target.startsWith(resolve(this.root)+sep))throw new AppError(403,'只能操作当前创作工程');
    let cursor=resolve(this.root);
    for(const part of relative(this.root,target).split(sep)) {
      cursor=join(cursor,part);const s=await lstat(cursor).catch(()=>null);
      if(s?.isSymbolicLink())throw new AppError(403,'工程内不允许符号链接');
      if(!s&&!create)throw new AppError(404,'工程文件不存在：'+input);
    }
    if(create)await mkdir(dirname(target),{recursive:true});
    return target;
  }
  async write(path:string,content:string) {
    const target=await this.path(path,true),temp=target+'.tmp-'+randomUUID();
    await writeFile(temp,content);await rename(temp,target);
    return {path,bytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex')};
  }
  async read(path:string,offset=0,length=24000) {
    const content=await readFile(await this.path(path),'utf8');
    return {path,content:content.slice(offset,offset+length),nextOffset:offset+length<content.length?offset+length:null,total:content.length};
  }
  async edit(path:string,before:string,after:string) {
    if(!before)throw new AppError(400,'替换内容不能为空');
    const content=await readFile(await this.path(path),'utf8');
    if(content.split(before).length!==2)throw new AppError(409,'匹配内容必须在文件中恰好出现一次，请先读取文件');
    return this.write(path,content.replace(before,()=>after));
  }
  async append(path:string,content:string) {
    const existing=await readFile(await this.path(path),'utf8');return this.write(path,existing+content);
  }
  async files(dir='',exclude:readonly string[]=[]){
    const result:{path:string;bytes:number}[]=[];
    const pending=[dir];
    while(pending.length){
      const prefix=pending.pop()!;
      const current=prefix?await this.path(prefix):this.root;
      for(const e of await readdir(current,{withFileTypes:true})){
        if(e.isSymbolicLink()||e.name.startsWith('.')||['node_modules','versions'].includes(e.name)||e.name.endsWith('.tmp'))continue;
        const path=prefix?prefix+'/'+e.name:e.name;
        if(exclude.includes(path))continue;
        if(e.isDirectory())pending.push(path);
        else if(e.isFile())result.push({path,bytes:(await lstat(join(current,e.name))).size});
      }
    }
    return result;
  }

  async snapshot(label:string){
    const id=Date.now()+'-'+randomUUID().slice(0,8);
    const folder=await this.path('versions/'+id,true);
    const stage=await mkdtemp(join(dirname(folder),'.build-'));
    try{
      const files=[];
      for(const f of await this.files('',['exports','previews'])){
        const target=join(stage,'data',f.path);
        await mkdir(dirname(target),{recursive:true});
        await copyFile(await this.path(f.path),target);
        files.push({...f,sha256:await fileDigest(target)});
      }
      const checksum=createHash('sha256').update(JSON.stringify(files)).digest('hex');
      await writeFile(join(stage,'version.json'),JSON.stringify({format:2,id,label,files,checksum}));
      await rename(stage,folder);
      return {id,label};
    }catch(error){await rm(stage,{recursive:true,force:true});throw error}
  }

  // A crash before the commit marker leaves either old files in place or backups.
  // Preserve interrupted new files for inspection instead of discarding them.
  async recoverRestore(){
    for(const entry of await readdir(this.root,{withFileTypes:true})){
      if(!entry.isDirectory()||!/^\.restore-[a-zA-Z0-9]{6}$/.test(entry.name))continue;
      const stage=join(this.root,entry.name);
      const names=await readdir(stage);
      if(!names.includes('journal.json')||names.includes('committed'))continue;
      const journal=JSON.parse(await readFile(await this.path(entry.name+'/journal.json'),'utf8'));
      const original=new Set<string>(journal.current.map((f:{path:string})=>f.path));
      const exists=async(path:string)=>lstat(path).catch(e=>{if(e.code!=='ENOENT')throw e});
      for(const path of new Set<string>([...original,...journal.wanted])){
        if(typeof path!=='string'||path.includes('\\')||path.split('/').some(s=>!s||s.startsWith('.')||['versions','node_modules','exports','previews'].includes(s)))throw new AppError(409,'恢复记录无效');
        const target=await this.path(path,true);
        const backup=join(stage,'old',path);
        if(original.has(path)&&!await exists(backup))continue;
        const existing=await exists(target);
        if(existing?.isFile()){
          const saved=join(stage,'interrupted',path);
          await mkdir(dirname(saved),{recursive:true});
          if(await exists(saved))throw new AppError(409,'恢复存在冲突');
          await rename(target,saved);
        }
        if(original.has(path))await rename(await this.path(entry.name+'/old/'+path),target);
      }
      await rename(join(stage,'journal.json'),join(stage,'recovered.json'));
    }
  }

  async restore(id:string,validate?:(stage:string)=>Promise<void>){
    if(!/^\d+-[a-f0-9]{8}$/.test(id))throw new AppError(400,'版本不存在');
    const base='versions/'+id+'/';
    const meta=JSON.parse(await readFile(await this.path(base+'version.json'),'utf8'));
    const invalid=()=>new AppError(409,'版本不完整，已停止恢复');
    if(meta.id!==id||!Array.isArray(meta.files)||![undefined,2].includes(meta.format))throw invalid();
    if(meta.format===2&&createHash('sha256').update(JSON.stringify(meta.files)).digest('hex')!==meta.checksum)throw invalid();
    const current=await this.files('',['exports','previews']);
    if(!meta.format&&(meta.files.length>=2000||current.some(f=>f.path.split('/').length>7)))throw invalid();
    const stage=await mkdtemp(join(this.root,'.restore-'));
    const moved:string[]=[],installed:string[]=[];
    let cleanup=true;
    try{
      const wanted=new Set<string>();
      for(const f of meta.files){
        const path:string=f.path;
        if(typeof path!=='string'||path.includes('\\')||path.split('/').some(s=>!s||s.startsWith('.')||['versions','node_modules'].includes(s)))throw invalid();
        if(/^(exports|previews)\//.test(path))continue;
        if(wanted.has(path))throw invalid();
        wanted.add(path);
        const source=await this.path(base+(meta.format?'data/':'')+path);
        const target=join(stage,'next',path);
        await mkdir(dirname(target),{recursive:true});
        await copyFile(source,target);
        if((await lstat(target)).size!==f.bytes||(meta.format&&await fileDigest(target)!==f.sha256))throw invalid();
      }
      await validate?.(join(stage,'next'));
      await writeFile(join(stage,'journal.tmp'),JSON.stringify({id,current,wanted:[...wanted]}));
      await rename(join(stage,'journal.tmp'),join(stage,'journal.json'));
      for(const f of current){
        const backup=join(stage,'old',f.path);
        await mkdir(dirname(backup),{recursive:true});
        await rename(await this.path(f.path),backup);
        moved.push(f.path);
      }
      for(const path of wanted){
        const target=await this.path(path,true);
        await copyFile(join(stage,'next',path),target,constants.COPYFILE_EXCL);
        installed.push(path);
      }
      await writeFile(join(stage,'committed'),'ok');
      return {restored:id};
    }catch(error){
      cleanup=false;
      for(const path of installed.reverse())await rm(await this.path(path));
      for(const path of moved.reverse())await rename(join(stage,'old',path),await this.path(path,true));
      cleanup=true;
      throw error;
    }finally{if(cleanup)await rm(stage,{recursive:true,force:true})}
  }
}
