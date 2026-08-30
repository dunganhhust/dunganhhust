import os


def _require(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"missing required env var: {name}")
    return value


class Settings:
    anthropic_api_key: str = _require("ANTHROPIC_API_KEY")
    anthropic_model: str = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-5")

    database_url: str = _require("DATABASE_URL")

    mcp_gateway_url: str = os.environ.get("MCP_GATEWAY_URL", "http://mcp-gateway:8100/sse")

    embeddings_api_base: str = os.environ.get("EMBEDDINGS_API_BASE", "https://api.openai.com/v1")
    embeddings_api_key: str = os.environ.get("EMBEDDINGS_API_KEY", "")
    embeddings_model: str = os.environ.get("EMBEDDINGS_MODEL", "text-embedding-3-small")


settings = Settings()
