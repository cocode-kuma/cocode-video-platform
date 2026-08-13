// 后端 API 客户端：流式文档生成/修改 + 项目 + TTS + 导出

import type { Project, SSEEvent, SubtitleConfig, TtsAudio, Voice } from './types'
import type { DirectorDocument, HyperFramesEffectCatalog, RenderTask } from '../director/types'
import { streamSSE } from '../lib/sse'
import { authHeaders } from '../lib/auth'

const BASE = '/api'

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = { ...(init?.headers as Record<string, string> | undefined), ...authHeaders() }
  const resp = await fetch(`${BASE}${path}`, { ...init, headers })
  if (!resp.ok) {
    const payload = await resp.json().catch(() => null) as {detail?:string}|null
    throw new Error(payload?.detail || `HTTP ${resp.status}`)
  }
  return resp.json() as Promise<T>
}

// ---------- 流式生成 ----------
export function streamDoc(
  body: { topic: string; aspect?: string; theme?: string; context?: string; template?: string; projectId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/doc`, body, onEvent, signal)
}

export function streamDocEdit(
  body: { projectId: string; instruction: string; sceneId?: string; shotId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/doc-edit`, body, onEvent, signal)
}

// ---------- V1 读取兼容（仅用于显式迁移旧项目） ----------
export async function pageAction(
  projectId: string,
  action: 'delete' | 'move' | 'duplicate',
  index: number,
  target?: number,
): Promise<{ ok: boolean; project: Project }> {
  return json(`/generate/projects/${projectId}/page-action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, index, target }),
  })
}

// ---------- 项目 CRUD ----------
export const listProjects = () => json<Project[]>(`/projects`)
export const getProject = (id: string) => json<Project>(`/projects/${id}`)
export const createProject = (title?: string, topic?: string, theme?: string) =>
  json<Project>(`/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, topic, theme }),
  })
export const updateProject = (id: string, body: Partial<Record<string, unknown>>) =>
  json<Project>(`/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
export const deleteProject = (id: string) =>
  json<{ ok: boolean }>(`/projects/${id}`, { method: 'DELETE' })

// ---------- 版本历史 + 撤销 ----------
export interface VersionItem {
  id: string
  label: string
  created_at: string
}
export const listVersions = (id: string) => json<VersionItem[]>(`/projects/${id}/versions`)
export const restoreVersion = (id: string, vid: string) =>
  json<Project>(`/projects/${id}/versions/${vid}/restore`, { method: 'POST' })
export const undoProject = (id: string) => json<Project>(`/projects/${id}/undo`, { method: 'POST' })

// ---------- TTS ----------
export const getVoices = () => json<Voice[]>(`/tts/voices`)
export function generateTTS(projectId: string, voice: string, speed: number) {
  const q = new URLSearchParams({ project_id: projectId, voice, speed: String(speed) })
  return json<{ audios: TtsAudio[]; voice: string; speed: number }>(`/tts?${q}`, {
    method: 'POST',
  })
}

// ---------- 文章转视频 ----------
export interface ArticleFetch {
  title: string
  text: string
  chars: number
}
export const fetchArticle = (url: string) =>
  json<ArticleFetch>(`/article/fetch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })

// ---------- 导出 ----------
export const exportSourceUrl = (id: string) => `${BASE}/export/source/${id}`
export const hyperframesPreviewUrl = (id: string) => `${BASE}/hyperframes/${id}/hyperframes/index.html`
export const compileHyperFrames = (id: string, affectedSceneIds?: string[]) => json<Record<string, unknown>>(`/hyperframes/${id}/compile${affectedSceneIds?.length ? `?${affectedSceneIds.map((scene) => `affected_scene_ids=${encodeURIComponent(scene)}`).join('&')}` : ''}`, { method:'POST', body:'{}' })
export interface EditAndCompileResult { project_id:string;revision:number;document:DirectorDocument;affectedSceneIds:string[];compile:{compilationHash:string;changedScenes:string[]};quality:Record<string,unknown>;preview:{url:string;compilationHash:string} }

export function getHyperFramesEffectCatalog(): Promise<HyperFramesEffectCatalog> {
  return json('/hyperframes/effects/catalog')
}
export const editAndCompile = (id:string, body:{instruction:string;sceneId?:string;shotId?:string;expectedRevision:number;usePro?:boolean;qualityMode?:'semantic'|'full'}) => json<EditAndCompileResult>(`/hyperframes/${id}/edit-and-compile`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({instruction:body.instruction,scene_id:body.sceneId,shot_id:body.shotId,expected_revision:body.expectedRevision,use_pro:body.usePro||false,quality_mode:body.qualityMode||'semantic'})})
export async function uploadHyperFramesAsset(id:string,kind:'music'|'image',file:File){const q=new URLSearchParams({kind,filename:file.name});return json<{assetPath:string;project:Project}>(`/hyperframes/${id}/assets?${q}`,{method:'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:file})}
export const updateHyperFramesAudioPlan=(id:string,patch:{musicEnabled?:boolean;musicVolume?:number;duckUnderNarration?:boolean;watermark?:boolean})=>{const q=new URLSearchParams();Object.entries(patch).forEach(([k,v])=>{if(v!==undefined)q.set(k.replace(/[A-Z]/g,m=>`_${m.toLowerCase()}`),String(v))});return json<{project:Project}>(`/hyperframes/${id}/audio-plan?${q}`,{method:'PATCH',body:'{}'})}
export const startHyperFramesPreview = (id: string) => json<{ok:boolean;embedUrl:string;studioUrl:string}>(`/hyperframes/${id}/preview`, {method:'POST',body:'{}'})
export const qualityCheck = (id: string, draftRender=false) => json<Record<string, any>>(`/hyperframes/${id}/quality?draft_render=${draftRender}`, {method:'POST',body:'{}'})
export const createRender = (id: string, quality:'draft'|'standard'|'high') => json<RenderTask>(`/hyperframes/${id}/renders?quality=${quality}`, {method:'POST',body:'{}'})
export const getRender = (taskId: string) => json<RenderTask>(`/hyperframes/tasks/${taskId}`)
export const cancelRender = (taskId: string) => json<RenderTask>(`/hyperframes/tasks/${taskId}`, {method:'DELETE'})

// ---------- 字幕样式默认值 ----------
export const DEFAULT_SUBTITLE: SubtitleConfig = {
  enabled: true,
  font: 'identity',
  color: '#FFFFFF',
  size: 38,
  position: 'bottom',
  background: 'rgba(0,0,0,0.72)',
  dual: false,
}

// ---------- 文档辅助 ----------
export function emptyDocument(topic: string, aspect: string): DirectorDocument {
  const dims = aspect === '9:16' ? { width: 720, height: 1280 } : aspect === '1:1' ? { width: 1080, height: 1080 } : { width: 1280, height: 720 }
  return {
    version: 2,
    meta: { title: topic || '未命名视频', topic, aspect: aspect as DirectorDocument['meta']['aspect'], fps: 30, durationSec:1, language:'zh-CN', ...dims },
    visualIdentity:{name:'Editorial Signal',stylePrompt:'温暖编辑叙事',colors:{background:'#11100E',surface:'#211E19',foreground:'#F4EFE5',muted:'#BEB5A6',accent:'#E8753D'},typography:{display:'Bricolage Grotesque',body:'IBM Plex Serif',data:'IBM Plex Mono'},compositionRules:[],motionLanguage:[],avoid:[]},
    story:[],scenes:[],audioPlan:{voice:'mimo_default',speed:.92,visualLeadSec:.35,narrationGain:1,music:{enabled:false,assetPath:null,volume:.16,duckUnderNarration:true},captionStyle:{enabled:true,font:'identity',color:'#FFFFFF',size:38,position:'bottom',background:'rgba(0,0,0,0.72)',dual:false},watermark:true},
  }
}
