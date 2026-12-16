# VideoForge 11 月 28 日源码优化记录

## 分镜流式编码与背压

分镜默认通过管道将 PNG 送至 FFmpeg，不创建逐帧 PNG 临时目录。每页最多保留一个待写帧，按帧号写入，取消和写入异常时等待在途截图收尾。VIDEOFORGE_STREAM_PNG=0 可切回落盘，流式模式 RENDER_TIMEOUT_MS 从启动编码器时起算，包含截图时间。普通工程默认不变。

node scripts/run-typescript.mjs scripts/verify-stream.ts 双页 48 帧落盘 2310 ms、流式 2300 ms，逐帧相同。三镜头首次 6983 ms、改中段 2499 ms，解码摘要与上轮一致。未观察到稳定耗时收益，主要减少磁盘临时文件。check 103/103。

## 分镜冷启动与校验页并行加载

npm run test:shots，320×180、24 fps、三段共 72 帧。首次导出：基线 9223 ms → 仅时间线内复用 Chromium 8120 ms → 同时并行准备校验页 6560 ms；仅改中段：3005 → 2987 → 2582 ms。每种配置各一次，不代表其他工程。三次修改后成片逐帧 framemd5 行的 SHA-256 均为 211302dc069a0999fa6a51eb63ba95a49e398e0f3b973b50a93dd73ef4a6a6f7。每镜头创建独立上下文，时间线结束关闭浏览器。无跨项目复用。

## 同一输出路径重复合并优化

npm run test:shots 三镜头 72 帧，改动前全命中 63 ms，改动后两次 9、7 ms。首次导出 9604 → 8883、8901 ms；仅修改中段 2991 → 3036、2678 ms，样本少，不能据此推断首次导出或局部重绘稳定提速。依赖指纹按时间线共享，仅未命中时复制镜头素材。镜头全部命中且顺序签名与输出文件 SHA-256 均匹配时跳过重新合并。损坏成片重组 54 ms，调序 43 ms，逐帧解码摘要验证通过。完整 check 101/101。

## 局部预览与长稳判定

单镜头预览直接截取缓存片段，跳过合并和整段解码计帧。跨镜头只合并相关片段。12 fps、0.499 秒开始的两帧预览已解码验证红→黄。完整 check 101/101。

运行 node scripts/soak-local.mjs 后，使用 node scripts/soak-report.mjs .test-artifacts/soak-目录后缀 检查采样。默认 4321 个采样点覆盖 4320 个一分钟间隔。间隔大于 75 秒或序号不连续即判中断。只有 continuous72h 为 true 才满足连续时长；测试仅覆盖队列和缓存校验，不代表持续视频生产。旧任务 MPM9ge 存在 5 次采样中断。

## 工作室分镜增量导出

设置 PRODUCER_HEADLESS_SHELL_PATH 指向 Chrome。运行 npm run test:shots 复测。运行 npm run render:shots -- "/工程目录" 生成 exports/shots.mp4（覆盖同名文件）。目录下 shots.json 示例：

    {"width":320,"height":180,"fps":24,"shots":[{"id":"a","frames":24},{"id":"b","frames":24}]}

每段在 shots/a/index.html 等独立入口提供 window.render(t)，时间从零开始。素材放在各自目录，不使用外部依赖、隐藏文件或跨段转场。工作室中使用 browser 引擎和 shots.json 入口，规格和总帧数需与工程一致。镜头硬切后统一混音、烧字幕，命令行单独导出为静音。普通 HTML 不自动拆镜。更换浏览器或编码器版本后需使用新缓存目录。缓存位于 .cache/shots，合并成功后清理过期镜头，进程内串行写同一工程，勿跨进程同时写入。

本机 .runtime/bin/ffmpeg 链接到项目 Python 环境的 imageio-ffmpeg 0.8.2，解决系统版缺 ass 滤镜的问题。迁移请设置 FFMPEG_PATH 指向支持 ass 和 libx264 的版本，另需 ffprobe。设置 VF_MEDIA_TEST=1 VF_SHOTS_TEST=1 和上述 Chrome 路径执行 npm run check，101/101 通过，覆盖片尾截帧、素材指纹、配音、字幕和缩放预览。

三段合计 72 帧测试首次 10236 ms，仅修改中段 3170 ms，故意损坏缓存后重建 8833 ms，全部命中 75 ms。逐帧验证首尾不变，修改结果和重建一致。另修复预览缓存记录存在但文件缺失时无法重新生成的问题。

## 首次导出校准

同一 15 秒 640×360 样片，默认单页 CDP 改动前 15.498 秒，改动后 14.546 秒，单次观测减少 6.1%。指定 VIDEOFORGE_CAPTURE_WORKERS=4 时，Playwright 6.109 秒、CDP 9.179 秒，策略不同，不能用这两次测量判断代码提速。四次 360 帧解码摘要均为 7c91a072f34f89545a977079e4461ac5c4a9d245ffffdd40c95fc147579cc1fe。保留自动内存限制。校准时单页跳过并发比较，多页并行初始化，基准像素仅保留 SHA-256。完整测试 100 项通过。

## 重复导出验证

已复现并移除同一 Harness 实例在缓存失效时仅凭文件存在复用损坏成片的分支。成片和源文件指纹在一次遍历中计算。双损坏回归先失败后通过，完整 check 通过。

设置 PRODUCER_HEADLESS_SHELL_PATH 为 Chrome 可执行文件，运行 `node scripts/run-typescript.mjs scripts/benchmark-repeat.ts`。15 秒、640×360、24 fps 的简单移动图形，首次导出 15500.64 ms，同工程连续复用 10 次，中位 18.25 ms，最大 20.41 ms。逐次 SHA-256 相同。约 849 倍为同版本冷、热路径之比，未测旧版本对照，不包含模型生成或下载。

## 第二轮验证

macOS 默认关闭 Hyperframes 实验性快速捕获后，test:creation 在本地模拟模型下成功，7 次请求、1 次修复，15 秒 450 帧。VF_MEDIA_TEST=1 npm run check 100/100 通过。test:creative 验证 Browser、Remotion、Blender 4.5.9、Python、Node、FFmpeg。Edge TTS 返回 2.136 秒语音与 SRT。Chrome 通过 PRODUCER_HEADLESS_SHELL_PATH 指定，Blender 与 Python 安装在本机项目 .runtime 下。

scripts/soak-local.mjs 每分钟测试 32 个排队任务（并发上限 4，取消 6 个）和固定视频摘要，计划 4320 轮。日志在 .test-artifacts/soak-MPM9ge/metrics.jsonl。仅覆盖组件稳定性，未覆盖持续实际渲染或真实模型。

## 2026-12-14 实测

网络和本地端口已恢复。npm ci 安装 804 个包。VF_MEDIA_TEST=1 npm run check 完整通过，99 项通过、零跳过，类型检查、构建与打包插件回归通过。Chrome 桌面和移动端 test:browser 通过。test:render 导出 15 秒 1280×720 H.264 共 450 帧。test:harness 使用模拟模型和实际媒体工具，通过音视频、播放器、时间点改稿和原版本保护检查。未验证真实付费模型。

设置 PRODUCER_HEADLESS_SHELL_PATH 指向 Chrome，运行 node_modules/.bin/tsx scripts/verify-stream.ts。双页面 320×180 24fps 48 帧解码摘要全部相等，单次写盘 2440 ms，流式 2260 ms。该样本不代表全平台提速。源码校验清单仍是原版。

运行 `node scripts/benchmark-knowledge.mjs`，在同一份教程上各预热一次并测量 30 次，扫描后读取与直接读取的中位数分别为 3.612 ms 和 0.093 ms，P95 为 5.998 ms 和 0.315 ms。对照组使用当前扫描器加直接读取，并非整套旧版本。此结果不代表 AI 请求或视频生成耗时。

传统 renderScene 路径复用同任务已校验的 HTML，完整请求内容与 HTML 摘要均需匹配。修复请求绕过缓存，命中仍重新校验。默认 Harness 及最终视频没有获得分镜级像素缓存。

## 变更和迁移

- 快照格式 2 使用 data 子目录及 SHA-256 清单。旧版只有长度校验，疑似截断时拒绝恢复。旧程序无法读取新版快照。升级前保留完整项目副本。
- 恢复需要暂存空间。未提交恢复的备份在工作区 .restore-* 下。重新进入 Harness 或恢复交付时尝试回滚。interrupted 文件保留供检查。未做断电、跨进程并发写入和磁盘耗尽验证。
- 指纹升级至 browser-png-v3，旧缓存会失效。升级前排空在途任务，旧交付证明可能需要重新核验。
- VIDEOFORGE_STREAM_PNG=1 可试用并行抓帧按序送入 FFmpeg。默认不启用。取消试用时移除此环境变量。
- 2100 个导出文件和一个源文本的临时工程，5 次指纹 126.29 ms 降至约 0.65–2.40 ms。旧版遗漏源文件，结果仅说明避免无效扫描的收益，不能推算实际视频速度。

## 发布前

重建发布物和校验清单。测试并发写入、重启后的外部配额结算、AI 重试、长会话、局部渲染、声音与字幕同步。固定硬件和输入，对 15/60/300/600 秒样片分冷启动、重复导出、单分镜修改统计 p50、p95、峰值内存、失败率、输出质量和成本。完成 72 小时持续负载测试前不作稳定性承诺。
