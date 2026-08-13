import { useEffect, useMemo, useState } from 'react'
import type { DirectorDocument, Shot, VisualTarget } from '../director/types'
import { hyperframesPreviewUrl } from '../api/studio'

interface Props { projectId?:string; document:DirectorDocument|null; previewRevision?:string|number; currentSceneId?:string;currentShotId?:string;onScene:(id:string)=>void;onShot:(sceneId:string,shotId:string)=>void;onTarget:(sceneId:string,targetId:string)=>void;onEdit:(instruction:string,sceneId:string,shotId?:string)=>void|Promise<void>;compileState?:string;qualityIssues?:Array<{severity:string;message:string;sceneId?:string;shotId?:string}> }

export default function Preview({projectId,document,previewRevision=0,currentSceneId,currentShotId,onScene,onShot,onTarget,onEdit,compileState,qualityIssues=[]}:Props){
  const scene=document?.scenes.find(s=>s.id===currentSceneId)||document?.scenes[0]
  const shot=scene?.shots.find(s=>s.id===currentShotId)||scene?.shots[0]
  const [instruction,setInstruction]=useState('')
  const [editing,setEditing]=useState(false)
  const src=useMemo(()=>projectId?`${hyperframesPreviewUrl(projectId)}?revision=${encodeURIComponent(previewRevision)}`:'',[projectId,previewRevision])
  useEffect(()=>{if(scene&&!currentSceneId)onScene(scene.id)},[scene,currentSceneId,onScene])
  if(!document||!scene)return <div className="director-empty">AI 导演完成故事与镜头规划后，HyperFrames 预览会出现在这里。</div>
  return <div className="director-preview">
    <div className="director-statusbar"><span>HyperFrames HTML · 渲染真相</span><b>{compileState||'已编译'}</b>{qualityIssues.length>0&&<em>{qualityIssues.length} 个检查项</em>}</div>
    <div className="director-player"><iframe title="HyperFrames preview" src={src}/><div className="director-overlay"><span>场景 {scene.order} · {scene.title}</span><strong>{shot?.type} / {shot?.framing}</strong><small>唯一焦点：{shot?.primaryFocusId}</small></div></div>
    <div className="director-inspector">
      <div><label>当前场景</label><select value={scene.id} onChange={e=>onScene(e.target.value)}>{document.scenes.map(s=><option key={s.id} value={s.id}>{s.order}. {s.title}</option>)}</select></div>
      <div><label>当前镜头</label><select value={shot?.id} onChange={e=>onShot(scene.id,e.target.value)}>{scene.shots.map(s=><option key={s.id} value={s.id}>{s.order}. {shotLabel(s)}</option>)}</select></div>
      <div><label>主焦点</label><select value={shot?.primaryFocusId} onChange={e=>onTarget(scene.id,e.target.value)}>{scene.targets.map(t=><option key={t.id} value={t.id}>{targetLabel(t)}</option>)}</select></div>
      <div className="director-edit"><input disabled={editing} value={instruction} onChange={e=>setInstruction(e.target.value)} onKeyDown={async e=>{if(e.key==='Enter'&&instruction.trim()&&!editing){setEditing(true);try{await onEdit(instruction.trim(),scene.id,shot?.id);setInstruction('')}finally{setEditing(false)}}}} placeholder="例如：这个数字多停一秒 / 推近更克制"/><button disabled={editing} onClick={async()=>{if(instruction.trim()&&!editing){setEditing(true);try{await onEdit(instruction.trim(),scene.id,shot?.id);setInstruction('')}finally{setEditing(false)}}}}>{editing?'AI 重写并编译中…':'导演修改'}</button></div>
    </div>
  </div>
}

export const shotLabel=(shot:Shot)=>({establishing:'建立全景',push_in:'推近重点',pull_out:'拉远总结',pan:'横向探索',follow:'目标跟随',data_reveal:'数据揭示',focus_hold:'焦点停留',comparison:'对比切换',continuous:'连续衔接'}[shot.type])
export const targetLabel=(target:VisualTarget)=>String(target.content.text||target.content.title||target.content.value||target.id)
