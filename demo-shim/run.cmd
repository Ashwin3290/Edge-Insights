@echo off
set BACKEND_URL=http://localhost:4097
set PUBLIC_URL=http://0.0.0.0:4000
uvicorn shim:app --host 0.0.0.0 --port 4000 --reload
