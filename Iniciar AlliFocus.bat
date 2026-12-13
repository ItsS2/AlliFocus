@echo off
rem Abre AlliFocus como aplicacion con la musica de la pantalla de carga sonando sola.
set "RUTA=%~dp0index.html"
set "RUTA=%RUTA:\=/%"
set "OPC=--autoplay-policy=no-user-gesture-required --user-data-dir=%LOCALAPPDATA%\AlliFocusPerfil --app=file:///%RUTA%"
start "" chrome %OPC% 2>nul || start "" msedge %OPC%
