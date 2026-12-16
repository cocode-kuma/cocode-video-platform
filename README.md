# 酷码视频工作室 V2.0

## VideoForge 2.0.0 Beta

新版入口：[VideoForge-1128](VideoForge-1128/README.md) · [部署说明](VideoForge-1128/DEPLOYMENT.md)

在 `VideoForge-1128/` 内运行 `npm ci`，按说明配置本地 `.env` 后执行 `npm start`。字幕合成需要 FFmpeg 支持 libass（`ass` 滤镜），可用 `FFMPEG_PATH` 指定。不要提交密钥或用户工程。

本版增加浅色开屏、双栏创作、时间点改稿、任务恢复和技能历史压缩。原始分支的前后端保留在根目录，以下说明适用于原工程。

AI 镜头叙事平台：主题 → AI 编剧 → DirectorDocument V2 → AI 导演 → HyperFrames HTML/CSS/GSAP → 自动质量门禁 → 预览与 MP4。

V2 不让 AI 排页面或猜坐标。AI 决定叙事节拍、连续场景、每镜唯一主焦点、景别、摄像机运动、停留和转场；确定性编译器负责画面布局、镜头目标计算与 HyperFrames 工程生成。旧 Remotion 代码只保留为 V1 数据参考，不参与新项目生成、预览或导出。

## 运行环境

- Node.js 22+
- Python 3.12+
- FFmpeg
- Chrome、Edge 或 `npx hyperframes browser ensure` 安装的浏览器

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

cd ..\frontend
npm install
npm run dev
```

## V2 工程结构

每个项目在 `backend/media/<project-id>/hyperframes/` 下拥有独立工程：

- `index.html`：根 composition，也是预览和导出的最终真相
- `compositions/*.html`：连续场景 sub-compositions
- `director.json`：DirectorDocument Schema V2
- `DESIGN.md`：颜色、字体、构图、运动语言和禁用模式
- `assets/`：旁白、音乐、图片和本地 GSAP 运行时
- `logs/`、`tasks/`、`renders/`：质量记录、持久化任务和 MP4

## 验证

```powershell
cd backend
$env:PYTHONPATH='.'
python -m unittest discover -s tests -v

cd ..\frontend
npm test
npm run build

cd ..\backend\media\v2-sample\hyperframes
npx hyperframes check --json --samples 13 --at-transitions
npx hyperframes render --quality draft --workers 1 --strict --output renders/sample.mp4
```

API 文档：`http://localhost:8000/docs`。

编辑器采用故事结构、HyperFrames 预览和镜头时间线三层工作区；字幕样式、配音、配乐、水印、画幅和编码均写入 DirectorDocument 或编译清单。媒体上传只接受固定扩展名、大小受限的项目内文件。
