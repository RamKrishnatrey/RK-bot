from typing import Literal
import os

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
app = FastAPI(title="RKbot Local API", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:1420", "http://localhost:1420", "http://tauri.localhost", "https://tauri.localhost", "tauri://localhost"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1)

class ChatRequest(BaseModel):
    model: str = Field(min_length=1)
    messages: list[ChatMessage] = Field(min_length=1)

@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "rkbot-backend"}

@app.get("/api/models")
async def models():
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.get(f"{OLLAMA_URL}/api/tags")
            response.raise_for_status()
            return {"connected": True, "models": response.json().get("models", [])}
    except httpx.HTTPError as exc:
        return {"connected": False, "models": [], "message": str(exc)}

@app.post("/api/chat")
async def chat(payload: ChatRequest):
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180.0, connect=8.0)) as client:
            response = await client.post(
                f"{OLLAMA_URL}/api/chat",
                json={"model": payload.model, "messages": [message.model_dump() for message in payload.messages], "stream": False},
            )
            response.raise_for_status()
            data = response.json()
            return {
                "model": data.get("model", payload.model),
                "message": data.get("message", {"role": "assistant", "content": ""}),
                "done": data.get("done", True),
                "total_duration": data.get("total_duration"),
                "eval_count": data.get("eval_count"),
            }
    except httpx.HTTPStatusError as exc:
        detail = exc.response.text[:1000] or f"Ollama returned HTTP {exc.response.status_code}"
        raise HTTPException(status_code=exc.response.status_code, detail=detail) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=503, detail=f"Could not reach Ollama: {exc}") from exc
