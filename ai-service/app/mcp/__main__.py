"""Module entrypoint for `python -m app.mcp` over STDIO."""

from app.mcp.server import configure_stdio_logging, create_mcp_server

if __name__ == "__main__":
    configure_stdio_logging()
    create_mcp_server().run()
