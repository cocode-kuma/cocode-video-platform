import type { DirectorDocument } from '../director/types'
import { shotLabel } from './Preview'
export default function ShotTimeline({document,sceneId,shotId,onSelect}:{document:DirectorDocument;sceneId?:string;shotId?:string;onSelect:(sceneId:string,shotId:string)=>void}){
 const total=Math.max(.1,document.meta.durationSec)
 return <div className="shot-timeline"><div className="shot-timeline__ruler"><span>0s</span><span>{(total/2).toFixed(1)}s</span><span>{total.toFixed(1)}s</span></div><div className="shot-timeline__track">{document.scenes.flatMap(scene=>scene.shots.map(shot=><button key={shot.id} className={shot.id===shotId?'is-active':scene.id===sceneId?'is-scene':''} style={{width:`${Math.max(3,shot.durationSec/total*100)}%`}} onClick={()=>onSelect(scene.id,shot.id)} title={`${scene.title} · ${shotLabel(shot)} · ${shot.durationSec}s`}><span>{shotLabel(shot)}</span><small>{shot.durationSec.toFixed(1)}s · {shot.primaryFocusId}</small></button>))}</div></div>
}
