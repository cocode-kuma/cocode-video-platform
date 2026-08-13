# 酷码 V2.0 导演编辑器

React 前端围绕故事、连续场景与镜头工作。中间画布直接加载后端编译的 HyperFrames composition，底部显示镜头时间线；用户修改场景、唯一焦点、景别、速度、停留、转场、字幕、配音或配乐后，通过服务端 API 局部或完整编译。

```powershell
npm install
npm run dev
npm test
npm run build
```

旧 `src/remotion` 目录只提供 ProjectDocument V1 类型和历史项目迁移读取，不用于新项目预览或导出。
