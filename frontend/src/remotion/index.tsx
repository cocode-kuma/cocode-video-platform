import { Composition, registerRoot } from 'remotion'
import { VideoComposition, totalFrames } from './VideoComposition'
import { DEMO_DOCUMENT } from './schema/demo'

const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="video"
      component={VideoComposition}
      durationInFrames={totalFrames(DEMO_DOCUMENT)}
      fps={DEMO_DOCUMENT.meta.fps}
      width={DEMO_DOCUMENT.meta.width}
      height={DEMO_DOCUMENT.meta.height}
      defaultProps={{ document: DEMO_DOCUMENT }}
      calculateMetadata={({ props }) => {
        const d = props.document
        return {
          durationInFrames: totalFrames(d),
          fps: d.meta.fps,
          width: d.meta.width,
          height: d.meta.height,
        }
      }}
    />
  )
}

registerRoot(RemotionRoot)
