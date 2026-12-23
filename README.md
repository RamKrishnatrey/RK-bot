# RKbot

**Your personal local-first AI workstation.**

RKbot combines ChatGPT-style conversations and a developer workspace with local model management, shared memory, project knowledge and automation.

## Product principles

- Chat and coding are the primary experiences.
- All models use one RKbot-owned global memory, with conversation, project and optional model-specific layers.
- Every assistant message permanently records the model that generated it.
- Discover and use models installed in Ollama.
- Keep model weights and user data on the user's device.
- Provide explicit permissions and visible execution status for tools and automations.

## Architecture

- Desktop shell: Tauri 2
- UI: React + TypeScript + Vite
- Backend: Python + FastAPI
- Local inference: Ollama
- Persistence: SQLite under `%LOCALAPPDATA%/RKbot/data`
- Project knowledge graph: planned Graphify integration
- Graph visualization: planned interactive 3D memory explorer

## Current capabilities

- Windows desktop installer build through GitHub Actions.
- Automatic packaged backend startup attempt and Ollama discovery.
- Local Ollama model listing.
- Chat API with model selection and local inference.
- Persistent conversations and per-message model attribution.
- Shared global memory plus model-specific memory overlays.
- Memory manager for saving and removing local memory nodes.
- Default chat model: `gpt-oss:20b` when installed.

## Important model note

`gpt-oss:20b` is an OpenAI open-weight model running locally through Ollama. It is not the hosted ChatGPT GPT-6 model. The user can change models whenever they want; the model used for each existing response remains recorded.

## Development status

RKbot is an early working foundation. Conversation persistence and shared-memory APIs are in place, while the richer ChatGPT-style history controls, Developer workspace, automatic memory extraction, Graphify project-graph import and 3D graph visualization are under active development.

## Local prerequisites

- Windows 10/11
- Ollama installed and running
- Internet is required for downloads and optional online integrations; local inference works offline after model downloads.

Never commit model files, API keys, local databases, or personal project data.
