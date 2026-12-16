import React, { useEffect, useRef, useState } from "react";
import {useStored,Tool,Assets,Upload,Cover,LibraryActions,Count} from './StudioKit.js';
import {Columns2,Grid2X2,List,PanelLeftClose,Maximize2} from 'lucide-react';
import {PromptPolish} from './PromptPolish.js';
import { createRoot } from "react-dom/client";
import {flushSync} from "react-dom";

function switchSurface(action:()=>void){
  if(!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return action();
  document.startViewTransition(()=>flushSync(action));
}
import {
  Eye, EyeOff, Undo2, Moon, SlidersHorizontal, House, FolderOpen, UserRound, Bell,
  Copy,
  ListChecks,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft, ChevronRight, ChevronDown,
  Clapperboard,
  Clock,
  Download,
  Film,
  Folder,
  Layers,
  MessageSquare,
  LoaderCircle,
  LogOut,
  Play,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
  PanelLeft,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Camera,
  Monitor,
  Smartphone,
  Square,
  Sun,
  Pencil,
} from "lucide-react";
import type {
  Brief,
  Message,
  OfficialQuotaSummary,
  Project,
  QuotaSummary,
  RenderRecord,
  Scene,
  User,
} from "../../../shared/contracts.js";
import { activeStatus } from "../../../shared/contracts.js";
import { StudioSelect } from "./StudioSelect.js";
import {AgentMessage,ToolActivity,conversationItems} from './AgentMessage.js';
import {ArtifactPreview,FinalVideo} from './ArtifactPreview.js';
import { ReviewPlayer, goToVideoTime } from './ReviewPlayer.js';
import { ReviewNotes, type ReviewDraft } from './ReviewNotes.js';
import { reviewTime } from '../../../shared/review-timeline.js';
import { ProjectMenu } from "./ProjectMenu.js";
import { workflows } from '../../../shared/workflows.js';
import { applyJobUpdate, mergeProjectIndex, mergeProjectSnapshot } from './project-state.js';

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
type Usage = QuotaSummary & {
  generated: number;
  attempts: number;
  today: number;
  dailyLimit: number;
  invitePromo?: { limit: number; completed: number; reserved: number; remaining: number };
};
function elapsedLabel(createdAt:string,completedAt?:string){
  const seconds=Math.max(0,Math.floor((Date.parse(completedAt??createdAt)-Date.parse(createdAt))/1000));
  return seconds<60?`${seconds} 秒`:`${Math.floor(seconds/60)} 分 ${seconds%60} 秒`;
}
async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?:AbortSignal,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Cocode-Request": "studio",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
    signal,
  });
  const data = await response.json().catch(error => {
    if (signal?.aborted) throw error;
    return undefined;
  });
  if (!response.ok)
    throw new ApiError(response.status, data?.error || (response.status >= 500 ? "暂时连接不上工作室服务，请稍后重试" : "请求失败"));
  if (data === undefined) throw new ApiError(502, "工作室服务返回异常，请稍后重试");
  return data;
}
const cameraNames: Record<string, string> = {
  push: "缓慢推进",
  pull: "镜头拉远",
  pan: "水平摇镜",
  truck: "横向移镜",
  static: "固定镜头",
};
const transitionNames: Record<string, string> = {
  fade: "淡入淡出",
  dissolve: "叠化",
  wipe: "擦除",
  cut: "剪辑",
};
const suggestions = [
  {
    label: "产品宣传片",
    tag: "PRODUCT",

    prompt:
      "制作一支30秒的未来科技耳机宣传片，以悬浮的产品、精密细节与声波为视觉线索，从安静的开场逐步推向节奏高潮。",
    tone: "lime",
  },
  {
    label: "品牌故事",
    tag: "BRAND STORY",

    prompt:
      "为独立咖啡品牌创作30秒品牌故事，从第一缕晨光到一杯咖啡，用温暖的色彩和从容的镜头传递日常中的小美好。",
    tone: "orange",
  },
  {
    label: "宇宙科普",
    tag:"SPACE",tone:"sky",prompt:"用30秒从太空俯瞰地球，解释大气层的蓝色辉光，配上简洁旁白。",
  },
  {
    label: "建筑短片",
    tag: "SOCIAL",

    prompt:
      "做一个15秒的建筑设计展预告，鲜明配色、大胆字体、快速但清晰的镜头节奏，结尾留下“让灵感发生”。",
    tone: "purple",
  },
];
function Brand() {
  const id=React.useId();

  return (
    <div className="brand forge-brand">
<svg aria-hidden="true" className="forge-symbol" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id={id+"sky"} x2=".65" y2="1"><stop stopColor="#41d9ff"/><stop offset="1" stopColor="#0361ed"/></linearGradient>
    <linearGradient id={id+"fold"} x1=".7" y1="0" x2=".35" y2="1"><stop stopColor="#8574ff"/><stop offset=".55" stopColor="#364ffa"/><stop offset="1" stopColor="#06339f"/></linearGradient>
  </defs>
  <path fill={"url(#"+id+"sky)"} d="M3 12Q1 8 6 8H17Q21 8 23 12L38 45L32 57H29Q25 57 23 53Z"/>
  <path fill={"url(#"+id+"fold)"} d="M23 53Q26 57 29 49L44 12Q46 8 50 8H60Q63 8 61 12L41 53Q39 57 35 57H29Q25 57 23 53Z"/>
  <path fill="#168bff" d="M50 43Q50 40 53 42L62 48Q64 49.5 62 51L53 57Q50 59 50 56Z"/>
</svg>
      <span>
        VideoForge<span className="brand-by">COCODE STUDIO</span>
      </span>
    </div>
  );
}
function chooseFrame(card:HTMLButtonElement,input:HTMLTextAreaElement|null){
  if(!input)return;
  input.focus({preventScroll:true});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const from=card.getBoundingClientRect(),to=input.getBoundingClientRect();
  const frame=new Image();
  frame.src=card.querySelector('video')!.poster;
  frame.alt='';
  Object.assign(frame.style,{position:'fixed',pointerEvents:'none',zIndex:'12',left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',borderRadius:'16px',objectFit:'cover',transformOrigin:'top left'});
  document.body.append(frame);
  const flight=frame.animate([{opacity:.85,transform:'none'},{opacity:0,transform:'translate('+(to.left+16-from.left)+'px,'+(to.top+16-from.top)+'px) scale(.16)'}],{duration:480,easing:'cubic-bezier(.2,.74,.24,1)'});
  flight.onfinish=flight.oncancel=()=>frame.remove();
  input.animate([{opacity:.2,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:420,easing:'ease-out'});
}
function InspirationRail({home,openIdeas,children}:{home:boolean;openIdeas:()=>void;children:React.ReactNode}){
  const rail=useRef<HTMLDivElement>(null);
  const drag=useRef<{x:number;left:number;id:number}|null>(null);
  const moved=useRef(false);
  const [edges,setEdges]=useState({first:true,last:false});
  function sync(){
    const el=rail.current;
    if(!el)return;
    const first=el.scrollLeft<1,last=el.scrollWidth-el.clientWidth-el.scrollLeft<1;
    setEdges(prev=>prev.first===first&&prev.last===last?prev:{first,last});
  }
  useEffect(()=>{
    if(home||!rail.current)return;
    const observer=new ResizeObserver(sync);
    observer.observe(rail.current);
    return ()=>observer.disconnect();
  },[home]);
  function step(direction:number){
    const el=rail.current!;
    const stride=el.children[1].getBoundingClientRect().left-el.children[0].getBoundingClientRect().left;
    el.scrollBy({left:stride*direction,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function end(e:React.PointerEvent<HTMLDivElement>){
    if(drag.current?.id!==e.pointerId)return;
    drag.current=null;
    delete e.currentTarget.dataset.dragging;
  }
  return <>
    <div className="start-label">灵感推荐{home&&<button className="view-scripts" onClick={openIdeas}>查看脚本 <ArrowRight size={15}/></button>}{!home&&<div className="rail-actions">
      <button aria-label="上一组灵感" disabled={edges.first} onClick={()=>step(-1)}><ChevronLeft size={18}/></button>
      <button aria-label="下一组灵感" disabled={edges.last} onClick={()=>step(1)}><ChevronRight size={18}/></button>
    </div>}</div>
    <div ref={rail} data-first={edges.first} data-last={edges.last} className="inspiration-grid" role="group" aria-label="视频灵感" onScroll={home?undefined:sync}
      onPointerDown={e=>{
        moved.current=false;
        if(!home&&e.pointerType==='mouse'&&e.button===0)drag.current={x:e.clientX,left:e.currentTarget.scrollLeft,id:e.pointerId};
      }}
      onPointerMove={e=>{
        const start=drag.current,el=e.currentTarget;
        if(!start||start.id!==e.pointerId)return;
        if(!e.buttons){end(e);return}
        const dx=e.clientX-start.x;
        if(!moved.current&&Math.abs(dx)<6)return;
        if(!moved.current){el.setPointerCapture(e.pointerId);el.dataset.dragging='true';moved.current=true}
        el.scrollLeft=start.left-dx;
      }}
      onDragStart={e=>e.preventDefault()} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onClickCapture={e=>{if(moved.current&&e.detail){e.preventDefault();e.stopPropagation()}}}
      onKeyDown={e=>{
        if(home||!['ArrowLeft','ArrowRight'].includes(e.key))return;
        const cards=Array.from(e.currentTarget.querySelectorAll('button'));
        const next=cards[cards.indexOf(e.target as HTMLButtonElement)+(e.key==='ArrowLeft'?-1:1)];
        if(next){e.preventDefault();next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',inline:'nearest'})}
      }}>{children}</div>
  </>
}
function Reel({index}:{index:number}){
  const ref=useRef<HTMLVideoElement>(null);
  useEffect(()=>{
    const video=ref.current!,card=video.closest('button')!;
    const reduce=matchMedia('(prefers-reduced-motion: reduce), (hover: none)');
    function stop(){video.pause();card.style.removeProperty('--played');card.style.removeProperty('transform')}
    function play(){
      if(reduce.matches||document.hidden)return;
      if(!video.src)video.src='/reel'+index+'.mp4';
      void video.play().catch(()=>{});
    }
    function tilt(e:PointerEvent){
      if(reduce.matches)return;
      const r=card.getBoundingClientRect();
      card.style.transform='perspective(800px) rotateX('+(4-8*(e.clientY-r.top)/r.height)+'deg) rotateY('+(8*(e.clientX-r.left)/r.width-4)+'deg) translateY(-4px)';
    }
    card.addEventListener('pointerenter',play);
    card.addEventListener('pointermove',tilt);
    card.addEventListener('pointerleave',stop);
    document.addEventListener('visibilitychange',stop);
    reduce.addEventListener('change',stop);
    return ()=>{stop();card.removeEventListener('pointerenter',play);card.removeEventListener('pointermove',tilt);card.removeEventListener('pointerleave',stop);document.removeEventListener('visibilitychange',stop);reduce.removeEventListener('change',stop)};
  },[index]);
  return <video ref={ref} onTimeUpdate={e=>{const v=e.currentTarget;if(!v.paused&&v.duration)v.closest("button")?.style.setProperty("--played",String(v.currentTime/v.duration))}} muted playsInline loop preload="none" aria-hidden="true" poster={'/reel'+index+'.jpg'}/>;
}
function Art(){
  return <div className="story-strip" aria-hidden="true">
    {[0,1,2].map(i=><div key={i}><img src={'/reel'+i+'.jpg'} alt=""/></div>)}
  </div>
}
function Auth({ onAuth }: { onAuth: (u: User) => void }) {
  const [providers, setProviders] = useState({officialSso:false,officialOnly:false});
  useEffect(() => { api<{officialSso:boolean;officialOnly:boolean}>('/auth/providers').then(setProviders).catch(()=>{}); }, []);
  const [visible,setVisible]=useState(false);
  const officialError = new URLSearchParams(location.search).get("official_error");
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(() => {
      switch (officialError) {
        case "invite":
          return "首次使用官网账号注册时，请先切换到免费注册并填写邀请码 kuma。";
        case "state":
          return "登录校验未通过。请从 http://localhost:3088 发起登录后重试。";
        case "token":
          return "官网登录未完成，请确认官网已部署授权接口后重试。";
        case "profile":
          return "已取得官网令牌，但读取账号资料失败。请检查官网用户信息接口权限或账号资料。";
        case "account":
          return "官网授权成功，但积分或项目权限同步失败，请联系管理员检查账号权限与官网积分服务。";
        default:
          return "";
      }
    }),
    [inviteCode, setInviteCode] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      onAuth(
        await api<User>(
          `/auth/${register ? "register" : "login"}`,
          "POST",
          values,
        ),
      );
      history.replaceState(null, "", "/studio");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function officialLogin() {
    if (!providers.officialOnly && register && !inviteCode.trim()) {
      setError("新账号请先填写邀请码 kuma；已有官网账号可切换到登录后直接登录。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { authorizeUrl } = await api<{ authorizeUrl: string }>(
        "/auth/official/start",
        "POST",
        { inviteCode: register ? inviteCode : "" },
      );
      window.location.assign(authorizeUrl);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-story">
        <Brand />
        <div className="auth-heading">

          <h1>
            让灵感，
            <br />
            成为下一部<span>作品。</span>
          </h1>
          <p>
            从一句想法到完整视频。
            <br />
            你的创意，交给懂叙事的 AI 导演。
          </p>
        </div>
        <Art />

        <footer>cocode 酷码工作室 · Cocode Studio VideoForge</footer>
      </section>
      <section className="auth-form-side">

        <div className="auth-form-wrap">
          <div className="compact-brand"><Brand /></div>

          <h2>{register ? "开启你的创作之旅" : "欢迎回到工作室"}</h2>
          <p>
            {register
              ? "新账号需要邀请码 kuma；同一注册 IP 共享 5 个成功视频名额。"
              : providers.officialSso ? "使用酷码官网账号登录，VIP 身份和积分由官网统一管理。" : "登录此设备上的本地账号，继续你的创作。"}
          </p>
          {(providers.officialSso || providers.officialOnly) && <button
            className="official-login-button"
            type="button"
            onClick={() => void officialLogin()}
            disabled={!providers.officialSso || busy}
          >
            <Sparkles size={16} /> {providers.officialSso ? "使用官网账号登录" : "官网登录待配置"}
          </button>}
          {providers.officialOnly && error && <div className="form-error" role="alert">{error}</div>}
          {providers.officialOnly && <p><a href="https://www.kuma2.cn/account/register.html">注册官网账号</a> · <a href="https://www.kuma2.cn/account/membership.html">查看 VIP 与积分</a></p>}
          {!providers.officialOnly && <>
          {providers.officialSso && <div className="auth-divider"><span>或使用本地开发账号</span></div>}
          {!providers.officialSso && <div className="auth-local-note"><Layers size={16}/><span>本地账号与官网独立。首次使用请免费注册，邀请码 <strong>kuma</strong>。</span></div>}
          <form onSubmit={submit}>
            {register && (
              <label>
                怎么称呼你
                <input
                  name="name"
                  placeholder="你的名字"
                  required
                  maxLength={40}
                  autoComplete="name"
                />
              </label>
            )}
            {register && (
              <label>
                邀请码
                <input
                  name="inviteCode"
                  placeholder="请输入邀请码"
                  required
                  maxLength={80}
                  autoComplete="off"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                />
              </label>
            )}
            <label>
              邮箱地址
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                required
                autoComplete="email"
                maxLength={254}
              />
            </label>
            <label>
              密码
              <span className="password-field"><input
                type={visible?"text":"password"}
                aria-label="密码"
                name="password"
                placeholder="至少 10 个字符"
                required
                minLength={10}
                maxLength={128}
                autoComplete={register ? "new-password" : "current-password"}
              /><button type="button" aria-label={visible?"隐藏密码":"显示密码"} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span>
            </label>
            {error && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
            <button className="primary auth-submit" disabled={busy}>
              {busy ? (
                <LoaderCircle className="spin" size={18} />
              ) : (
                <>
                  {register ? "创建账号" : "进入工作室"}
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
          <div className="auth-switch">
            {register ? "已有本地账号？" : "第一次来到这里？"}
            <button
              onClick={() => {
                setVisible(false);setRegister(!register);
                setError("");
              }}
            >
              {register ? "立即登录" : "免费注册"}
            </button>
          </div>
          </>}

        </div>
        <footer>© {new Date().getFullYear()} cocode 酷码工作室</footer>
      </section>
    </div>
  );
}
function OfficialQuotaModal({
  official,
  onClose,
  onRefresh,
}: {
  official: OfficialQuotaSummary;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [accountRef, setAccountRef] = useState("");
  const [bindingCode, setBindingCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/billing/official/connect", "POST", {
        accountRef,
        bindingCode,
      });
      await onRefresh();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function sync() {
    setBusy(true);
    setError("");
    try {
      await api("/billing/official/sync", "POST");
      await onRefresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function disconnect() {
    setBusy(true);
    setError("");
    try {
      await api("/billing/official", "DELETE");
      await onRefresh();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <form
        className="modal official-modal"
        role="dialog"
        aria-modal="true"
        aria-label="酷码工作室会员与积分"
        onSubmit={connect}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="modal-close"
          type="button"
          aria-label="关闭"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <span className="modal-icon">
          <Sparkles size={24} />
        </span>
        <h2>酷码工作室会员与积分</h2>
        {official.connected ? (
          <>
            <p>
              当前使用酷码工作室账号 {official.label || official.externalUserId}。生成任务会从工作室会员积分中扣除。
            </p>
            <div className="official-summary">
              <strong>{official.plan || "官网会员"}</strong>
              <b>{official.availableUnits} 积分</b>
              <small>
                状态：{official.status === "active" ? "有效" : official.status === "expired" ? "已过期" : "已暂停"}
                {official.expiresAt
                  ? ` · 到期 ${new Date(official.expiresAt).toLocaleDateString("zh-CN")}`
                  : ""}
              </small>
            </div>
            {official.lastSyncedAt && (
              <small className="official-sync-time">
                最近同步：{new Date(official.lastSyncedAt).toLocaleString("zh-CN")}
              </small>
            )}
          </>
        ) : (
          <>
            <p>正式版本将直接使用已注册的酷码工作室账号。当前为开发联调模式，暂通过一次性绑定码模拟官网账号。</p>
            <label>
              酷码工作室账号或用户 ID
              <input
                autoFocus
                value={accountRef}
                onChange={(e) => setAccountRef(e.target.value)}
                placeholder="例如：user@example.com"
                maxLength={200}
                required
              />
            </label>
            <label>
              开发联调绑定码
              <input
                value={bindingCode}
                onChange={(e) => setBindingCode(e.target.value)}
                placeholder="从官网会员中心复制"
                maxLength={200}
                required
              />
            </label>
          </>
        )}
        {official.managed ? <div className="billing-catalog"><strong>官网管理员设置的积分规则</strong><small>15 秒：{official.videoCosts?.["15"] ?? "—"} · 30 秒：{official.videoCosts?.["30"] ?? "—"} · 60 秒：{official.videoCosts?.["60"] ?? "—"} · 其他视频：{official.videoCosts?.other ?? "—"} · 对话：{official.chatCost ?? "—"} 积分 / 次</small><small>以上为官网配置价格。任务先预占积分，实际结算请查看官网流水。</small><a href="https://www.kuma2.cn/account/membership.html" target="_blank" rel="noreferrer">官网充值积分与查看流水</a></div> : <div className="billing-catalog">
          <strong>本地创作积分</strong>
          <small>15 秒 1 积分，30 秒 2 积分，其他时长 4 积分。符合条件时优先使用邀请码免费名额。</small>
        </div>}
        {error && (
          <div className="form-error" role="alert">
            <AlertCircle size={16} />
            {error}
          </div>
        )}
        <div className="official-actions">
          {official.connected ? (
            <>
              <button className="secondary" type="button" onClick={() => void sync()} disabled={busy}>
                {busy ? "同步中…" : "立即同步"}
              </button>
              {!official.managed && <button className="text-danger" type="button" onClick={() => void disconnect()} disabled={busy}>
                解除绑定
              </button>}
            </>
          ) : (
            <button className="primary" disabled={busy}>
              {busy ? "绑定中…" : "绑定官网账号"} <ArrowRight size={17} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
function SceneCard({
  scene,
  start,
  onSelect,
  selected,
}: {
  scene: Scene;
  start: number;
  onSelect: () => void;
  selected: boolean;
}) {
  return (
    <button
      className={`scene-card ${selected ? "selected" : ""}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="scene-chapter-time"><Play size={12}/>{reviewTime(start)}</span>
      <strong className="scene-chapter-title">{scene.title}</strong>
      <span className="scene-chapter-duration">{scene.duration.toFixed(1)} 秒</span>
    </button>
  );
}
function App() {
  const [user,setUser]=useState<User|null>(null);
  const [booting,setBooting]=useState(true);
  useEffect(()=>{
    api<User|null>("/auth/session").then(setUser).catch(()=>{}).finally(()=>setBooting(false));
  },[]);
  if(booting)return <div className="boot"><Brand/><LoaderCircle className="spin"/></div>;
  if(!user)return <Auth onAuth={setUser}/>;
  return <SessionStudio key={user.id} user={user} setUser={setUser}/>;
}
function SessionStudio({user,setUser}:{user:User;setUser:(value:null)=>void}){
  const [theme,setTheme]=useState<'light'|'dark'>(()=>{try{return localStorage.getItem('videoforge-theme')==='dark'?'dark':'light'}catch{return 'light'}});
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('videoforge-theme',theme)}catch{ /* Theme remains in memory. */ }},[theme]);
  const
    [capabilities, setCapabilities] = useState({polish:undefined as boolean|undefined,narration:false,vision:false,mediaGeneration:false,stages:5,maxRepairs:2,voices:[] as {id:string;configured:boolean;voice:string}[]}),
    [projects, setProjects] = useState<Project[]>([]),
    [activeId, setActiveId] = useState<string | null>(null),
    [drafts,setDrafts]=useStored<Record<string,string>>("vf-draft:"+user.id,{},true),
    [specMode,setSpecMode]=useState<'auto'|'manual'>('auto'),
    [exportFps,setExportFps]=useState(30),
    [duration, setDuration] = useState<Brief['duration']>(30),
    [aspect, setAspect] = useState<Brief["aspect"]>("16:9"),
    [exportResolution,setExportResolution]=useState<"original"|"720p"|"1080p"|"4k">("1080p"),
    [style, setStyle] = useState<Brief["style"]>("cinematic"),
    [workflow, setWorkflow] = useState<NonNullable<Brief['workflow']>>('auto'),
    [sourceUrl, setSourceUrl] = useState(''),
    [narrationEnabled, setNarrationEnabled] = useState(false),
    [captionsEnabled, setCaptionsEnabled] = useState(false),
    [music, setMusic] = useState<NonNullable<Brief['music']>>('none'),
    [engine,setEngine]=useState<NonNullable<Brief['engine']>>('auto'),
    [taskMode,setTaskMode]=useState<NonNullable<Brief['taskMode']>>('auto'),
    [voiceProvider,setVoiceProvider]=useState<NonNullable<Brief['voiceProvider']>>('auto'),
    [busy, setBusy] = useState(false),
    [polish, setPolish] = useState<{result:string|null}|null>(null),
    [error, setError] = useState(""),
    [search, setSearch] = useState(""),
    [tab, setTab] = useState<"preview" | "settings">("preview"),
    [selectedScene, setSelectedScene] = useState(0),
    [modal, setModal] = useState<"create" | "rename" | "delete" | "billing" | null>(null),
    [modalProject, setModalProject] = useState<Project | null>(null),
    [projectName, setProjectName] = useState(""),
    [sidebar, setSidebar] = useState(false),
    [previewOpen, setPreviewOpen] = useState(false),
    [usage, setUsage] = useState<Usage>({
      workspaceId: "",
      plan: "free",
      grantedUnits: 0,
      consumedUnits: 0,
      reservedUnits: 0,
      internalAvailableUnits: 0,
      availableUnits: 0,
      official: {
        connected: false,
        availableUnits: 0,
        status: "unavailable",
      },
      generated: 0,
      attempts: 0,
      today: 0,
      dailyLimit: 20,
    });
  function endSession(){
    try{for(const key of ['vf-draft:','vf-notes:','vf-settings:'])sessionStorage.removeItem(key+user.id)}catch{}
    setUser(null);
  }
  const [version,setVersion]=useState('');
  const [wide,setWide]=useState(()=>innerWidth>=1280);
  const [paired,setPaired]=useStored('vf-split',true);
  const [collapsed,setCollapsed]=useStored('vf-side',false);
  const [ratio,setRatio]=useStored('vf-ratio',44);
  const split=wide&&paired&&!!activeId;
  useEffect(()=>{
    const media=matchMedia('(min-width:1280px)');
    const change=()=>setWide(media.matches);
    media.addEventListener('change',change);return ()=>media.removeEventListener('change',change);
  },[]);
  const [marks,setMarks]=useStored<Record<string,{pin?:boolean;star?:boolean}>>('vf-library:'+user.id,{});
  const [grid,setGrid]=useStored('vf-grid',true);
  const [dragging,setDragging]=useState(false);
  const [settings,saveSettings]=useStored<Record<string,Partial<Brief>&{exportResolution?:Brief['exportResolution']}>>('vf-settings:'+user.id,{},true);
  const [indexLoading,setIndexLoading]=useState(true);
  const prompt=drafts[activeId??"home"]??"";
  function setPrompt(text:string,id=activeId){
    setDrafts(old=>({...old,[id??"home"]:text}));
  }
  function moveHomeDraft(id:string){
    saveSettings(old=>({...old,home:{},[id]:staged}));
    setDrafts(old=>({...old,home:"",[id]:old.home??""}));
    setActiveId(id);
  }
  function clearSubmitted(id:string){
    setDrafts(old=>old[id]===prompt?{...old,[id]:""}:old);
  }
  const conversationRef = useRef<HTMLDivElement>(null);
  const previewPanelRef = useRef<HTMLElement>(null);
  const reviewPositions = useRef(new Map<string, number>());
  const [reviewDrafts, setReviewDrafts] = useStored<Record<string, ReviewDraft>>("vf-notes:"+user.id,{},true);
  const [reviewError, setReviewError] = useState<{ sourceJobId: string; message: string } | null>(null);
  const polishController=useRef<AbortController|null>(null);
  const completionScrolled=useRef<string|null>(null);
  const refreshSequence = useRef(0);
  const activeUser = useRef<string | undefined>(undefined);
  const latestProjects = useRef(projects);
  activeUser.current = user?.id;
  latestProjects.current = projects;
  const [reconnectingProject, setReconnectingProject] = useState<string | null>(null);
  const [jobAction, setJobAction] = useState<'cancel' | 'resume' | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null),
    followChat=useRef(true),
    promptRef = useRef<HTMLTextAreaElement>(null),
    videoRef = useRef<HTMLVideoElement>(null);
  const project = projects.find((p) => p.id === activeId),
    job = project?.renders.at(-1),
    rendering = job && activeStatus(job.status),
    versions=project?.renders.filter(r=>r.status==="completed"&&r.video)??[],
    completed=versions.find(r=>r.id===version)??versions.at(-1),
    scene = project?.storyboard?.scenes[selectedScene];
  const canResume = job?.status === 'failed' && job.generationMode === 'harness' && job.checkpoint !== false;
  const isReconnecting = Boolean(activeId && reconnectingProject === activeId);
  let nextSceneStart = 0;
  const sceneTimeline = (project?.storyboard?.scenes ?? []).map(scene => {
    const start = nextSceneStart;
    nextSceneStart += scene.duration;
    return { scene, start };
  });
  const [notice,setNotice]=useState<{projectId:string;title:string;questionId?:string}|null>(null);
  const seenNotices=useRef(new Set<string>()),noticeBooted=useRef(false);
  const pendingQuestion=project?.messages.find(m=>m.question?.status==='open'&&m.jobId===job?.id&&rendering);
  const desktopNotice=(title:string,body:string,tag:string,projectId:string,questionId?:string)=>{
    if(!('Notification' in window)||Notification.permission!=='granted')return false;
    try{
      const notification=new Notification(title,{body:body.slice(0,240),tag,requireInteraction:Boolean(questionId)});
      notification.onclick=()=>{window.focus();showAttention(projectId,questionId);notification.close();};
      return true;
    }catch{return false;}
  };
  const enableDesktopNotices=async()=>{
    const projectId=activeId??'';
    if(!('Notification' in window)){
      setNotice({projectId,title:'此浏览器不支持桌面提醒，请用 Edge 或 Chrome 打开'});return;
    }
    try{
      const permission=await Notification.requestPermission();
      if(permission!=='granted'){
        setNotice({projectId,title:'桌面提醒未获授权，请在浏览器网站权限中允许通知'});return;
      }
      const sent=desktopNotice(pendingQuestion?'VideoForge · 需要你的回答':'VideoForge · 提醒已开启',pendingQuestion?.text??'作品完成或需要你回答时，将在桌面提醒你。点击通知即可返回。','videoforge-notification-test',projectId,pendingQuestion?.id);
      setNotice({projectId,title:sent?'已发送桌面提醒，完成和提问时会自动通知':'当前浏览器无法发送桌面提醒，请用 Edge 或 Chrome 打开'});
    }catch{setNotice({projectId,title:'无法开启桌面提醒，请检查浏览器通知权限'});}
  };
  useEffect(()=>{
    if(!projects.length)return;
    for(const p of projects){
      for(const r of p.renders){
        const key='done:'+r.id;
        if(r.status==='completed'&&!seenNotices.current.has(key)){
          seenNotices.current.add(key);
          if(noticeBooted.current){setNotice({projectId:p.id,title:r.video?'你的作品已完成':'本轮回复已完成'});desktopNotice('VideoForge · 已完成',p.name,key,p.id);}
        }
      }
      for(const m of p.messages.filter(m=>m.question?.status==='open'&&p.renders.some(r=>r.id===m.jobId&&activeStatus(r.status)))){
        const key='question:'+m.id;if(seenNotices.current.has(key))continue;seenNotices.current.add(key);
        setNotice({projectId:p.id,title:'AI 正在等待你的回答',questionId:m.id});
        desktopNotice('VideoForge · 需要你的回答',m.text,key,p.id,m.id);
      }
    }
    noticeBooted.current=true;
    const waiting=projects.some(p=>p.messages.some(m=>m.question?.status==='open'&&p.renders.some(r=>r.id===m.jobId&&activeStatus(r.status))));
    document.title=waiting?'【需要回答】VideoForge':'VideoForge · 创作工作室';
    if(notice?.questionId&&!projects.some(p=>p.messages.some(m=>m.id===notice.questionId&&m.question?.status==='open')))setNotice(null);
  },[projects]);
  const showAttention=(projectId:string,questionId?:string)=>{
    if(!projectId)return;
    setActiveId(projectId);setPreviewOpen(false);followChat.current=false;
    setTimeout(()=>{if(questionId)document.getElementById('question-'+questionId)?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});else{const box=conversationRef.current;const summary=box?.querySelector('.completion-summary');if(summary)summary.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});else if(box)box.scrollTop=box.scrollHeight;}},100);
  };
  const [indexFailed,setIndexFailed]=useState(false);
  const [balance,setBalance]=useState<'loading'|'ready'|'failed'>('loading');
  const retryIndex=()=>{setIndexLoading(true);void refresh(AbortSignal.timeout(8000)).catch(()=>{});};
  async function refresh(signal?: AbortSignal) {
    const sequence = ++refreshSequence.current;
    const owner = user?.id;
    const knownProjects = new Set(latestProjects.current.map(project => project.id));
    const currentRequest=()=>sequence===refreshSequence.current && owner===activeUser.current;
    const incoming = await api<Project[]>("/projects", "GET", undefined, signal).catch(error=>{
      if(currentRequest()){setIndexFailed(true);setBalance('failed')}
      throw error;
    }).finally(()=>{if(currentRequest())setIndexLoading(false)});
    const isCurrent = () => !signal?.aborted && sequence === refreshSequence.current && owner === activeUser.current;
    if (!isCurrent()) return;
    setIndexFailed(false);
    setProjects(current => mergeProjectIndex(current, incoming, knownProjects));
    void api<typeof usage>("/usage", "GET", undefined, signal).then(result => {
      if (isCurrent()){setUsage(result);setBalance('ready')}
    }).catch(() => {if(currentRequest())setBalance('failed')});
  }
  useEffect(() => {
    if (!user) return;
    api<typeof capabilities>('/creation/capabilities').then(setCapabilities).catch(e=>setError(e.message));
  }, [user]);
  useEffect(() => {
    if (!user) return;
    const lifetime = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let reading = false;
    const syncIndex = async () => {
      if (lifetime.signal.aborted || reading) return;
      clearTimeout(timer);
      reading = true;
      try {
        await refresh(AbortSignal.any([lifetime.signal, AbortSignal.timeout(8000)]));
      } catch (e) {
        if (!lifetime.signal.aborted && e instanceof ApiError && e.status === 401) endSession();
      } finally {
        reading = false;
        if (!lifetime.signal.aborted) {
          timer = setTimeout(syncIndex, 20000);
        }
      }
    };
    const foreground = () => {
      if (document.visibilityState === 'visible') void syncIndex();
    };
    void syncIndex();
    document.addEventListener('visibilitychange', foreground);
    window.addEventListener('online', foreground);
    return () => {
      lifetime.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', foreground);
      window.removeEventListener('online', foreground);
    };
  }, [user]);
  useEffect(() => {
    if (modal) setError("");
  }, [modal]);
  const [progressNow,setProgressNow]=useState(Date.now());
  useEffect(()=>{if(!rendering)return;const timer=setInterval(()=>setProgressNow(Date.now()),1000);return()=>clearInterval(timer);},[!!rendering]);
  useEffect(() => {
    if (!user || !activeId) return;
    const projectPath = `/projects/${activeId}`;
    const lifetime = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let events: EventSource | undefined;
    let streamStartedAt = 0, lastStreamEventAt = 0;
    let nextConnectionAt = 0, nextPollAt = 0;
    let connectionFailures = 0, pollFailures = 0;
    let reading = false;

    const receive = (incoming: Project) => {
      if (incoming.id !== activeId) return;
      setProjects(all => {
        const previous = all.find(project => project.id === activeId);
        if (!previous) return [incoming, ...all];
        const merged = mergeProjectSnapshot(previous, incoming);
        return merged === previous ? all : all.map(project => project === previous ? merged : project);
      });
    };
    const update = (change: (project: Project) => Project) => setProjects(all =>
      all.map(project => project.id === activeId ? change(project) : project));
    const receiveMessage = (message?: Message) => {
      if (!message?.id) return;
      update(project => {
        const previous = project.messages.find(row => row.id === message.id);
        if (previous && (previous.revision ?? 0) > (message.revision ?? 0)) return project;
        const messages = previous
          ? project.messages.map(row => row === previous ? { ...row, ...message } : row)
          : [...project.messages, message];
        return { ...project, messages };
      });
    };
    const syncProject = async () => {
      reading = true;
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(8000)]);
        const incoming = await api<Project>(projectPath, 'GET', undefined, signal);
        if (signal.aborted) return;
        receive(incoming);
        setReconnectingProject(null);
        pollFailures = 0;
      } catch (e) {
        if (lifetime.signal.aborted) return;
        if (e instanceof ApiError && e.status === 401) endSession();
        else if (!lastStreamEventAt) setReconnectingProject(activeId);
        pollFailures++;
      } finally {
        reading = false;
        nextPollAt = Date.now() + Math.min(30000, 4000 * 2 ** pollFailures);
      }
    };
    function disconnect() {
      events?.close();
      events = undefined;
      lastStreamEventAt = 0;
      nextConnectionAt = Date.now() + Math.min(30000, 1000 * 2 ** ++connectionFailures);
      setReconnectingProject(activeId);
    }
    function connect() {
      if (typeof EventSource === 'undefined') return;
      const stream = new EventSource(`/api${projectPath}/events`);
      events = stream;
      streamStartedAt = Date.now();
      const seen = () => {
        lastStreamEventAt = Date.now();
        connectionFailures = 0;
        setReconnectingProject(null);
      };
      function listen<T>(name: string, handle: (data: T) => void) {
        stream.addEventListener(name, event => {
          if (stream !== events || lifetime.signal.aborted) return;
          let data: T;
          try {
            data = JSON.parse((event as MessageEvent).data);
          } catch {
            return;
          }
          seen();
          handle(data);
        });
      }
      stream.onerror = () => {
        if (stream !== events || lifetime.signal.aborted) return;
        disconnect();
        sync();
      };
      listen('project', receive);
      listen<{ data: Message }>('message', event => receiveMessage(event.data));
      listen<{ data: Message }>('artifact', event => receiveMessage(event.data));
      listen<{ data: { message?: Message } }>('tool', event => receiveMessage(event.data?.message));
      listen('heartbeat', () => {});
      listen<{ jobId: string; data?: RenderRecord & { storyboard?: Project['storyboard'] } }>('state', event => {
        if (!event.data || event.data.id !== event.jobId) return;
        const { storyboard, ...job } = event.data;
        update(project => applyJobUpdate(project, job, storyboard));
        if (!activeStatus(job.status)) void refresh(lifetime.signal).catch(() => {});
      });
    }
    function sync(force = false) {
      clearTimeout(timer);
      if (lifetime.signal.aborted || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (events && now - (lastStreamEventAt || streamStartedAt) > 35000) disconnect();
      if (!events && now >= nextConnectionAt) connect();
      if (!reading && ((force && !pollFailures) || (!lastStreamEventAt && now >= nextPollAt))) void syncProject();
      timer = setTimeout(sync, 2000);
    }
    const wake = () => sync(true);
    sync();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      lifetime.abort();
      events?.close();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [user?.id, activeId]);
  useEffect(() => {
    if(previewOpen&&!split)return;
    if(!project?.messages.length){
      if(conversationRef.current)conversationRef.current.scrollTop=0;
      return;
    }
    if(!followChat.current)return;
    if(job?.status==='completed'&&completionScrolled.current===job.id)return;
    const frame=requestAnimationFrame(()=>{
      const box=conversationRef.current;
      if(!box)return;
      if(job?.status==='completed'){
        completionScrolled.current=job.id;
        box.querySelector('.completion-summary')?.scrollIntoView({block:'start'});
      }else box.scrollTop=box.scrollHeight;
    });
    return ()=>cancelAnimationFrame(frame);
  }, [project?.messages,job?.id,job?.status,previewOpen]);
  useEffect(()=>{followChat.current=true;completionScrolled.current=null;},[activeId]);
  useEffect(() => {
    if ((!previewOpen&&!split) || tab !== 'preview') videoRef.current?.pause();
  }, [previewOpen, tab,split]);
  useEffect(() => {
    setSelectedScene(0);
    const b=project?.brief??settings[activeId??'home'];
    setDuration(b?.duration??30);setAspect(b?.aspect??'16:9');setStyle(b?.style??'cinematic');
    setSpecMode(b?.specMode??'auto');setExportFps(b?.exportFps??30);
    setExportResolution(b?b.exportResolution??'original':'1080p');
    setWorkflow(b?.workflow??'auto');setSourceUrl(b?.sourceUrl??'');
    setNarrationEnabled(b?.narrationEnabled??false);setCaptionsEnabled(b?.captionsEnabled??false);
    setMusic(b?.music??'none');setEngine(b?.engine&&b.engine!=='auto'?b.engine:job?.projectConfiguration?.engine??'auto');
    setVoiceProvider(b?.voiceProvider??'auto');setTaskMode(b?.taskMode??'auto');
  },[activeId,JSON.stringify(project?.brief),JSON.stringify(job?.projectConfiguration)]);
  const staged={duration,aspect,style,specMode,exportFps,exportResolution:exportResolution==='original'?undefined:exportResolution,workflow,sourceUrl,narrationEnabled,captionsEnabled,music,engine,voiceProvider,taskMode};
  const lastKey=useRef(activeId);
  useEffect(()=>{
    if(lastKey.current!==activeId){lastKey.current=activeId;return}
    if(!project?.brief)saveSettings(old=>({...old,[activeId??'home']:staged}));
  },[activeId,JSON.stringify(staged)]);
  useEffect(()=>{setVersion('')},[activeId,versions.at(-1)?.id]);
  const configureProject=(patch:Omit<Partial<Brief>,'exportResolution'>&{exportResolution?:Brief['exportResolution']|null})=>{
    if(['duration','aspect','exportResolution','exportFps','style','engine'].some(key=>key in patch)){
      setSpecMode('manual');patch={...patch,specMode:'manual'};
    }
    if(!activeId||!project?.brief)return;
    void api<Project>(`/projects/${activeId}/settings`,"PATCH",patch).then(updated=>setProjects(current=>current.map(p=>p.id===updated.id?mergeProjectSnapshot(p, updated):p))).catch(e=>setError(e.message));
  };
  async function generate() {
    if (busy) return;
    if(prompt.trim()&&capabilities.polish===false){setError("提示词润色服务尚未配置，草稿已保留，请联系管理员。");return}
    setUndo(null);
    if(rendering&&activeId) {
      if(!prompt.trim())return;setBusy(true);setError('');
      setPolish({result:null});
      polishController.current=new AbortController();
      try {const result=await api<{refinedPrompt:string}>(`/projects/${activeId}/message`,'POST',{text:prompt.trim()},polishController.current.signal);setPolish({result:result.refinedPrompt});clearSubmitted(activeId);await refresh();}
      catch(e){setPolish(null);if((e as Error).name!=='AbortError')setError((e as Error).message);}finally{polishController.current=null;setBusy(false);}return;
    }
    if (!prompt.trim()) {
      setError("输入你的消息或创作要求。");
      promptRef.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    setPolish({result:null});
    polishController.current=new AbortController();
    try {
      let id = activeId;
      if (!id) {
        const p = await api<Project>("/projects", "POST", {
          name: prompt.slice(0, 24),
        });
        id = p.id;
        moveHomeDraft(id);
      }
      const result=await api<{refinedPrompt:string}>(`/projects/${id}/generate`, "POST", {
        prompt,
        specMode,
        exportFps,
        duration,
        aspect,
        style,
        workflow,
        sourceUrl: sourceUrl.trim() || undefined,
        narrationEnabled,
        captionsEnabled,
        music,
        engine,voiceProvider,taskMode,exportResolution:exportResolution==='original'?undefined:exportResolution,
        assetIds: project?.assets?.map(a => a.id) ?? [],
      },polishController.current.signal);
      setPolish({result:result.refinedPrompt});
      clearSubmitted(id);
      await refresh();
    } catch (e) {
      setPolish(null);
      if((e as Error).name!=='AbortError')setError((e as Error).message);
      await refresh().catch(() => {});
    } finally {
      polishController.current=null;
      setBusy(false);
    }
  }
  async function submitVideoReview() {
    if (!project || !completed || busy || rendering) return;
    const sourceJobId = completed.id;
    const notes = reviewDrafts[sourceJobId];
    if (!notes?.length || notes.some(note => !note.text.trim())) return;
    setBusy(true);
    setReviewError(null);
    try {
      await api(`/projects/${project.id}/video-review`, 'POST', { sourceJobId, notes });
      setReviewDrafts(current => ({ ...current, [sourceJobId]: [] }));
      setPreviewOpen(false);
      await refresh();
    } catch (e) {
      setReviewError({ sourceJobId, message: (e as Error).message });
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  async function changeJob(action: 'cancel' | 'resume') {
    if (!activeId || !job || jobAction) return;
    setJobAction(action);
    setError('');
    try {
      await api(`/projects/${activeId}/jobs/${job.id}/${action}`, 'POST', {});
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setJobAction(null);
    }
  }
  async function uploadAssets(files: FileList | null) {
    if (!files?.length || busy || rendering) return;
    const batch=Array.from(files);
    if(batch.some(f=>f.size>100*1024*1024)){setError("单个素材不能超过 100 MB");return}
    setBusy(true); setError('');
    try {
      let id = activeId;
      if (!id) {
        const p = await api<Project>('/projects', 'POST', { name: '素材创作项目' });
        id = p.id; setProjects(old=>[p,...old.filter(item=>item.id!==p.id)]);moveHomeDraft(id);
      }
      for (const file of batch) {
        const response = await fetch(`/api/projects/${id}/assets?name=${encodeURIComponent(file.name)}`, {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/octet-stream', 'X-Cocode-Request': 'studio' }, body: file,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? '素材上传失败');
      }
      await refresh();
    } catch (e) { setError((e as Error).message);await refresh().catch(()=>{}); }
    finally { setBusy(false); }
  }
  async function removeAsset(id: string) {
    if (!activeId || busy || rendering) return;
    setBusy(true); setError('');
    try { await api(`/projects/${activeId}/assets/${id}`, 'DELETE'); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function modalAction(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (modal === "delete") {
        if (!modalProject) return;
        await api(`/projects/${modalProject.id}`, "DELETE");
        const removed=modalProject.id;
        setDrafts(old=>{const next={...old};delete next[removed];return next});
        saveSettings(old=>{const next={...old};delete next[removed];return next});
        setMarks(old=>{const next={...old};delete next[removed];return next});
        const jobs=modalProject.renders.map(r=>r.id);
        setReviewDrafts(old=>{const next={...old};for(const id of jobs)delete next[id];return next});
        if (activeId === removed) {setActiveId(null);setPreviewOpen(false);}
      } else if (modal === "rename") {
        if (!modalProject) return;
        await api(`/projects/${modalProject.id}`, "PATCH", {
          name: projectName,
        });
      } else {
        const p = await api<Project>("/projects", "POST", {
          name: projectName,
        });
        setProjects(old=>old.some(item=>item.id===p.id)?old:[p,...old]);
        setActiveId(p.id);
      }
      setModal(null);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const [filter,setFilter]=useState("全部");
  const [undo,setUndo]=useState<{text:string;duration:number}|null>(null);
  const phase=(p:Project)=>p.renders.some(r=>activeStatus(r.status))?"制作中":
    p.renders.at(-1)?.status==="completed"?"已完成":p.renders.at(-1)?.status==="failed"?"失败":"草稿";
  const home=!activeId&&!previewOpen;
  const [shelf,setShelf]=useState<'home'|'works'|'ideas'|'me'>('home');
  const library=home&&shelf==='works';
  const ideas=home&&shelf==='ideas';
  const recommendation=workflows.find(w=>w.id===(/https?:|网站|网页/.test(prompt)?'website-to-video':/科普|解说|讲解/.test(prompt)?'faceless-explainer':/产品|宣传片|发布会/.test(prompt)?'product-launch-video':/动效|logo/i.test(prompt)?'motion-graphics':''));
  const [libraryError,setLibraryError]=useState("");
  async function libraryAction(p:Project,retry=false){
    if(busy)return;
    setLibraryError("");
    const last=p.renders.at(-1);
    if(retry&&!confirm("重新处理「"+p.name+"」？继续渲染可能消耗积分。"))return;
    setBusy(true);
    try{
      if(retry){
        if(last?.generationMode==="harness"&&last.checkpoint!==false){
          await api('/projects/'+p.id+'/jobs/'+last.id+'/resume','POST',{});
        }else setPrompt(p.brief?.prompt??"",p.id);
        setActiveId(p.id);setPreviewOpen(false);
      }else{
        const copy=await api<Project>('/projects/'+p.id+'/duplicate','POST',{});
        setProjects(old=>[copy,...old.filter(item=>item.id!==copy.id)]);
        setPrompt(drafts[p.id]||p.brief?.prompt||"",copy.id);
        saveSettings(old=>({...old,[copy.id]:old[p.id]??{}}));
        setActiveId(copy.id);setPreviewOpen(false);
      }
      await refresh();
    }catch(e){setLibraryError((e as Error).message)}finally{setBusy(false)}
  }
  const matches=projects.filter(p=>p.name.toLowerCase().includes(search.trim().toLowerCase())&&
    (!library||filter==='全部'||phase(p)===filter||filter==='收藏'&&marks[p.id]?.star)).sort((a,b)=>Number(!!marks[b.id]?.pin)-Number(!!marks[a.id]?.pin));
  useEffect(()=>{setShelf('home');setSidebar(false);setUndo(null);setSearch('');setFilter('全部')},[activeId,user?.id]);
  useEffect(()=>{if(!home||shelf!=='home')document.querySelector('.foyer .main-shell')?.scrollTo(0,0)},[home,shelf]);
  useEffect(()=>{
    const hide=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!modal)setShelf('home')};
    window.addEventListener('keydown',hide);return ()=>window.removeEventListener('keydown',hide)
  },[modal]);
  return (
    <div className={home?'studio foyer shelf-'+shelf+(grid?' gallery':''):'studio editor'+(split?' split':'')+(wide&&collapsed?' folded':'')} onPointerMove={e=>{
      if(home&&e.pointerType==='mouse')e.currentTarget.style.setProperty('--drift',((e.clientX/innerWidth-.5)*32)+'px')
    }}>
      {home&&<>
        <div className="tide" aria-hidden="true">
          <svg viewBox="0 0 1440 430" preserveAspectRatio="none">
            <defs><linearGradient id="ribbon"><stop stopColor="#64caff" stopOpacity="0"/><stop offset=".35" stopColor="#57acff"/><stop offset=".68" stopColor="#8884ff"/><stop offset="1" stopColor="#b09bff" stopOpacity="0"/></linearGradient></defs>
            {Array.from({length:12},(_,i)=><path key={i} d={`M-40 ${250+i*10} C320 ${490-i*22} 360 ${-120+i*22} 740 ${180+i*6} S1150 ${350-i*23} 1490 ${110+i*14}`} fill="none" stroke="url(#ribbon)" opacity={.38-i*.022}/>)}
          </svg>
        </div>
        <nav className="glass-dock" aria-label="主导航">
          {([['home','首页',House],['works','作品',FolderOpen],['ideas','灵感',Sparkles],['me','我的',UserRound]] as const).map(([key,label,Icon])=>
            <button key={key} aria-pressed={key===shelf} onClick={()=>{
              setShelf(key);
              if(key==='ideas')requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.inspiration')?.focus());
              if(key==='home')requestAnimationFrame(()=>promptRef.current?.focus({preventScroll:true}))
            }}><Icon size={21}/>{label}</button>)}
        </nav>
      </>}
      {polish&&<PromptPolish result={polish.result} onClose={()=>{if(polish.result===null)polishController.current?.abort();setPolish(null);}}/>}
      <aside className={`sidebar ${sidebar ? "open" : ""}`}>
        {home?<div className="shelf-title"><h2>{shelf==='me'?'我的账号':'我的作品'}</h2>{library&&<Tool label={grid?'列表视图':'网格视图'} onClick={()=>setGrid(!grid)}>{grid?<List/>:<Grid2X2/>}</Tool>}<button aria-label="关闭面板" onClick={()=>setShelf('home')}><X size={20}/></button></div>:<Brand />}
        <button
          className="new-project"
          onClick={() => {
            setProjectName("");
            setModal("create");
          }}
        >
          <Plus size={18} /> 新建对话 <span>＋</span>
        </button>
        <div className="sidebar-heading">工作空间</div>
        <button
          className={`nav-item ${!activeId ? "active" : ""}`}
          onClick={() => {
            setActiveId(null);setPreviewOpen(false);setShelf("home");
            setSidebar(false);
          }}
        >
          <Clapperboard size={18} /> 创作工作室 <span className="nav-dot" />
        </button>
        <div className="project-heading">
          {library?"项目":"我的对话"} <span>{matches.length}</span>
        </div>
        <label className="search">
          <Search size={15} />
          <input
            aria-label="搜索对话"
            placeholder={library?"搜索作品名称":"搜索对话…"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {library&&<div className="phase-filter" role="group" aria-label="作品状态">
          {["全部","收藏","制作中","已完成","草稿","失败"].map(state=><button key={state} aria-pressed={filter===state} onClick={()=>setFilter(state)}>{state}</button>)}
        </div>}
        <div className="project-list">
          {indexLoading&&!projects.length&&<div role="status" aria-label="正在载入作品" className="vf-skeleton"/>}
          {library&&libraryError&&<div role="alert" className="error-banner">{libraryError}</div>}
          {matches.map((p) => (
              <div
                key={p.id}
                className={`project-row ${activeId === p.id ? "selected" : ""}`}
              >
                <button
                  className={`project-item ${activeId === p.id ? "selected" : ""}`}
                  onClick={() => {
                    switchSurface(()=>{setActiveId(p.id);setError("");setSidebar(false);});
                  }}
                >
                  {library&&grid?<Cover project={p}/>:<span className="project-icon">
                    {phase(p)==="已完成"?<Play size={17}/>:phase(p)==="失败"?<AlertCircle size={17}/>:<Film size={17}/>}
                  </span>}
                  <span>
                    <strong title={p.name}>{p.name}</strong>
                    <small>
                      {new Date(p.updatedAt).toLocaleDateString("zh-CN", {
                        month: "short",
                        day: "numeric",
                      })}{" "}
                      ·{" "}
                      {phase(p)}
                    </small>
                  </span>
                  {p.renders.some((r) => activeStatus(r.status)) && (
                    <LoaderCircle size={13} className="spin" />
                  )}
                </button>
                {library&&<LibraryActions star={!!marks[p.id]?.star} pin={!!marks[p.id]?.pin} busy={busy}
                  toggle={key=>setMarks(old=>({...old,[p.id]:{...old[p.id],[key]:!old[p.id]?.[key]}}))}
                  duplicate={()=>void libraryAction(p)} retry={phase(p)==="失败"?()=>void libraryAction(p,true):undefined}
                  preview={p.renders.some(r=>r.status==="completed"&&r.video)?()=>{setActiveId(p.id);setPreviewOpen(true);setTab("preview")}:undefined}/>}
                <ProjectMenu
                  name={p.name}
                  rendering={p.renders.some((r) => activeStatus(r.status))}
                  onAction={(action) => {
                    setModalProject(p);
                    setProjectName(p.name);
                    setModal(action);
                  }}
                />
              </div>
            ))}
          {indexFailed&&!indexLoading&&<div className="empty-projects" role="alert">作品同步失败<button onClick={retryIndex}>重新加载</button></div>}
          {!indexFailed&&!indexLoading&&!matches.length&&<div className="empty-projects" role="status">
            {projects.length?<><Search size={24}/>没有符合条件的作品<button onClick={()=>{setSearch("");setFilter("全部")}}>清除筛选</button></>:<><Clapperboard size={28}/>还没有作品<span>从一句话开始，或选一段灵感脚本。</span>{library&&<button onClick={()=>setShelf("ideas")}><Sparkles size={16}/>浏览灵感</button>}</>}
          </div>}
        </div>
        <div className="usage-card">
          <div>
            <Sparkles size={16} />
            <strong>让创作持续发生</strong>
            <span>STUDIO</span>
          </div>
          <p>
            {balance==='ready'?<>可用积分{" "}
            <b>
              <Count value={usage.availableUnits}/> 积分
            </b></>:balance==='loading'?'正在获取积分…':'积分暂不可用'}
          </p>
          {balance==='ready'&&<><div className="usage-track" title="本地积分剩余比例">
            <i
              style={{
                width: `${usage.grantedUnits?Math.max(0,Math.min(100,100*usage.internalAvailableUnits/usage.grantedUnits)):0}%`,
              }}
            />
          </div>
          <small>
            {usage.plan.toUpperCase()} · 本地 {usage.internalAvailableUnits} · 官网 {usage.official.availableUnits} · 已完成 {usage.generated} 部作品
          </small>
          {usage.invitePromo && (
            <small>
              邀请码福利：同注册 IP 共用 {usage.invitePromo.limit} 个免费视频，
              已完成 {usage.invitePromo.completed} 个，剩余 {usage.invitePromo.remaining} 个
            </small>
          )}
          </>}
          <button
            className="usage-action"
            disabled={balance==='loading'}
            type="button"
            onClick={() => balance==="ready"?setModal("billing"):retryIndex()}
          >
            {balance!=="ready"?"刷新积分":usage.official.connected ? "管理酷码会员" : "连接酷码账号"}
            <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="user-row">
          <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
          <span>
            <strong>{user.name}</strong>
            <small>个人工作空间</small>
          </span>
          <button
            title="退出登录"
            aria-label="退出登录"
            onClick={async () => {
              try {
                await api("/auth/logout", "POST");
                endSession();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
        <div className="sidebar-copyright">cocode 酷码工作室</div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          {home?<Brand/>:<div>
            <button
              className="mobile-menu"
              onClick={() => setSidebar(!sidebar)}
              aria-label="打开项目列表"
            >
              <PanelLeft size={19} />
            </button>
            {wide&&<Tool label={collapsed?"展开侧栏":"收起侧栏"} onClick={()=>setCollapsed(!collapsed)}><PanelLeftClose/></Tool>}
            <button className="return-home" onClick={()=>switchSurface(()=>{setActiveId(null);setPreviewOpen(false);setShelf("home")})}><House size={16}/>首页</button>
            <span className="slash">/</span>
            <strong>{project?.name || "创作工作室"}</strong>
          </div>}
          <div className="top-actions">{home&&<button className="credits" disabled={balance==='loading'} onClick={()=>balance==='ready'?setModal("billing"):retryIndex()}><Sparkles size={15}/>{balance==='ready'?<><Count value={usage.availableUnits}/> 积分</>:balance==='loading'?'正在获取积分…':'积分暂不可用 · 重试'}</button>}<button className="theme-toggle" aria-label={theme==='light'?'切换深色外观':'切换浅色外观'} onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?<Sun size={16}/>:<Moon size={16}/>}<span>{theme==='light'?'浅色':'深色'}</span></button>
            <span className="saved">
              <span className="live-dot" />
              {indexFailed?"作品同步失败":indexLoading?"正在同步":isReconnecting?"正在重连":rendering ? "正在创作" : "作品列表已更新"}
            </span>
            {home?<button aria-label="账号信息" className="top-avatar" onClick={()=>setShelf("me")}>{user.name.slice(0,1)}</button>:<span className="top-avatar">{user.name.slice(0,1)}</span>}
          </div>
        </header>
        <div className="studio-view-bar">
          {wide&&activeId&&<button className="split-switch" aria-pressed={split} onClick={()=>setPaired(!paired)}><Columns2 size={16}/>{split?'单栏':'双栏'}</button>}
          <div className="studio-view-tabs" role="tablist" aria-label="工作室视图"
            onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const showPreview = event.key === 'End' || (event.key !== 'Home' && !previewOpen);
              setPaired(false);setPreviewOpen(showPreview);
              document.getElementById(showPreview ? 'studio-view-preview' : 'studio-view-chat')?.focus();
            }}>
            <button type="button" id="studio-view-chat" role="tab" aria-controls="workspace-chat"
              aria-selected={!previewOpen} tabIndex={previewOpen ? -1 : 0} onClick={() => {if(split)setPaired(false);setPreviewOpen(false)}}>
              <MessageSquare size={17}/> 创作对话
              {pendingQuestion && <span className="studio-view-dot" title="等待回答" aria-label="等待回答"/>}
            </button>
            <button type="button" id="studio-view-preview" role="tab" aria-controls="workspace-preview"
              aria-selected={previewOpen} tabIndex={previewOpen ? 0 : -1} onClick={() => {if(split)setPaired(false);setPreviewOpen(true)}}>
              <Clapperboard size={17}/> 作品预览
            </button>
          </div>
        </div>
        <div className="workspace studio-workspace" style={split?{gridTemplateColumns:"minmax(0,"+ratio+"fr) 12px minmax(0,"+(100-ratio)+"fr)"}:undefined}>
          <main className="chat-panel" id="workspace-chat" role="tabpanel" aria-labelledby="studio-view-chat" hidden={previewOpen&&!split}>
            <div className="panel-heading">
              <span>
                <span className="director-icon">
                  <Sparkles size={17} />
                </span>{" "}
                AI 创意导演
              </span>
              <button className="preview-toggle" title="开启完成和提问的桌面提醒" onClick={()=>void enableDesktopNotices()}><Bell size={14}/>桌面提醒</button>
            </div>
            {pendingQuestion&&<button className="answer-banner" onClick={()=>showAttention(activeId!,pendingQuestion.id)}><Bell size={16}/><span><strong>需要你的回答</strong> · AI 将等待你确认后继续</span><ArrowRight size={15}/></button>}
            <div ref={conversationRef} className="conversation" onScroll={e=>{const box=e.currentTarget;followChat.current=box.scrollHeight-box.scrollTop-box.clientHeight<100;}}>
              {!project?.messages.length ? (
                <div className="welcome">
                  <h1>
                    今天，想创作什么？
                  </h1>
                  <p>
                    写下想法，AI 导演帮你设计分镜和节奏。
                  </p>
                  {home&&!ideas&&projects.length>0&&<div className="vf-recent"><span>最近创作</span>{projects.slice(0,3).map(p=><button key={p.id} title={p.name} onClick={()=>switchSurface(()=>setActiveId(p.id))}><Film size={14}/><span>{p.name}</span></button>)}</div>}
                  {ideas&&<div className="ideas-caption"><h2>灵感脚本</h2><span>选择一段脚本，带回首页继续改写</span></div>}
                  <InspirationRail key={activeId??"home"} home={home} openIdeas={()=>setShelf("ideas")}>
                    {suggestions.map((s,i) => (
                      <button
                        key={s.tag}
                        className={`inspiration ${s.tone}`}
                        onClick={event => {
                          const card=event.currentTarget;
                          if(prompt.trim()&&prompt!==s.prompt)setUndo({text:prompt,duration});
                          setError("");setShelf("home");setPrompt(s.prompt);
                          if (specMode === "auto") setDuration(s.tag === "SOCIAL" ? 15 : 30);
                          requestAnimationFrame(()=>chooseFrame(card,promptRef.current));
                        }}
                      >
                        <div className="inspiration-art">
                          <i className="frame-scan" aria-hidden="true"/>
                          <Reel index={i}/>
                        </div>
                        <span>
                          {s.label}
                          <ArrowUpRight size={15} />
                        </span>
                        <small>{s.tag==="SOCIAL"?"15 秒":"30 秒"}</small>
                        {ideas&&<p className="script-copy">{s.prompt}</p>}
                      </button>
                    ))}
                  </InspirationRail>

                </div>
              ) : (
                <div className="messages">
                  {(()=>{
                    const finalId=job?.status==='completed'?project.messages.filter(m=>m.role==='assistant'&&!m.kind&&!m.attachments?.length&&m.jobId===job.id).at(-1)?.id:undefined;
                    const items=conversationItems(project.messages).filter(({message:m})=>m.id!==finalId);
                    const renderItem=({message:m,tools}:ReturnType<typeof conversationItems>[number])=> tools ? <ToolActivity key={m.id} messages={tools}/> : (
                    <div key={m.id} className={`message ${m.role} ${m.attachments?.length?"has-artifact":""}`}>
                      <div>
                        {!(m.attachments?.length&&m.attachments.some(a=>a.label===m.text))&&                        <AgentMessage message={m} answerEnabled={!!rendering&&m.jobId===job?.id} onAnswer={async text=>{if(activeId)try{await api(`/projects/${activeId}/message`,'POST',{text});}catch(e){setError((e as Error).message);throw e;}}}/>}
                        {m.streaming&&<span className="streaming-dot" aria-label="AI 正在回复" />}
                        {m.attachments?.map(a=>{
                          const url=`/api/projects/${activeId}/jobs/${m.jobId}/artifact?path=${encodeURIComponent(a.path)}&revision=${m.revision??0}`;
                          return <ArtifactPreview key={a.path} artifact={a} url={url}/>;
                        })}
                      </div>
                    </div>
                 );
                    if(job?.status!=='completed')return items.map(renderItem);
                    const isProcess=({message:m}:ReturnType<typeof conversationItems>[number])=>m.jobId===job.id&&m.role!=='user';
                    return <>
                      {items.filter(item=>!isProcess(item)).map(renderItem)}
                      <details key={job.id} className="completion-summary">
                        <summary>用时 {elapsedLabel(job.createdAt,job.completedAt)} <ChevronDown size={13}/></summary>
                        <div className="completion-process">
                          {items.filter(isProcess).map(renderItem)}
                          {job.plan?.length?<details className="plan-summary"><summary><ListChecks size={15}/><span>创作计划</span><small>{job.plan.filter(step=>step.status==='done').length}/{job.plan.length}</small><ChevronDown size={13}/></summary><ol>{job.plan.map((step,i)=><li key={i}>{step.title}</li>)}</ol></details>:null}
                          {job.generationMode==='harness'&&<a href={`/api/projects/${activeId}/jobs/${job.id}/source`}>下载可编辑工程</a>}
                        </div>
                      </details>
                    </>;
                  })()}
                  {job?.status==="completed"&&(()=>{const final=project.messages.filter(m=>m.role==="assistant"&&!m.kind&&!m.attachments?.length&&m.jobId===job.id).at(-1);return final?<div className="final-response"><div className="message-text">{final.text}</div><button aria-label="复制最终回复" title="复制回复" onClick={()=>void navigator.clipboard.writeText(final.text).catch(()=>setError("复制失败，请选择文字复制"))}><Copy size={15}/></button></div>:null;})()}
                  {job?.status==='completed'&&job.video&&<FinalVideo key={job.id} url={`/api/projects/${activeId}/video/${job.id}`}
                    duration={job.duration??project.brief?.duration} fps={job.projectConfiguration?.fps??project.brief?.exportFps}
                    initialTime={reviewPositions.current.get(job.id)}
                    onOpen={() => videoRef.current?.pause()}
                    onReview={seconds => {
                      reviewPositions.current.set(job.id, seconds);
                      goToVideoTime(videoRef.current, seconds);
                      setTab('preview');
                      setVersion("");setPaired(false);setPreviewOpen(true);
                      requestAnimationFrame(() => {
                        previewPanelRef.current?.focus({ preventScroll: true });
                        previewPanelRef.current?.scrollIntoView({ block: 'nearest' });
                      });
                    }}/>}
                  {job?.exportMetrics?.shots && !job.exportCache?.image && (
                    <details className="job-shot-report">
                      <summary>分镜耗时 · 复用 {job.exportMetrics.shots.filter(s=>s.hit).length}/{job.exportMetrics.shots.length} · {(job.exportMetrics.totalMs/1000).toFixed(2)} 秒</summary>
                      {job.exportMetrics.shots.map((s,i)=><div key={i}>{i+1}. {s.id} · {s.frames} 帧 · {s.hit?'复用':'渲染'} {s.ms} ms</div>)}
                    </details>
                  )}
                  {job && !["completed"].includes(job.status) && (
                    <div className={`job-card ${job.status}`} aria-busy={rendering}>{rendering&&<div className="studio-pulse" aria-hidden="true"/>}
                      <span>
                        {job.status === "completed" ? (
                          <CheckCircle2 size={20} />
                        ) : job.status === "failed" ? (
                          <AlertCircle size={20} />
                        ) : (
                          <LoaderCircle size={20} className="spin" />
                        )}
                      </span>
                      <div>
                        <strong>{job.status === "failed"
                          ? job.error === "服务重启" ? "服务重启，创作中断"
                            : job.error === "用户停止" || job.message?.startsWith("任务已停止") ? "创作已停止" : "创作中断"
                          : job.status === "queued" ? "任务已排队" : "正在创作你的作品"}</strong>
                        
                        {job.plan?.length ? <details className="plan-summary"><summary><ListChecks size={15}/><span>创作计划</span><small>{job.plan.filter(step=>step.status==='done').length}/{job.plan.length}</small><ChevronDown size={13}/></summary><ol>{job.plan.map((step,i)=><li key={i} className={step.status}>{step.status==='done'?<Check size={14}/>:step.status==='active'?<LoaderCircle size={14} className="spin"/>:<span className="plan-pending"/>}<span>{step.title}</span></li>)}</ol></details> : null}
                        {job.generationMode!=='harness'&&<small><Count value={job.progress}/>%</small>}
                        {job.generationMode!=='harness'&&<div className="progress-track" role="progressbar" aria-valuenow={job.progress} aria-label="生成进度">
                          <i style={{ width: `${job.progress}%` }} />
                        </div>}
                        <small>{job.message || job.error || (rendering ? "任务在后台继续" : canResume ? "可以继续当前工程" : "可以调整描述后重新生成")}</small>
                        {rendering && isReconnecting && <small className="progress-wait" role="status">进度连接暂时中断，正在重连。恢复连接后会同步任务状态。</small>}
                        {rendering&&!isReconnecting&&job.lastProgressAt&&progressNow-Date.parse(job.lastProgressAt)>30000&&<small className="progress-wait">暂未收到新进度，正在等待当前阶段完成</small>}
                        {rendering&&<button className="text-danger" disabled={Boolean(jobAction)} onClick={()=>void changeJob('cancel')}>{jobAction==='cancel'?'正在停止…':'停止并保存'}</button>}
                        {canResume&&<button className="secondary" disabled={Boolean(jobAction)} onClick={()=>void changeJob('resume')}>{jobAction==='resume'?'正在继续…':'继续当前工程'}</button>}
                        {job.generationMode==='harness'&&<a className="source-download" href={`/api/projects/${activeId}/jobs/${job.id}/source`}>下载可编辑工程</a>}
                      </div>
                    </div>
                  )}
                  <div ref={chatEnd} />
                </div>
              )}
            </div>
            <div className="composer-wrap"
              onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();setDragging(true)}}}
              onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDragging(false)}}
              onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();setDragging(false);void uploadAssets(e.dataTransfer.files)}}}>
              {dragging&&<div className="vf-drop">{busy||rendering?"任务进行中，暂不能上传":"松开添加素材"}</div>}
              {error && (
                <div className="error-banner" role="alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                  <button aria-label="关闭提示" onClick={() => setError("")}>
                    <X size={15} />
                  </button>
                </div>
              )}
              <div onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty("--spot",(e.clientX-r.left)+"px")}} className={`composer ${busy ? "busy" : ""} ${prompt.trim()?"ready":""}`}>
                <textarea
                  ref={promptRef}
                  aria-label="视频创意"
                  placeholder={
                    project?.messages.length
                      ? "继续描述你的调整方向…"
                      : "你想做什么视频？描述画面、风格或故事…"
                  }
                  value={prompt}
                  maxLength={4000}
                  onChange={e=>{setUndo(null);setPrompt(e.target.value);if(error==="输入你的消息或创作要求。")setError("")}}
                  onKeyDown={(e) => {
                    if (!e.nativeEvent.isComposing && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void generate();
                    }
                  }}
                />
                <Assets project={project} busy={busy||!!rendering} remove={removeAsset}/>
                {undo&&<button className="restore" onClick={()=>{setPrompt(undo.text);if(specMode==="auto")setDuration(undo.duration);setUndo(null);promptRef.current?.focus()}}><Undo2 size={15}/>恢复原文</button>}
                {prompt.length>=3500&&<small className="prompt-count" role="status">{prompt.length} / 4000</small>}
                <div className="composer-bottom">
                  <div className="composer-options">
                    <Upload busy={busy||!!rendering} upload={uploadAssets}/>
                    {home&&<button className="open-workbench" title="预览与创作参数" aria-label="打开预览工作台" onClick={()=>{setTab("preview");setPreviewOpen(true)}}><SlidersHorizontal size={17}/></button>}
                    <StudioSelect label="规格规划" value={specMode} onChange={value=>{setSpecMode(value);configureProject({specMode:value});}} options={[
                      {value:'auto',label:'AI 决定规格',description:'根据你的需求规划时长、画幅与画质'},
                      {value:'manual',label:'手动指定规格',description:'采用你在界面指定的成品规格'},
                    ]}/>
                    {specMode==='auto'&&<div className="vf-aspects" role="group" aria-label="快捷画幅">
                      {(['16:9','9:16','1:1'] as const).map(v=><button key={v} title="手动设置画幅" onClick={()=>{setAspect(v);configureProject({aspect:v})}}>{v}</button>)}
                    </div>}
                    {specMode==='manual'&&<>
                    <StudioSelect
                      label="视频时长"
                      icon={<Clock size={14} />}
                      value={duration}
                      onChange={value=>{setDuration(value);configureProject({duration:value});}}
                      options={[
                        ...(![15,30,60].includes(duration)?[{value:duration,label:`${duration} 秒`,description:'自定义视频时长'}]:[]),
                        {
                          value: 15,
                          label: "15 秒",
                          description: "简短有力，适合社交预告",
                        },
                        {
                          value: 30,
                          label: "30 秒",
                          description: "从容展开，适合产品与品牌",
                        },
                        {
                          value: 60,
                          label: "60 秒",
                          description: "完整叙事，留出更多表达空间",
                        },
                      ]}
                    />
                    <StudioSelect
                      label="画面比例"
                      icon={<Monitor size={14} />}
                      value={aspect}
                      onChange={value=>{setAspect(value);configureProject({aspect:value});}}
                      options={[
                        {
                          value: "16:9",
                          label: "16:9",
                          description: "横屏 · 适合电脑与大屏",
                        },
                        {
                          value: "9:16",
                          label: "9:16",
                          description: "竖屏 · 适合手机短视频",
                        },
                        {
                          value: "1:1",
                          label: "1:1",
                          description: "方形 · 适合社交动态",
                        },
                      ]}
                    />
                    <span className="creative-hint">
                      <Sparkles size={13} /> 自由创作
                    </span>
                    </>}
                  </div>
                  <button
                    className="generate-button"
                    onPointerMove={e=>{
                      if(!home||e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
                      const r=e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.translate=`${(e.clientX-r.left-r.width/2)*.06}px ${(e.clientY-r.top-r.height/2)*.1}px`;
                    }}
                    onPointerLeave={e=>{e.currentTarget.style.translate='';}}
                    onClick={() => void generate()}
                    disabled={busy||!!(prompt.trim()&&capabilities.polish===false)}
                    title={
                      rendering
                        ? "发送修改要求，AI 会继续当前工程"
                        : busy
                          ? "正在提交…"
                          : "发送消息，让 AI 开始处理"
                    }
                    aria-label={rendering?'发送修改要求':'发送消息'}
                  >
                    {busy ? (
                      <LoaderCircle size={18} className="spin" />
                    ) : (
                      <>{home&&<span>开始创作</span>}<ArrowUp size={19} /></>
                    )}
                  </button>
                </div>
              </div>
              <div className="vf-assist">
                {capabilities.polish===false&&<span role="status">生成服务未配置 · 可先编辑草稿</span>}
                {recommendation&&workflow==='auto'&&<button onClick={()=>{setWorkflow(recommendation.id);configureProject({workflow:recommendation.id})}}><Sparkles size={14}/>建议：{recommendation.label}</button>}
                {workflow!=='auto'&&<button onClick={()=>{setWorkflow("auto");configureProject({workflow:'auto'})}}>{workflows.find(w=>w.id===workflow)?.label} ×</button>}
              </div>
              <div className="composer-foot">
                <span>{specMode==="auto"?"AI 将根据内容规划画幅与时长":`${aspect} · ${duration} 秒 · ${exportFps} fps`}</span>
                <span>⌘ / Ctrl + Enter 发送</span>
              </div>
            </div>
          </main>
          {split&&<div role="separator" tabIndex={0} aria-label="调整双栏宽度" aria-orientation="vertical" aria-valuenow={ratio} aria-valuemin={35} aria-valuemax={60} className="vf-resize"
            onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){const r=e.currentTarget.parentElement!.getBoundingClientRect();setRatio(Math.max(35,Math.min(60,Math.round((e.clientX-r.left)*100/r.width))))}}}
            onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();setRatio(Math.max(35,Math.min(60,ratio+(e.key==='ArrowRight'?2:-2))))}}}
            onDoubleClick={()=>setRatio(44)}/>}
          <section ref={previewPanelRef} id="workspace-preview" className="preview-panel" tabIndex={0}
            role="tabpanel" aria-labelledby="studio-view-preview" hidden={!previewOpen&&!split}>
            <div className="preview-workbench-toolbar">
              <div className="preview-tabs" aria-label="预览功能">
              <button
                type="button"
                className={tab === "preview" ? "active" : ""}
                aria-pressed={tab === "preview"}
                onClick={() => setTab("preview")}
              >
                <Play size={14} /> 视频预览
              </button>
              <button
                type="button"
                className={tab === "settings" ? "active" : ""}
                aria-pressed={tab === "settings"}
                onClick={() => setTab("settings")}
              >
                <Layers size={15} /> 创作参数
              </button>
              </div>
              {split&&<Tool label="放大预览" onClick={()=>{setPaired(false);setPreviewOpen(true)}}><Maximize2/></Tool>}
              {versions.length>1&&<select aria-label="历史版本" value={completed?.id} onChange={e=>setVersion(e.target.value)}>{versions.map((r,i)=><option key={r.id} value={r.id}>V{i+1} · {new Date(r.createdAt).toLocaleDateString('zh-CN')}{i===versions.length-1?' 最新':''}</option>)}</select>}
              {completed && <a className="workbench-export" href={`/api/projects/${activeId}/video/${completed.id}?download=1`}>
                <Download size={15}/> 导出视频
              </a>}
            </div>
            <div className="preview-workbench" hidden={tab !== "preview"}>
              <div className="preview-stage">
                <div className="preview-card">
                  <div className="preview-stage-heading">
                    <span><Film size={16}/> {completed ? '成片' : '预览画布'}</span>
                    {completed?.projectConfiguration && <small>
                      {completed.projectConfiguration.width} × {completed.projectConfiguration.height} · {completed.projectConfiguration.fps} fps
                    </small>}
                  </div>
                  {completed ? (
                    <ReviewPlayer key={completed.id} url={`/api/projects/${activeId}/video/${completed.id}`}
                      videoRef={videoRef} fps={completed.projectConfiguration?.fps??project?.brief?.exportFps}
                      initialTime={reviewPositions.current.get(completed.id)}
                      markers={reviewDrafts[completed.id]?.map(note => note.time)}
                      onPosition={seconds => {reviewPositions.current.set(completed.id, seconds);if(completed===versions.at(-1)){const i=sceneTimeline.findIndex(({scene,start})=>seconds>=start&&seconds<start+scene.duration);if(i>=0&&i!==selectedScene)setSelectedScene(i)}}}/>
                  ) : (
                    <div className="preview-screen">
                        <div className="preview-empty" role="status">
                          <span
                            className="preview-placeholder-icon"
                            aria-hidden="true"
                          >
                            <Clapperboard size={24} />
                          </span>
                          <strong>
                            {rendering ? "正在创作" : "暂无成片"}
                          </strong>
                          <small>
                            {rendering
                              ? job?.message
                              : "完成创作后，视频会显示在这里。"}
                          </small>
                          {!rendering && <button type="button" className="workbench-start" onClick={() => {
                            setPreviewOpen(false);
                            requestAnimationFrame(() => promptRef.current?.focus());
                          }}>去创作</button>}
                        </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="preview-inspector">
                {completed&&completed!==versions.at(-1)&&<button className="split-switch" onClick={()=>setVersion('')}>回到最新版本改稿</button>}
                {completed===versions.at(-1)&&completed?.generationMode === 'harness' &&
                  <ReviewNotes key={completed.id} drafts={reviewDrafts[completed.id] ?? []}
                    setDrafts={notes => setReviewDrafts(current => ({ ...current, [completed.id]: notes }))}
                    onCapture={() => {
                      const video = videoRef.current;
                      if (!video || !Number.isFinite(video.duration)) return;
                      video.pause();
                      const fps = completed.projectConfiguration?.fps ?? project?.brief?.exportFps ?? 30;
                      return Math.round(Math.min(video.currentTime, Math.max(0, video.duration - 1 / fps)) * 1000) / 1000;
                    }}
                    onSeek={seconds => {
                      videoRef.current?.pause();
                      goToVideoTime(videoRef.current, seconds);
                    }}
                    onSubmit={submitVideoReview} disabled={busy || Boolean(rendering)}
                    error={reviewError?.sourceJobId === completed.id ? reviewError.message : undefined}/>}
                {project?.storyboard&&completed===versions.at(-1) ? (
                  <section className="workbench-storyboard" aria-labelledby="workbench-storyboard-title">
                    <div className="section-title">
                      <h2 id="workbench-storyboard-title">{job?.generationMode === 'whole-film' ? '全片节拍' : '分镜'}</h2>
                      <span>{project.storyboard.scenes.length} 个{job?.generationMode === 'whole-film' ? '阶段' : '镜头'}</span>
                    </div>
                    <details className="review-brief">
                      <summary>创作简报</summary>
                      <h3>{project.storyboard.title}</h3>
                      <p>{project.storyboard.concept}</p>
                      <dl>
                        <div><dt>视觉方向</dt><dd>{project.storyboard.visualStyle}</dd></div>
                        <div><dt>情绪走向</dt><dd>{project.storyboard.emotionalArc}</dd></div>
                      </dl>
                    </details>
                    <div className="storyboard-list">
                      {sceneTimeline.map(({ scene: s, start }, i) => (
                        <SceneCard
                          key={s.id}
                          scene={s}
                          start={start}
                          selected={selectedScene === i}
                          onSelect={() => {
                            setSelectedScene(i);
                            if (completed) {
                              reviewPositions.current.set(completed.id, start);
                              goToVideoTime(videoRef.current, start);
                            }
                          }}
                        />
                      ))}
                    </div>
                    {scene && (
                      <div className="scene-detail">
                        <h4>{scene.title}</h4>
                        <p>{scene.description}</p>
                        <div>
                          <span>
                            <Camera size={12} />
                            {scene.camera ? cameraNames[scene.camera]??scene.camera : '全片统一运动'}
                          </span>
                          {scene.transition && <span>{transitionNames[scene.transition]??scene.transition}</span>}
                        </div>
                      </div>
                    )}
                  </section>
                ) : null}
                {completed?.tokenUsage && (
                  <div className="billing-result">
                    <strong>本次模型使用量</strong>
                    <span>
                      {completed.tokenUsage.totalTokens.toLocaleString()} tokens · {completed.tokenUsage.calls} 次调用
                    </span>
                      {completed.quotaUnits != null && <span>本次视频任务额度：{completed.quotaUnits} 积分</span>}
                  </div>
                )}
              </div>
            </div>
              <div className="settings workbench-settings" hidden={tab !== "settings"}>
                <h3>创作参数</h3>
                <p>这些参数会应用于下一次视频创作。</p>
                <label>画面比例</label>
                <div className="aspect-options">
                  {(["16:9", "9:16", "1:1"] as const).map((a, i) => (
                    <button
                      key={a}
                      className={aspect === a ? "active" : ""}
                      onClick={() => {setAspect(a);configureProject({aspect:a});}}
                    >
                      {i === 0 ? (
                        <Monitor size={22} />
                      ) : i === 1 ? (
                        <Smartphone size={22} />
                      ) : (
                        <Square size={22} />
                      )}
                      <span>{a}</span>
                    </button>
                  ))}
                </div>
                <label>视频时长</label>
                <div className="duration-options">
                  {(workflow === 'motion-graphics' ? [3, 5, 8] : [15, 30, 60]).map((d) => (
                    <button
                      key={d}
                      className={duration === d ? "active" : ""}
                      onClick={() => {setDuration(d);configureProject({duration:d});}}
                    >
                      {d} 秒
                    </button>
                  ))}
                </div>
                <label className="audio-option">自定义秒数 <input aria-label="自定义视频秒数" type="number" min="1" max="600" value={duration} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=600){setDuration(n);configureProject({duration:n});}}} /></label>
                <label>视觉风格</label>
                <StudioSelect
                  label="视觉风格"
                  wide
                  value={style}
                  onChange={value=>{setStyle(value);configureProject({style:value});}}
                  options={[
                    {
                      value: "cinematic",
                      label: "电影感",
                      description: "叙事与氛围 · 细腻的光影和情绪",
                    },
                    {
                      value: "minimal",
                      label: "极简",
                      description: "克制与留白 · 让主体更鲜明",
                    },
                    {
                      value: "vibrant",
                      label: "活力",
                      description: "色彩与节奏 · 大胆表达创意",
                    },
                  ]}
                />
                <StudioSelect label="导出画质" wide value={exportResolution} onChange={value=>{setExportResolution(value);configureProject({exportResolution:value==='original'?null:value});}} options={[
                  {value:'original',label:'保持工程画质',description:'不改变已有工程的分辨率'},
                  {value:'720p',label:'720p',description:'轻量文件 · 由你选择降低分辨率'},
                  {value:'1080p',label:'1080p',description:'默认 · 清晰全高清'},
                  {value:'4k',label:'4K',description:'超高清 · 渲染耗时更长'},
                ]}/>
                <StudioSelect label="视频帧率" wide value={exportFps} onChange={value=>{setExportFps(value);configureProject({exportFps:value});}} options={[
                  ...(![24,30,60].includes(exportFps)?[{value:exportFps,label:`${exportFps} FPS`,description:'AI 规划的帧率'}]:[]),
                  {value:24,label:'24 FPS',description:'适合克制的电影节奏'},
                  {value:30,label:'30 FPS',description:'适合一般演示与图解'},
                  {value:60,label:'60 FPS',description:'适合细腻快速的运动'},
                ]}/>
                <label>创作类型</label>
                <StudioSelect label="本轮任务" wide value={taskMode} onChange={value=>{setTaskMode(value);configureProject({taskMode:value});}} options={[
                  {value:'auto',label:'智能处理',description:'根据你的消息讨论、研究或制作'},
                  {value:'chat',label:'先讨论',description:'正常沟通，不要求交付视频'},
                  {value:'video',label:'制作成片',description:'本轮必须完成视频并交付'},
                ]}/>
                <StudioSelect label="创作类型" wide value={workflow}
                  onChange={(value) => { setWorkflow(value); setDuration(value === 'motion-graphics' ? 5 : 30);configureProject({workflow:value,duration:value==='motion-graphics'?5:30}); }}
                  options={[{ value: 'auto', label: '自动判断', description: '按需求与素材选择，通用流程兜底' }, ...workflows.map(w => ({ value: w.id, label: w.label, description: w.description }))]} />
                <label>网站、Figma 或 PR 链接</label>
                <input className="source-url-input" type="url" aria-label="素材来源链接" placeholder="https://…" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} />
                <label>项目素材</label>
                <input type="file" multiple aria-label="上传项目素材" disabled={busy || !!rendering}
                  accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.wav,.mp3,.m4a,.srt,.vtt,.json,.tsx,.ts,.jsx,.js,.css,.txt,.md"
                  onChange={e => { void uploadAssets(e.target.files); e.target.value = ''; }} />
                <small>单文件最大 100 MB；支持图片、视频、声音、字幕和源码。</small>
                {project?.assets?.map(a => <div className="asset-row" key={a.id}>
                  <span title={a.name}>{a.name}</span>
                  <button type="button" aria-label={`删除素材 ${a.name}`} disabled={busy || !!rendering} onClick={() => void removeAsset(a.id)}><Trash2 size={14} /></button>
                </div>)}
                <label className="audio-option"><input type="checkbox" checked={narrationEnabled} disabled={!capabilities.narration} onChange={e => {setNarrationEnabled(e.target.checked);configureProject({narrationEnabled:e.target.checked});}} /> 自动配音</label>
                {job?.projectConfiguration&&<p className="composer-foot">当前工程：{job.projectConfiguration.width} × {job.projectConfiguration.height} · {job.projectConfiguration.fps} FPS · {job.projectConfiguration.duration} 秒</p>}
                <label className="audio-option">创作方式 <select aria-label="创作技术选择" value={engine} onChange={e=>{const engine=e.target.value as NonNullable<Brief['engine']>;setEngine(engine);configureProject({engine});}}><option value="auto">让 AI 选择</option><option value="browser">浏览器图形与动画</option><option value="hyperframes">Hyperframes</option><option value="remotion">Remotion</option><option value="blender">Blender 3D</option></select></label>
                <label className="audio-option">配音服务 <select aria-label="配音服务选择" value={voiceProvider} onChange={e=>{const voiceProvider=e.target.value as NonNullable<Brief['voiceProvider']>;setVoiceProvider(voiceProvider);configureProject({voiceProvider});}}><option value="auto">自动选择</option>{['gateway','kokoro','elevenlabs','edge','minimax'].map(id=><option key={id} value={id} disabled={!capabilities.voices.find(v=>v.id===id)?.configured}>{({gateway:'配音网关',kokoro:'本地 Kokoro',elevenlabs:'ElevenLabs',edge:'edge-tts',minimax:'MiniMax'} as Record<string,string>)[id]}{capabilities.voices.find(v=>v.id===id)?.configured?'':'（待配置）'}</option>)}</select></label>
                {!capabilities.narration && <small>配音服务配置后可用，也可以上传声音素材。</small>}
                <label className="audio-option"><input type="checkbox" checked={captionsEnabled} onChange={e => {setCaptionsEnabled(e.target.checked);configureProject({captionsEnabled:e.target.checked});}} /> 使用上传字幕</label>
                <label>背景音乐</label>
                <StudioSelect label="背景音乐" wide value={music} onChange={value=>{setMusic(value);configureProject({music:value});}} options={[
                  { value: 'none', label: '无背景音乐' },
                  { value: 'generated', label: '自动配乐', description: '按画面节奏编排旋律、和声与鼓点' },
                  { value: 'uploaded', label: '使用上传音乐' },
                ]} />
                <div className="settings-note">
                  <Sparkles size={19} />
                  <p>
                    DeepSeek 自主制作工程，可在对话中随时追加修改。{capabilities.mediaGeneration ? '可按需生成原创画面。' : '可导入图片或视频素材。'}{capabilities.vision ? '支持实际画面评审。' : '当前使用内容与代码检查。'}
                  </p>
                </div>
              </div>
          </section>
        </div>
      </div>
      {modal === "billing" && (
        <OfficialQuotaModal
          official={usage.official}
          onClose={() => setModal(null)}
          onRefresh={refresh}
        />
      )}
      {modal && modal !== "billing" && (
        <div className="modal-backdrop" onClick={() => !busy && setModal(null)}>
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="项目操作"
            onSubmit={modalAction}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !busy) setModal(null);
            }}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="关闭"
              disabled={busy}
              onClick={() => setModal(null)}
            >
              <X size={20} />
            </button>
            <span className="modal-icon">
              <Folder size={24} />
            </span>
            <h2>
              {modal === "delete"
                ? "删除这个项目？"
                : modal === "rename"
                  ? "给项目一个新名字"
                  : "一个新故事，从这里开始"}
            </h2>
            <p>
              {modal === "delete"
                ? `「${modalProject?.name}」中的分镜、记录和视频会一并删除。`
                : "用一个名字，把灵感收好。"}
            </p>
            {modal !== "delete" && (
              <input
                aria-label="项目名称"
                autoFocus
                placeholder="例如：我的第一支品牌短片"
                value={projectName}
                maxLength={80}
                required
                onChange={(e) => setProjectName(e.target.value)}
              />
            )}
            {error && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
            <button
              className={`primary ${modal === "delete" ? "danger" : ""}`}
              disabled={busy}
            >
              {busy
                ? "处理中…"
                : modal === "delete"
                  ? "确认删除"
                  : modal === "rename"
                    ? "保存名称"
                    : "创建项目"}
              <ArrowRight size={17} />
            </button>
          </form>
        </div>
      )}
      {notice&&<div className="attention-toast" role="status" aria-live="polite"><Bell size={21}/><div><strong>{notice.title}</strong><button onClick={()=>{showAttention(notice.projectId,notice.questionId);if(!notice.questionId)setNotice(null);}}>{notice.questionId?'查看并回答':'点击查看'}</button></div><button className="attention-close" aria-label="关闭提醒" onClick={()=>setNotice(null)}><X size={16}/></button></div>}
    </div>
  );
}
export function activate(
  element: HTMLElement = document.getElementById("root")!,
) {
  const root = createRoot(element);
  root.render(<App />);
  return () => root.unmount();
}
