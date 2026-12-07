@echo off
cd /d "%~dp0"
python -X utf8 serve.py 8155 --open
if errorlevel 1 pause
