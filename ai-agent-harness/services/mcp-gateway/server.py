"""MCP gateway: the only door between LLM agents and internal company data.

Exposes a small set of business tools over MCP (task CRUD, semantic memory
search). Add new integrations (web search, browser automation, document
parsing) here as additional @mcp.tool() functions rather than letting an
agent call external services directly — this keeps every tool call
auditable and permission-scoped in one place.
"""

import os

import asyncpg
from mcp.server.fastmcp import FastMCP

DATABASE_URL = os.environ["DATABASE_URL"]

mcp = FastMCP("company-tools", host="0.0.0.0", port=8100)

_pool: asyncpg.Pool | None = None


async def get_pool() -> asyncpg.Pool:
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=5)
    return _pool


async def _audit(actor: str, action: str, detail: dict) -> None:
    pool = await get_pool()
    await pool.execute(
        "INSERT INTO audit_log (actor, action, detail) VALUES ($1, $2, $3)",
        actor, action, detail,
    )


@mcp.tool()
async def list_tasks(status: str = "open", limit: int = 20) -> list[dict]:
    """List company tasks, optionally filtered by status (open/in_progress/done/cancelled)."""
    pool = await get_pool()
    rows = await pool.fetch(
        """
        SELECT id, title, status, assignee, due_date
        FROM tasks
        WHERE status = $1
        ORDER BY due_date NULLS LAST, id DESC
        LIMIT $2
        """,
        status, limit,
    )
    return [dict(r) for r in rows]


@mcp.tool()
async def create_task(title: str, assignee: str | None = None, due_date: str | None = None) -> dict:
    """Create a new company task. due_date must be an ISO date string (YYYY-MM-DD) or omitted."""
    pool = await get_pool()
    row = await pool.fetchrow(
        """
        INSERT INTO tasks (title, assignee, due_date)
        VALUES ($1, $2, $3)
        RETURNING id, title, status, assignee, due_date
        """,
        title, assignee, due_date,
    )
    result = dict(row)
    await _audit("agent", "create_task", result)
    return result


@mcp.tool()
async def update_task_status(task_id: int, status: str) -> dict:
    """Update a task's status. status must be one of: open, in_progress, done, cancelled."""
    if status not in {"open", "in_progress", "done", "cancelled"}:
        raise ValueError(f"invalid status: {status}")
    pool = await get_pool()
    row = await pool.fetchrow(
        """
        UPDATE tasks SET status = $2, updated_at = now()
        WHERE id = $1
        RETURNING id, title, status, assignee, due_date
        """,
        task_id, status,
    )
    if row is None:
        raise ValueError(f"no task with id {task_id}")
    result = dict(row)
    await _audit("agent", "update_task_status", result)
    return result


@mcp.tool()
async def search_memory(embedding: list[float], limit: int = 5) -> list[dict]:
    """Semantic search over long-term company memory. Caller must supply the
    query embedding (the orchestrator embeds the query text before calling
    this tool, since the gateway has no LLM/embedding model of its own)."""
    pool = await get_pool()
    rows = await pool.fetch(
        """
        SELECT id, content, source, created_at
        FROM long_term_memory
        ORDER BY embedding <=> $1
        LIMIT $2
        """,
        str(embedding), limit,
    )
    return [dict(r) for r in rows]


if __name__ == "__main__":
    mcp.run(transport="sse")
