@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao foi encontrado.
  echo Instale o Node.js 22.19 ou superior e execute este arquivo novamente.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm nao foi encontrado. Reinstale o Node.js com o npm incluido.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Instalando dependencias do AxisDesign...
  call npm ci
  if errorlevel 1 (
    echo Falha ao instalar as dependencias.
    pause
    exit /b 1
  )
)

echo Iniciando AxisDesign em http://127.0.0.1:4332
echo Mantenha esta janela aberta enquanto usa o sistema.
call npm run dev -- --open

endlocal
