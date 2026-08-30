"""Long-term memory: embed text, store/retrieve it from Postgres + pgvector.

Kept in the orchestrator (not the MCP gateway) because embedding requires an
API key and a specific provider choice that belongs to the reasoning layer,
not the tool layer. The gateway's `search_memory` tool only does the vector
lookup once given an embedding.
"""

import asyncpg
import httpx

from app.config import settings

_pool: asyncpg.Pool | None = None


async def get_pool() -> asyncpg.Pool:
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(settings.database_url, min_size=1, max_size=5)
    return _pool


async def embed_text(text: str) -> list[float]:
    """Call an OpenAI-compatible embeddings endpoint. Swap EMBEDDINGS_API_BASE
    for any other compatible provider (local Ollama, Voyage's OpenAI-shim, etc)."""
    async with httpx.AsyncClient(base_url=settings.embeddings_api_base, timeout=30) as client:
        resp = await client.post(
            "/embeddings",
            headers={"Authorization": f"Bearer {settings.embeddings_api_key}"},
            json={"model": settings.embeddings_model, "input": text},
        )
        resp.raise_for_status()
        return resp.json()["data"][0]["embedding"]


async def retrieve(query: str, user_id: str, limit: int = 5) -> list[str]:
    embedding = await embed_text(query)
    pool = await get_pool()
    rows = await pool.fetch(
        """
        SELECT content
        FROM long_term_memory
        WHERE user_id = $1 OR user_id IS NULL
        ORDER BY embedding <=> $2
        LIMIT $3
        """,
        user_id, str(embedding), limit,
    )
    return [r["content"] for r in rows]


async def store(content: str, user_id: str, source: str = "conversation") -> None:
    embedding = await embed_text(content)
    pool = await get_pool()
    await pool.execute(
        """
        INSERT INTO long_term_memory (user_id, content, embedding, source)
        VALUES ($1, $2, $3, $4)
        """,
        user_id, content, str(embedding), source,
    )
