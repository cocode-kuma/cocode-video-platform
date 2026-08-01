#!/usr/bin/env bash
# 酷码视频工作室 —— 一键冒烟测试（非浏览器 E2E）
# 流程：装依赖 -> 后端导入/配置 -> 起服务 -> API 探活 -> LLM 流式集成 -> 前端类型检查
# 用法：bash smoke.sh

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

PASS=0; FAIL=0
ok()  { echo "  [PASS] $1"; PASS=$((PASS+1)); }
bad() { echo "  [FAIL] $1"; FAIL=$((FAIL+1)); }
step(){ echo; echo "======== $1 ========"; }

step "[1/7] 安装后端依赖 (pip)"
if pip install -q -r backend/requirements.txt; then ok "后端依赖安装完成"; else bad "后端依赖安装失败"; fi

step "[2/7] 安装前端依赖 (npm)"
if [ ! -d frontend/node_modules ]; then
  if (cd frontend && npm install --silent); then ok "前端依赖安装完成"; else bad "前端依赖安装失败"; fi
else
  ok "frontend/node_modules 已存在，跳过"
fi

step "[3/7] 后端配置检查 + 旧 schema 修复"
cd backend
python -c "
import sqlite3, sys
from app.main import app
from app.core.config import DATA_DIR, LLM_API_KEY, TTS_API_KEY, LLM_BASE_URL, TTS_BASE_URL, TTS_VOICES, MEDIA_DIR
# 旧骨架的 projects 表缺列时自动重建（create_all 不会改表结构）
db = DATA_DIR / 'cocode.db'
if db.exists():
    con = sqlite3.connect(str(db))
    cols = [r[1] for r in con.execute('PRAGMA table_info(projects)').fetchall()]
    if cols and 'title' not in cols:
        con.execute('DROP TABLE projects'); con.commit(); print('  已清除旧 schema 的 projects 表')
    con.close()
errs = [k for k, v in [('LLM_API_KEY', LLM_API_KEY), ('TTS_API_KEY', TTS_API_KEY)] if not v]
if errs:
    print('  配置错误:', ', '.join(errs), '为空'); sys.exit(1)
print(f'  路由数={len(app.routes)}  声音数={len(TTS_VOICES)}')
print(f'  LLM={LLM_BASE_URL}  TTS={TTS_BASE_URL}')
print(f'  MEDIA_DIR={MEDIA_DIR}')
" && ok "后端导入与配置正常" || bad "后端导入/配置失败（见上）"
cd ..

step "[4/7] 启动后端 (uvicorn :8000)"
cd backend
python -m uvicorn app.main:app --port 8000 --log-level warning > /tmp/km_uvicorn.log 2>&1 &
BACK_PID=$!
cd ..
UP=""
for i in $(seq 1 30); do
  if curl -s http://localhost:8000/api/health > /dev/null 2>&1; then UP=1; break; fi
  sleep 0.5
done
if [ -n "$UP" ]; then ok "后端已启动 (pid=$BACK_PID)"; else bad "后端启动失败，日志："; sed 's/^/    /' /tmp/km_uvicorn.log; fi

step "[5/7] API 探活"
if [ -n "$UP" ]; then
  H=$(curl -s http://localhost:8000/api/health)
  [ -n "$H" ] && ok "GET /api/health -> $H" || bad "health 无响应"

  V=$(curl -s http://localhost:8000/api/tts/voices)
  VC=$(echo "$V" | python -c "import sys,json;print(len(json.load(sys.stdin)))" 2>/dev/null)
  [ -n "$VC" ] && ok "GET /api/tts/voices -> $VC 个声音" || bad "tts/voices 异常: $V"

  P=$(curl -s http://localhost:8000/api/projects)
  echo "$P" | grep -q '^\[' && ok "GET /api/projects -> 列表正常" || bad "projects 异常: $P"
fi

step "[6/7] LLM 流式集成冒烟 (脚本生成，非浏览器)"
if [ -n "$UP" ]; then
  # 纯 ASCII payload，规避 Windows 终端 GBK 编码问题（theme 走后端默认值）
  printf '{"topic":"introduce AI in one sentence"}' > /tmp/km_payload.json
  SSE=$(curl -sN --max-time 80 -X POST http://localhost:8000/api/generate/script \
    -H "Content-Type: application/json" -d @/tmp/km_payload.json 2>/dev/null | head -16)
  if echo "$SSE" | grep -Eq '"type":[[:space:]]*"delta"'; then
    ok "LLM 流式 delta 已收到"
    echo "$SSE" | grep -E '"type":[[:space:]]*"delta"' | head -2 | sed 's/^/    /'
  else
    bad "LLM 流式未收到 delta（可能超时/鉴权/格式问题）"
    echo "$SSE" | head -4 | sed 's/^/    /'
  fi
fi

# 关停后端
if [ -n "$BACK_PID" ]; then
  kill $BACK_PID 2>/dev/null
  wait $BACK_PID 2>/dev/null
fi

step "[7/7] 前端类型检查 (tsc -b)"
if (cd frontend && npx tsc -b); then ok "前端类型检查通过"; else bad "前端类型检查有错误（见上）"; fi

echo
echo "================================"
echo "  通过 $PASS / 失败 $FAIL"
echo "================================"
[ $FAIL -eq 0 ] && exit 0 || exit 1
