import React,{useEffect,useRef,useState} from 'react';
import {Film,Play,Star,Pin,Copy,RotateCcw,Paperclip,Trash2,LoaderCircle} from 'lucide-react';
import type {Project} from '../../../shared/contracts.js';

export function useStored<T>(key:string,initial:T,session=false){
 const [value,set]=useState<T>(()=>{
   try{return JSON.parse((session?sessionStorage:localStorage).getItem(key)??'null')??initial}catch{return initial}
 });
 useEffect(()=>{try{(session?sessionStorage:localStorage).setItem(key,JSON.stringify(value))}catch{}},[key,value,session]);
 return [value,set] as const;
}
export function Tool({label,children,...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&{label:string}){
 return <button type="button" title={label} aria-label={label} className="vf-tool" {...props}>{children}</button>
}
export function Count({value}:{value:number}){
 const [n,set]=useState(value);
 const previous=useRef(value);
 useEffect(()=>{
   const from=previous.current;previous.current=value;
   if(!Number.isFinite(value)||from===value||matchMedia('(prefers-reduced-motion: reduce)').matches){set(value);return}
   const start=performance.now();let id=0;
   function draw(t:number){const f=Math.min(1,Math.max(0,(t-start)/360));set(f===1?value:Math.round(value+(from-value)*(1-f)**3));if(f<1)id=requestAnimationFrame(draw)}
   id=requestAnimationFrame(draw);return ()=>cancelAnimationFrame(id)
 },[value]);
 return <span className="vf-count">{n}</span>
}
export function Cover({project}:{project:Project}){
 const video=project.renders.filter(r=>r.status==='completed'&&r.video).at(-1);
 const image=project.assets?.find(a=>a.kind==='image');
 const [failed,setFailed]=useState(false);
 const ref=useRef<HTMLVideoElement>(null);
 const [near,setNear]=useState(false);
 useEffect(()=>{
   const el=ref.current;if(!el)return;
   const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting)setNear(true);else el.pause()});
   observer.observe(el);return ()=>observer.disconnect()
 },[video?.id]);
 if(video&&!failed)return <video className="vf-cover" aria-hidden="true" ref={ref} muted playsInline loop preload="metadata"
    src={near?'/api/projects/'+project.id+'/video/'+video.id+'#t=0.1':undefined} onError={()=>setFailed(true)}
    onPointerEnter={e=>{if(e.pointerType==='mouse'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)void e.currentTarget.play().catch(()=>{})}}
    onPointerLeave={e=>e.currentTarget.pause()}/>;
 if(image&&!failed)return <img className="vf-cover" alt="" loading="lazy" onError={()=>setFailed(true)} src={'/api/projects/'+project.id+'/assets/'+image.id}/>;
 return <span className="vf-cover vf-placeholder"><Film size={32}/></span>
}
export function LibraryActions({star,pin,toggle,duplicate,preview,retry,busy}:{
 star:boolean;pin:boolean;toggle:(key:'star'|'pin')=>void;duplicate:()=>void;preview?:()=>void;retry?:()=>void;busy:boolean}){
 return <div className="vf-actions">
  {preview&&<Tool label="预览成片" onClick={preview}><Play/></Tool>}
  <Tool label={star?'取消收藏':'收藏'} aria-pressed={star} onClick={()=>toggle('star')}><Star/></Tool>
  <Tool label={pin?'取消置顶':'置顶'} aria-pressed={pin} onClick={()=>toggle('pin')}><Pin/></Tool>
  <Tool label="复制项目" disabled={busy} onClick={duplicate}><Copy/></Tool>
  {retry&&<Tool label="重试失败任务" disabled={busy} onClick={retry}><RotateCcw/></Tool>}
 </div>
}
export function Upload({busy,upload}:{busy:boolean;upload:(files:FileList|null)=>void}){
 const ref=useRef<HTMLInputElement>(null);
 return <><input ref={ref} hidden multiple type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,audio/*,.srt,.vtt,.json,.tsx,.ts,.jsx,.js,.css,.txt,.md"
   onChange={e=>{upload(e.target.files);e.target.value=''}}/>
 <Tool disabled={busy} label="添加素材" onClick={()=>ref.current?.click()}>{busy?<LoaderCircle className="spin"/>:<Paperclip/>}</Tool></>
}
export function Assets({project,busy,remove}:{project?:Project;busy:boolean;remove:(id:string)=>void}){
 if(!project?.assets?.length)return null;
 return <div className="vf-assets">{project.assets.map(a=>{
  const url='/api/projects/'+project.id+'/assets/'+a.id;
  return <div key={a.id}>{a.kind==='image'?<img alt="" src={url}/>:a.kind==='video'?<video muted playsInline preload="metadata" src={url+'#t=0.1'}/>:<Paperclip size={16}/>}
   <span title={a.name}>{a.name}</span><Tool label={'移除 '+a.name} disabled={busy} onClick={()=>remove(a.id)}><Trash2/></Tool></div>
 })}</div>
}
