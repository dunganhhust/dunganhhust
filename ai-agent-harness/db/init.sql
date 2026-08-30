-- Core schema for the AI agent harness.
-- Runs once via the postgres container's /docker-entrypoint-initdb.d mount.

CREATE EXTENSION IF NOT EXISTS vector;

-- Company tasks, the simplest "manage the company" primitive: something an
-- agent, a human via Telegram, or an n8n workflow can create/read/update.
CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done', 'cancelled')),
    assignee TEXT,
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per orchestrator invocation, for debugging and future evaluation.
CREATE TABLE IF NOT EXISTS agent_runs (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    input TEXT NOT NULL,
    output TEXT,
    tool_calls JSONB,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

-- Long-term agent memory. Embedding dimension (1536) matches common
-- OpenAI-compatible embedding models; change it (and the index) to match
-- whatever embedding model EMBEDDINGS_MODEL is set to.
CREATE TABLE IF NOT EXISTS long_term_memory (
    id SERIAL PRIMARY KEY,
    user_id TEXT,
    content TEXT NOT NULL,
    embedding VECTOR(1536),
    source TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_long_term_memory_embedding
    ON long_term_memory USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Every write an agent makes through the MCP gateway should also land here,
-- so "which agent changed what, and when" is always answerable.
CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    detail JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
