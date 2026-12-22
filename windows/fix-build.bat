@echo off
rem Unpacks the installer tools straight into electron-builder's cache, so no folder rename is needed.
setlocal
cd /d "%~dp0"
set "CACHE=%LOCALAPPDATA%\electron-builder\Cache\nsis"
set "ZIP7=%~dp0node_modules\7zip-bin\win\x64\7za.exe"
set "BASE=https://github.com/electron-userland/electron-builder-binaries/releases/download"
if not exist "%ZIP7%" (echo Run npm install first. & exit /b 1)
if exist "%CACHE%" rmdir /s /q "%CACHE%"
mkdir "%CACHE%"
for %%N in (nsis-3.0.4.1 nsis-resources-3.4.1) do (
  curl.exe -L --fail -o "%CACHE%\%%N.7z" "%BASE%/%%N/%%N.7z" || goto :fail
  "%ZIP7%" x -y -o"%CACHE%\%%N" "%CACHE%\%%N.7z" >nul || goto :fail
)
if not exist "%CACHE%\nsis-3.0.4.1\elevate.exe" goto :fail
echo Tools ready. Building...
call npm run build
exit /b
:fail
echo Could not prepare the tools. Your antivirus may be removing files: check its protection history.
exit /b 1
