from __future__ import annotations

import os
import sqlite3
from pathlib import Path
from contextlib import contextmanager

def database_path() -> Path:
    root = Path(os.getenv("LOCALAPPDATA", str(Path.home()))) / "RKbot" / "data"
    root.mkdir(parents=True, exist_ok=True)
    return root / "rkbot.sqlite3"

@contextmanager
def connection():
    db = sqlite3.connect(database_path(), timeout=15)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("PRAGMA foreign_keys=ON")
        yield db
        db.commit()
    finally:
        db.close()

def init_db() -> None:
    with connection() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL DEFAULT 'New conversation',
            mode TEXT NOT NULL DEFAULT 'chat',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
            role TEXT NOT NULL CHECK(role IN ('system','user','assistant')),
            content TEXT NOT NULL,
            model TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_messages_conversation
            ON messages(conversation_id, created_at);
        CREATE TABLE IF NOT EXISTS memory_nodes (
            id TEXT PRIMARY KEY,
            scope TEXT NOT NULL CHECK(scope IN ('global','model','project')),
            scope_key TEXT NOT NULL DEFAULT '',
            kind TEXT NOT NULL DEFAULT 'fact',
            content TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'user',
            confidence REAL NOT NULL DEFAULT 1.0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_memory_scope
            ON memory_nodes(scope, scope_key, updated_at);
        CREATE TABLE IF NOT EXISTS memory_edges (
            id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL REFERENCES memory_nodes(id) ON DELETE CASCADE,
            target_id TEXT NOT NULL REFERENCES memory_nodes(id) ON DELETE CASCADE,
            relation TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(source_id, target_id, relation)
        );
        """)

def list_conversations():
    with connection() as db:
        rows = db.execute("""
            SELECT c.id, c.title, c.mode, c.created_at, c.updated_at,
                   (SELECT content FROM messages m WHERE m.conversation_id=c.id
                    ORDER BY m.created_at DESC LIMIT 1) AS last_message
            FROM conversations c ORDER BY c.updated_at DESC
        """).fetchall()
        return [dict(row) for row in rows]

def get_messages(conversation_id: str):
    with connection() as db:
        rows = db.execute(
            "SELECT id, role, content, model, created_at FROM messages WHERE conversation_id=? ORDER BY rowid",
            (conversation_id,)
        ).fetchall()
        return [dict(row) for row in rows]

def save_message(message_id: str, conversation_id: str, role: str, content: str, model: str | None = None):
    with connection() as db:
        db.execute(
            "INSERT INTO messages(id,conversation_id,role,content,model) VALUES(?,?,?,?,?)",
            (message_id, conversation_id, role, content, model)
        )
        db.execute("UPDATE conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=?", (conversation_id,))

def get_memory_context(model: str, limit: int = 30) -> list[str]:
    with connection() as db:
        rows = db.execute("""
            SELECT content FROM memory_nodes
            WHERE (scope='global' AND scope_key='')
               OR (scope='model' AND scope_key=?)
            ORDER BY CASE scope WHEN 'global' THEN 0 ELSE 1 END, updated_at DESC
            LIMIT ?
        """, (model, limit)).fetchall()
        return [row["content"] for row in rows]
