import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Preview from "../components/Preview";
import ShotTimeline from "../components/ShotTimeline";
import ExportPanel from "../components/ExportPanel";
import VoicePanel from "../components/VoicePanel";
import SubtitlePanel from "../components/SubtitlePanel";
import MusicPanel from "../components/MusicPanel";
import VersionPanel from "../components/VersionPanel";
import AgentComposer from "../components/agent/AgentComposer";
import AgentThread from "../components/agent/AgentThread";
import ProjectRail from "../components/agent/ProjectRail";
import AgentIcon from "../components/agent/AgentIcon";
import { useAgentRun } from "../hooks/useAgentRun";
import {
  cancelRender,
  createRender,
  editAndCompile,
  DEFAULT_SUBTITLE,
  generateTTS,
  getProject,
  getRender,
  getVoices,
  qualityCheck,
  undoProject,
  updateProject,
  uploadHyperFramesAsset,
  updateHyperFramesAudioPlan,
} from "../api/studio";
import type {
  AspectRatio,
  ChatMessage,
  Project,
  SubtitleConfig,
  TtsAudio,
  Voice,
} from "../api/types";
import type { DirectorDocument, RenderTask } from "../director/types";

type Tab =
  | "preview"
  | "voice"
  | "subtitle"
  | "music"
  | "quality"
  | "export"
  | "history";
export default function Studio() {
  const location = useLocation(),
    navigate = useNavigate(),
    { projectId: urlId } = useParams();
  const init = location.state as {
    topic?: string;
    theme?: string;
    aspect?: AspectRatio;
    template?: string;
    context?: string;
  } | null;
  const [projectId, setProjectId] = useState<string | undefined>(urlId),
    [topic, setTopic] = useState(init?.topic || ""),
    [theme, setTheme] = useState(init?.theme || "商务"),
    [aspect, setAspect] = useState<AspectRatio>(init?.aspect || "16:9"),
    [document, setDocument] = useState<DirectorDocument | null>(null),
    [revision, setRevision] = useState(0),
    [previewRevision, setPreviewRevision] = useState<string | number>(0),
    [sceneId, setSceneId] = useState<string>(),
    [shotId, setShotId] = useState<string>(),
    [voices, setVoices] = useState<Voice[]>([]),
    [voice, setVoice] = useState("mimo_default"),
    [speed, setSpeed] = useState(.92),
    [subtitleStyle, setSubtitleStyle] =
      useState<SubtitleConfig>(DEFAULT_SUBTITLE),
    [audios, setAudios] = useState<TtsAudio[]>([]),
    [hasTts, setHasTts] = useState(false),
    [generatingTts, setGeneratingTts] = useState(false),
    [plan, setPlan] = useState("free"),
    [legacyMessages, setLegacyMessages] = useState<ChatMessage[]>([]),
    [tab, setTab] = useState<Tab>("preview"),
    [railCollapsed, setRailCollapsed] = useState(false),
    [canvasCollapsed, setCanvasCollapsed] = useState(false),
    [mobileTab, setMobileTab] = useState<"agent" | "canvas">("agent"),
    [compileState, setCompileState] = useState("待生成"),
    [quality, setQuality] = useState<Record<string, any> | null>(null),
    [qualityBusy, setQualityBusy] = useState(false),
    [task, setTask] = useState<RenderTask | null>(null);
  const started = useRef(false);
  const title = document?.meta.title || topic || "未命名视频";
  const issues = useMemo(
    () => quality?.stages?.semantic?.issues || [],
    [quality],
  );
  void audios;
  void plan;
  const applyProject = useCallback((p: Project) => {
    setProjectId(p.id);
    setTopic(p.topic || "");
    setTheme(p.theme || "商务");
    setDocument(p.document);
    setRevision(p.revision || 0);
    setVoice(p.voice || "mimo_default");
    setSpeed(p.speed || .92);
    setHasTts(p.has_tts);
    setPlan(p.plan || "free");
    setLegacyMessages(Array.isArray(p.messages) ? p.messages : []);
    if (p.document) {
      setAspect(p.document.meta.aspect);
      const cs = p.document.audioPlan.captionStyle;
      setSubtitleStyle({
        enabled: cs.enabled,
        font: cs.font,
        color: cs.color,
        size: cs.size,
        position: cs.position,
        background: cs.background,
        dual: cs.dual,
      });
      setSceneId((s) =>
        s && p.document?.scenes.some((x) => x.id === s)
          ? s
          : p.document?.scenes[0]?.id,
      );
      setCompileState("已编译");
    }
  }, []);
  const updated = useCallback((payload: Record<string, any>) => {
    if (payload.document) {
      const d = payload.document as DirectorDocument;
      setDocument(d);
      setSceneId(String(payload.sceneId || d.scenes[0]?.id));
      setShotId(String(payload.shotId || d.scenes[0]?.shots[0]?.id));
      setCompileState("局部编译完成");
    }
    if (typeof payload.revision === "number") setRevision(payload.revision);
    setTab("preview");
    setMobileTab("canvas");
  }, []);
  const agent = useAgentRun({
    projectId,
    aspect,
    theme,
    template: init?.template,
    context: init?.context,
    onProjectCreated: (id) => {
      setProjectId(id);
      if (urlId !== id) navigate(`/studio/${id}`, { replace: true });
    },
    onProjectUpdated: updated,
  });
  useEffect(() => {
    getVoices()
      .then(setVoices)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!urlId) {
      setDocument(null);
      setProjectId(undefined);
      started.current = false;
      return;
    }
    getProject(urlId)
      .then(applyProject)
      .catch(() => navigate("/studio", { replace: true }));
  }, [urlId, applyProject, navigate]);
  useEffect(() => {
    if (started.current || urlId || !init?.topic) return;
    started.current = true;
    void agent.send(init.topic);
  }, [agent, init?.topic, urlId]);
  useEffect(() => {
    if (!projectId) return;
    const t = setTimeout(
      () =>
        updateProject(projectId, {
          title,
          topic,
          voice,
          speed,
          subtitle_style: subtitleStyle,
          has_tts: hasTts,
        })
          .then((p) => {
            setRevision(p.revision);
            setDocument(p.document);
          })
          .catch(() => {}),
      700,
    );
    return () => clearTimeout(t);
  }, [projectId, title, topic, voice, speed, subtitleStyle, hasTts]);
  useEffect(() => {
    if (!task || !["queued", "running"].includes(task.status)) return;
    const timer = setInterval(
      () =>
        getRender(task.id)
          .then(setTask)
          .catch(() => {}),
      1200,
    );
    return () => clearInterval(timer);
  }, [task]);
  const send = async (message: string) => {
    if (!topic) setTopic(message);
    await agent.send(message);
  };
  const edit = async (instruction: string, sid: string, shid?: string) => {
    if (!projectId) return;
    setCompileState("AI 正在重写场景源码…");
    try {
      const result = await editAndCompile(projectId, {
        instruction, sceneId: sid, shotId: shid, expectedRevision: revision,
      });
      setDocument(result.document);
      setRevision(result.revision);
      setPreviewRevision(`${result.revision}-${result.preview.compilationHash}`);
      setQuality(result.quality);
      setSceneId(sid);
      if (shid) setShotId(shid);
      setCompileState(`已增量编译 ${result.affectedSceneIds.length} 个场景`);
      setTab("preview");
      setMobileTab("canvas");
    } catch (error) {
      setCompileState(error instanceof Error ? `修改失败：${error.message}` : "修改失败");
      throw error;
    }
  };
  const selectShot = (sid: string, id: string) => {
    setSceneId(sid);
    setShotId(id);
  };
  const selectTarget = async (sid: string, targetId: string) => {
    const scene = document?.scenes.find((s) => s.id === sid),
      shot = scene?.shots.find((s) => s.id === shotId);
    if (shot)
      await edit(
        `把当前镜头的唯一主焦点改为 ${targetId}，保持时长和其他镜头不变`,
        sid,
        shot.id,
      );
  };
  const runQuality = async (draft = false) => {
    if (!projectId) return;
    setQualityBusy(true);
    try {
      setQuality(await qualityCheck(projectId, draft));
      setCompileState("质量检查完成");
    } finally {
      setQualityBusy(false);
    }
  };
  const render = async (q: "draft" | "standard" | "high") => {
    if (projectId) setTask(await createRender(projectId, q));
  };
  const generateVoice = async () => {
    if (!projectId) return;
    setGeneratingTts(true);
    try {
      const r = await generateTTS(projectId, voice, speed);
      setAudios(r.audios);
      setHasTts(true);
      setCompileState("音频已编译");
    } finally {
      setGeneratingTts(false);
    }
  };
  const uploadMusic = async (file: File) => {
    if (!projectId) return;
    setGeneratingTts(true);
    try {
      const r = await uploadHyperFramesAsset(projectId, "music", file);
      applyProject(r.project);
      setCompileState("配乐已编译");
    } finally {
      setGeneratingTts(false);
    }
  };
  const changeAudioPlan = async (patch: {musicEnabled?:boolean;musicVolume?:number;duckUnderNarration?:boolean}) => {
    if (!projectId) return;
    const result = await updateHyperFramesAudioPlan(projectId, patch);
    applyProject(result.project);
    setCompileState("音频计划已编译");
  };
  const busy =
      !!agent.activeRun &&
      ["queued", "running"].includes(agent.activeRun.status),
    waiting = agent.activeRun?.status === "waiting";
  return (
    <div className="studio-v15 director-studio">
      <ProjectRail
        projectId={projectId}
        title={title}
        document={document}
        currentSceneId={sceneId}
        collapsed={railCollapsed}
        onToggle={() => setRailCollapsed((x) => !x)}
        onGotoScene={(id) => {
          setSceneId(id);
          setShotId(document?.scenes.find((s) => s.id === id)?.shots[0]?.id);
        }}
        onOpenHistory={() => setTab("history")}
      />
      <main
        className={`agent-workspace ${mobileTab === "agent" ? "is-mobile-active" : ""}`}
      >
        <header className="workspace-header">
          <div>
            <strong>{title}</strong>
            <span className="v2-badge">V2 导演</span>
            <small>revision {revision}</small>
          </div>
          <div className="workspace-actions">
            <button
              onClick={() =>
                projectId && undoProject(projectId).then(applyProject)
              }
              disabled={!document || busy}
            >
              ↶ 撤销
            </button>
            <button
              onClick={() => {
                setTab("quality");
                void runQuality(false);
              }}
              disabled={!document || qualityBusy}
            >
              <AgentIcon name="spark" size={16} />
              质量检查
            </button>
            <button
              className="is-primary"
              onClick={() => setTab("export")}
              disabled={!document}
            >
              导出
            </button>
          </div>
        </header>
        <AgentThread
          runs={agent.runs}
          events={agent.events}
          progress={agent.progress}
          legacyMessages={legacyMessages}
          legacyProject={projectId && topic ? { title, topic } : undefined}
          onRespond={agent.respond}
          onRetry={agent.retry}
        />
        <AgentComposer
          busy={busy}
          waiting={waiting}
          onSend={send}
          onCancel={agent.cancel}
        />
      </main>
      <aside
        className={`canvas-workspace ${canvasCollapsed ? "is-collapsed" : ""} ${mobileTab === "canvas" ? "is-mobile-active" : ""}`}
      >
        <header className="canvas-header">
          <nav>
            {(
              [
                "preview",
                "voice",
                "subtitle",
                "music",
                "quality",
                "export",
                "history",
              ] as Tab[]
            ).map((x) => (
              <button
                key={x}
                className={tab === x ? "is-active" : ""}
                onClick={() => setTab(x)}
              >
                {
                  {
                    preview: "预览",
                    voice: "配音",
                    subtitle: "字幕",
                    music: "配乐",
                    quality: "质量",
                    export: "导出",
                    history: "历史",
                  }[x]
                }
              </button>
            ))}
          </nav>
          <button
            className="canvas-collapse"
            onClick={() => setCanvasCollapsed((x) => !x)}
          >
            <AgentIcon name="panel" size={17} />
          </button>
        </header>
        {!canvasCollapsed && (
          <div className="canvas-body">
            {tab === "preview" && (
              <>
                <div className="canvas-preview">
                  <Preview
                    projectId={projectId}
                    document={document}
                    previewRevision={previewRevision}
                    currentSceneId={sceneId}
                    currentShotId={shotId}
                    onScene={setSceneId}
                    onShot={selectShot}
                    onTarget={selectTarget}
                    onEdit={edit}
                    compileState={compileState}
                    qualityIssues={issues}
                  />
                </div>
                {document && (
                  <ShotTimeline
                    document={document}
                    sceneId={sceneId}
                    shotId={shotId}
                    onSelect={selectShot}
                  />
                )}
              </>
            )}
            {tab === "voice" && (
              <VoicePanel
                voices={voices}
                voice={voice}
                speed={speed}
                hasTts={hasTts}
                generating={generatingTts}
                onChange={(v, s) => {
                  setVoice(v);
                  setSpeed(s);
                }}
                onGenerate={generateVoice}
              />
            )}{" "}
            {tab === "subtitle" && (
              <SubtitlePanel
                style={subtitleStyle}
                onChange={setSubtitleStyle}
              />
            )}{" "}
            {tab === "music" && (
              <MusicPanel projectId={projectId} document={document} busy={generatingTts} onUpload={uploadMusic} onChange={changeAudioPlan} />
            )}{" "}
            {tab === "quality" && (
              <div className="quality-panel">
                <div className="spread">
                  <strong>自动质量门禁</strong>
                  <button
                    onClick={() => void runQuality(true)}
                    disabled={qualityBusy}
                  >
                    {qualityBusy ? "检查中…" : "检查并草稿渲染"}
                  </button>
                </div>
                <p>语义镜头、lint、validate、inspect、动画时间线与草稿渲染。</p>
                {quality && (
                  <>
                    <b
                      className={
                        quality.passed ? "quality-pass" : "quality-fail"
                      }
                    >
                      {quality.passed ? "全部通过" : "需要修复"}
                    </b>
                    {issues.map((i: any, n: number) => (
                      <button
                        key={n}
                        className="quality-issue"
                        onClick={() => {
                          if (i.sceneId) setSceneId(i.sceneId);
                          if (i.shotId) setShotId(i.shotId);
                          setTab("preview");
                        }}
                      >
                        <em>{i.severity}</em>
                        <span>{i.message}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}{" "}
            {tab === "export" && (
              <ExportPanel
                projectId={projectId}
                hasVideo={!!document}
                task={task}
                onRender={render}
                onCancel={() => task && cancelRender(task.id).then(setTask)}
              />
            )}{" "}
            {tab === "history" && projectId && (
              <VersionPanel projectId={projectId} onRestored={applyProject} />
            )}
          </div>
        )}
      </aside>
      <nav className="studio-mobile-nav">
        <button onClick={() => setMobileTab("agent")}>Agent</button>
        <button onClick={() => setMobileTab("canvas")}>导演台</button>
      </nav>
    </div>
  );
}
