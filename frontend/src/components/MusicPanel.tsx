import type { DirectorDocument } from '../director/types'

interface Props { projectId?:string; document:DirectorDocument|null; busy:boolean; onUpload:(file:File)=>Promise<void>; onChange:(patch:{musicEnabled?:boolean;musicVolume?:number;duckUnderNarration?:boolean})=>Promise<void> }

export default function MusicPanel({projectId,document,busy,onUpload,onChange}:Props){
  const music=document?.audioPlan.music
  return <div className="music-panel col gap-12">
    <div className="spread"><strong>配乐计划</strong><span className={music?.enabled?'quality-pass':'dim'}>{music?.enabled?'已进入 HyperFrames':'未启用'}</span></div>
    <p className="dim">配乐由 HyperFrames 媒体轨道控制，旁白期间按导演文档设置压低音量。</p>
    <label className="btn is-primary" style={{textAlign:'center',cursor:projectId&&!busy?'pointer':'not-allowed'}}>
      {busy?'正在上传并编译…':'上传配乐'}
      <input hidden type="file" accept="audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg" disabled={!projectId||busy} onChange={e=>{const file=e.target.files?.[0];if(file)void onUpload(file);e.currentTarget.value=''}}/>
    </label>
    {music?.assetPath&&<small>资源：{music.assetPath} · 音量 {Math.round(music.volume*100)}% · {music.duckUnderNarration?'旁白自动压低':'固定音量'}</small>}
    {music?.assetPath&&<><label>配乐音量 {Math.round(music.volume*100)}%<input style={{width:'100%'}} type="range" min="0" max="0.6" step="0.01" value={music.volume} onChange={e=>void onChange({musicVolume:Number(e.target.value)})}/></label><label><input type="checkbox" checked={music.enabled} onChange={e=>void onChange({musicEnabled:e.target.checked})}/> 启用配乐</label><label><input type="checkbox" checked={music.duckUnderNarration} onChange={e=>void onChange({duckUnderNarration:e.target.checked})}/> 旁白期间自动压低</label></>}
  </div>
}
