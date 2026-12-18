import React, { useRef, useState } from 'react';
import { Maximize2, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { reviewTime } from '../../../shared/review-timeline.js';

const speeds = [0.25, 0.5, 1, 1.5, 2];

export function goToVideoTime(video: HTMLVideoElement | null, seconds: number) {
  if (!video || !Number.isFinite(video.duration)) return;
  video.currentTime = Math.max(0, Math.min(video.duration, seconds));
}

export function ReviewPlayer({
  url, fps = 30, videoRef, initialTime = 0, onPosition, autoPlay = false, markers = [],
}: {
  url: string;
  fps?: number;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  initialTime?: number;
  onPosition?: (seconds: number) => void;
  autoPlay?: boolean;
  markers?: number[];
}) {
  const localVideo = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? localVideo;
  const player = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [frameRatio, setFrameRatio] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');
  const sync = (video: HTMLVideoElement) => {
    setCurrent(video.currentTime);
    onPosition?.(video.currentTime);
  };
  const seek = (seconds: number) => {
    goToVideoTime(ref.current, seconds);
    if (ref.current) sync(ref.current);
  };
  const step = (direction: number) => {
    const video = ref.current;
    if (!video || !duration) return;
    video.pause();
    const lastFrame = Math.max(0, Math.ceil(duration * fps - 0.0001) - 1);
    const frame = Math.floor(video.currentTime * fps + 0.001) + direction;
    seek(Math.max(0, Math.min(lastFrame, frame)) / fps);
  };
  const togglePlay = async () => {
    const video = ref.current;
    if (!video) return;
    if (!video.paused) video.pause();
    else {
      setError('');
      await video.play().catch(() => setError('视频未能播放，请重试。'));
    }
  };
  const fullscreen = async () => {
    const target = player.current;
    if (!target?.requestFullscreen) return;
    const action = document.fullscreenElement === target ? document.exitFullscreen() : target.requestFullscreen();
    await action.catch(() => setError('当前浏览器未能打开全屏。'));
  };

  return <div className="review-player" ref={player}>
    <div className="review-video" style={{ '--review-ratio': frameRatio } as React.CSSProperties}>
      <video ref={ref} src={url} playsInline preload="metadata" autoPlay={autoPlay} aria-label="成片预览"
        onLoadedMetadata={e => {
          setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0);
          const { videoWidth, videoHeight } = e.currentTarget;
          if (videoWidth && videoHeight) setFrameRatio(videoWidth / videoHeight);
          if (initialTime > 0) seek(initialTime);
        }}
        onDurationChange={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onTimeUpdate={e => sync(e.currentTarget)}
        onSeeked={e => sync(e.currentTarget)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError('视频加载失败，请刷新页面后重试。')}
      />
    </div>
    <div className="review-transport">
      <input className="review-scrubber" type="range" min="0" max={duration || 1} step="0.001"
        aria-label="播放位置" aria-valuetext={reviewTime(current)} value={Math.min(current, duration)} disabled={!duration}
        onChange={e => seek(e.currentTarget.valueAsNumber)} />
      {duration > 0 && markers.length > 0 && <div className="review-timeline-marks" aria-label="时间轴上的改稿标记">
        {markers.map((time, index) => <button type="button" key={index}
          style={{left: `${Math.min(100, 100 * time / duration)}%`}}
          aria-label={`定位标记 ${index + 1}（${reviewTime(time)}）`} title={reviewTime(time)}
          onClick={() => { ref.current?.pause(); seek(time); }}/>)}
      </div>}
      <div className="review-transport-row">
        <div className="review-frame-controls">
          <button type="button" onClick={() => step(-1)} disabled={!duration} aria-label="上一帧" title="上一帧"><SkipBack size={16}/></button>
          <button type="button" className="review-play" onClick={() => void togglePlay()} disabled={!duration}
            aria-label={playing ? '暂停' : '播放'} title={playing ? '暂停' : '播放'}>
            {playing ? <Pause size={15}/> : <Play size={15}/>}
          </button>
          <button type="button" onClick={() => step(1)} disabled={!duration} aria-label="下一帧" title="下一帧"><SkipForward size={16}/></button>
        </div>
        <span className="review-time">{reviewTime(current)} <span>/</span> {reviewTime(duration)}</span>
        <div className="review-output-controls">
          <select aria-label="播放速度" value={speed} onChange={e => {
            const rate = Number(e.currentTarget.value);
            setSpeed(rate);
            if (ref.current) ref.current.playbackRate = rate;
          }}>{speeds.map(rate => <option key={rate} value={rate}>{rate}×</option>)}</select>
          <button type="button" disabled={!duration} aria-label={muted ? '取消静音' : '静音'} title={muted ? '取消静音' : '静音'}
            onClick={() => { if (ref.current) ref.current.muted = !muted; setMuted(!muted); }}>
            {muted ? <VolumeX size={16}/> : <Volume2 size={16}/>}
          </button>
          <button type="button" disabled={!duration} aria-label="全屏预览" title="全屏预览"
            onClick={() => void fullscreen()}><Maximize2 size={15}/></button>
        </div>
      </div>
    </div>
    {error && <p className="review-error" role="alert">{error}</p>}
  </div>;
}
