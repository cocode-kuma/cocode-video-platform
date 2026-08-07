import { Config } from '@remotion/cli/config'

// Remotion CLI / bundle 全局配置。
// 实际 composition（尺寸/帧率/时长）在 frontend/src/remotion/index.ts 里
// 通过 calculateMetadata 按 ProjectDocument 动态计算，支持 16:9 / 9:16 / 1:1。

Config.setVideoImageFormat('jpeg')
Config.setOverwriteOutput(true)
Config.setConcurrency(2)
Config.setEntryPoint('frontend/src/remotion/index.tsx')
