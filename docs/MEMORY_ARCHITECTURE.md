# RKbot memory architecture

## Product decision

All models share one RKbot-owned memory system. A model is an inference engine, not the owner of a user's identity or history.

The memory store has four connected scopes:

1. **Global memory** — user preferences, stable facts, writing preferences and durable instructions. Available to every model.
2. **Conversation memory** — the transcript and facts attached to one conversation. Loaded only when that conversation is opened.
3. **Project memory** — project-specific decisions, files, architecture and task context. Available to conversations linked to that project.
4. **Model memory overlay** — model-specific operational notes (for example, a model's strengths, preferred context settings or evaluation results). This supplements global memory; it never replaces it.

Every assistant message stores the exact model ID that generated it. Switching the selected model affects only future generations. It must never relabel or rewrite past messages.

## Current implementation

- SQLite lives under the user's local application data directory: `%LOCALAPPDATA%/RKbot/data/rkbot.sqlite3`.
- `conversations` stores independent Chat and Developer conversations.
- `messages` stores immutable role, content, timestamp and optional model attribution.
- `memory_nodes` and `memory_edges` provide the first graph-shaped memory schema.
- `GET/POST/DELETE /api/memory` expose basic memory-node operations.
- Chat requests load the shared global memory plus the selected model's overlay before calling Ollama.
- Conversation history is stored by the backend, not only in React state.

The current build has the storage/API foundation. It does not yet have automatic memory extraction, graph editing UI, 3D visualization, project-scope retrieval or full conversation-management polish.

## Graphify integration boundary

Graphify-Labs/graphify is a codebase and document knowledge-graph tool. It parses source code locally with tree-sitter and writes a queryable graph (including `graph.json`, `GRAPH_REPORT.md` and `graph.html`). It also offers an optional local MCP server for graph queries. It is a good fit for **project/code knowledge**, not a complete drop-in replacement for personal chat memory.

Planned integration:

- Use Graphify for project graph extraction and cross-file code relationships.
- Keep RKbot's global and conversation memory in its own SQLite graph store.
- Import selected Graphify nodes/edges into a project namespace, preserving source path, line references and whether an edge was extracted or inferred.
- Expose a single RKbot memory service that can query global, conversation, project and model-overlay scopes.
- Render the combined graph in RKbot's Memory workspace, with filters and a 3D graph view. The 3D view is a visualization of the same stored graph, not a separate memory database.

For privacy, keep Graphify code-only extraction local. If semantic extraction is enabled for documents, configure its Ollama backend explicitly rather than allowing a hosted provider to be auto-selected. Review upstream install and licensing details before bundling Graphify into RKbot.

Upstream: https://github.com/Graphify-Labs/graphify

## Default chat model

The default chat model is `gpt-oss:20b` when it is installed. This is OpenAI's open-weight model served locally by Ollama; it is **not the hosted ChatGPT GPT-6 model**. The user can change the model per message/conversation. The selected model is recorded on every assistant message.

If `gpt-oss:20b` is not installed, RKbot falls back to the first available Ollama model.
