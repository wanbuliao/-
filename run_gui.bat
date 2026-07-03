@echo off
chcp 65001 >nul

echo ==========================
echo DataPackager Config Editor
echo ==========================
echo.
echo 正在启动可视化配置编辑器...
echo.

start "" "%~dp0index.html"

echo 配置编辑器已启动。
echo 如果浏览器未自动打开，请手动打开：
echo %~dp0index.html
echo.
pause