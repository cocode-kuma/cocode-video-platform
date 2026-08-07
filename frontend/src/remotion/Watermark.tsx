import { AbsoluteFill } from 'remotion'

/** 免费版水印：导出 720p 时叠加。 */
export const Watermark: React.FC<{ text?: string }> = ({ text = '酷码视频工作室 · 免费版' }) => {
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
      <div
        style={{
          padding: '10px 18px',
          margin: 18,
          fontSize: 16,
          fontWeight: 600,
          color: 'rgba(255,255,255,0.55)',
          background: 'rgba(0,0,0,0.28)',
          borderRadius: 8,
          backdropFilter: 'blur(2px)',
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  )
}
