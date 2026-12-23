# RKbot

**Your personal local-first AI workstation.**

RKbot combines a conversational assistant and autonomous coding workspace with local model management, automation controls, memory, and system monitoring.

## Product principles
- Chat and coding are the primary experiences.
- Discover and use models installed in Ollama.
- Route tasks to specialist models through a backend orchestrator.
- Keep model weights and user data on the user's device.
- Provide explicit permissions and visible execution status for tools and automations.

## Architecture
- Desktop shell: Tauri 2 (planned)
- UI: React + TypeScript + Vite
- Backend: Python + FastAPI
- Local inference: Ollama
- Local persistence: SQLite (planned)

## Development status
Early foundation: graphite overview UI and initial local API endpoints. Desktop packaging and one-click startup are not yet implemented.

## Local prerequisites
- Windows 10/11
- Node.js LTS
- Python 3.11+
- Ollama

Never commit model files, API keys, local databases, or personal project data.
