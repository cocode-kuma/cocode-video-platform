/**
 * Remotion 服务端渲染脚本（被 backend export_service.py 以子进程调用）。
 *
 * 用法：
 *   node render.mjs --input=<inputprops.json> --out=<video.mp4> \
 *                   --entry=<abs path to remotion/index.tsx>
 *
 * inputProps 形如 { document, subtitleStyle?, watermark? }（不含 audioUrls，音频由 ffmpeg 后期合成）。
 * 进度以每行一个 JSON 写到 stdout：{stage,message,progress} 或 {stage:'error',message}。
 */
import fs from 'node:fs'
import { bundle } from '@remotion/bundler'
import { renderMedia, selectComposition } from '@remotion/renderer'

function log(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n')
}

function parseArgs(argv) {
  const args = {}
  for (const a of argv) {
    const i = a.indexOf('=')
    const k = a.startsWith('--') ? a.slice(2, i < 0 ? undefined : i) : a
    args[k] = i >= 0 ? a.slice(i + 1) : true
  }
  return args
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const { input, out, entry } = args
  if (!input || !out || !entry) {
    log({ stage: 'error', message: '缺少参数 --input/--out/--entry' })
    process.exit(2)
  }

  const inputProps = JSON.parse(fs.readFileSync(input, 'utf8'))

  log({ stage: 'bundle', message: '打包 Remotion 工程…', progress: 0.05 })
  const serveUrl = await bundle({
    entryPoint: entry,
    // Remotion 4 的 bundle 默认用内置 webpack，能处理 tsx/ts。
    onProgress: (p) => {
      const percent = Math.max(0, Math.min(100, p))
      if (percent > 0) log({ stage: 'bundle', message: `打包中 ${Math.round(percent)}%`, progress: 0.05 + (percent / 100) * 0.1 })
    },
  })

  log({ stage: 'select', message: '解析合成…', progress: 0.16 })
  const composition = await selectComposition({ serveUrl, id: 'video', inputProps })

  log({ stage: 'render', message: '渲染帧…', progress: 0.2 })
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: out,
    inputProps,
    imageFormat: 'jpeg',
    jpegQuality: 90,
    crf: 18,
    pixelFormat: 'yuv420p',
    onProgress: ({ progress }) => {
      log({ stage: 'render', message: `渲染中 ${Math.round(progress * 100)}%`, progress: 0.2 + progress * 0.7 })
    },
  })

  log({ stage: 'rendered', message: '视频渲染完成', progress: 0.9, out })
}

main().catch((e) => {
  log({ stage: 'error', message: String((e && e.stack) || e) })
  process.exit(1)
})
