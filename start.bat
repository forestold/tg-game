@echo off
chcp 65001 >nul
cd /d "D:\hermes\projects\tg-game"

echo [1/3] Проверяю игровой сервер (порт 8080)...
netstat -ano | findstr ":8080" | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo     Сервер уже запущен - пропускаю.
) else (
    echo     Запускаю сервер...
    start "Game Server 8080" /min cmd /c ""D:\hermes\projects\tg-game\.venv\Scripts\python.exe" server.py 8080"
    timeout /t 3 /nobreak >nul
)

echo [2/3] Запускаю туннель localhost.run...
if exist lhr.log del lhr.log
start "Tunnel localhost.run" /min cmd /c "ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ServerAliveInterval=30 -R 80:127.0.0.1:8080 nokey@localhost.run > lhr.log 2>&1"
timeout /t 15 /nobreak >nul

echo [3/3] Твой HTTPS-ссылка:
findstr /C:"lhr.life" lhr.log
echo.
echo ============================================================
echo 1. Вставь ссылку выше в .env:  MINI_APP_URL=<ссылка>
echo 2. Перезапусти бота:           .venv\Scripts\python.exe bot.py
echo 3. НЕ закрывай оба минимальных окна - они и есть сервер и туннель.
echo ============================================================
pause