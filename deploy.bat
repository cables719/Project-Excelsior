@echo off
setlocal
REM Use an explicitly reviewed current source tree or immutable image.
python "%~dp0scripts\deploy-candidate.py" %*
exit /b %ERRORLEVEL%
