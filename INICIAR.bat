@echo off
echo ========================================
echo 🚀 SchoolHub - Iniciando Aplicação
echo ========================================
echo.

set NODE_PATH=E:\Program Files\nodejs\node.exe
set NPM_PATH=E:\Program Files\nodejs\npm.cmd

echo ✅ Iniciando Backend (porta 3001)...
cd backend
start "SchoolHub Backend" cmd /k "%NPM_PATH% run dev"

echo ⏳ Aguardando 3 segundos...
timeout /t 3 /nobreak

echo ✅ Iniciando Frontend (porta 5173)...
cd ..\frontend
start "SchoolHub Frontend" cmd /k "%NPM_PATH% run dev"

cd ..
echo.
echo ========================================
echo 🎉 Ambos os servidores estão iniciando!
echo ========================================
echo.
echo 🌐 Frontend: http://localhost:5173
echo 📡 Backend:  http://localhost:3001
echo.
echo 🔑 Login:
echo    Email: admin@schoolhub.com.br
echo    Senha: Admin@123456
echo.
echo ⚠️  Não feche este terminal!
echo.
pause
