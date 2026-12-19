@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 墨迹 (ItisMe) 本地服务...

where node >nul 2>nul
if errorlevel 1 (
  echo [提示] 未检测到 Node.js，请先前往 https://nodejs.org/ 安装 Node.js 18+ 后再运行本脚本。
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo 首次运行，正在自动安装依赖 (npm install)...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络连接或手动执行 npm install。
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo 未检测到构建产物，正在执行 npm run build...
  call npm run build
  if errorlevel 1 (
    echo [错误] 构建失败，请查看上方报错信息。
    pause
    exit /b 1
  )
)

start "" "http://localhost:3001"
node server/index.js
pause
