from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import httpx
import os

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
app = FastAPI(title="RKbot Local API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:1420",
        "http://localhost:1420",
        "http://tauri.localhost",
        "https://tauri.localhost",
        "tauri://localhost",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "rkbot-backend"}

@app.get("/api/models")
async def models():
    try:
        async with httpx.AsyncClient(timeout=4) as client:
            response = await client.get(f"{OLLAMA_URL}/api/tags")
            response.raise_for_status()
            return {"connected": True, "models": response.json().get("models", [])}
    except httpx.HTTPError:
        return {"connected": False, "models": [], "message": "Ollama is not reachable"}
