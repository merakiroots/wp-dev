# Meraki Roots WordPress Dev Workspace

Local Docker-based WordPress/WooCommerce development workspace for `merakiroots/merakirootscbd-wp`.

## Quick Start

```powershell
npm install
npm test
npm run mcp:http
```

The local MCP endpoint is:

```text
http://127.0.0.1:8787/mcp
```

The HTTP server binds to `0.0.0.0` by default so a tunnel, browser-hosted ChatGPT app, or container ingress can reach it. Local clients can still use `127.0.0.1`.

For stdio-capable local agents:

```powershell
npm run mcp:stdio
```

## MCP Bridge

This repo includes a custom MCP server that exposes the current workspace to agents without handing them the whole machine.

| Tool | Purpose |
| --- | --- |
| `workspace_status` | Git status, Docker Compose state, Node/npm versions, and MCP security mode |
| `list_workspace_files` | Safe source file listing with dependency/upload/secret exclusions |
| `read_workspace_file` | Safe text file read with secret path blocking and output redaction |
| `search_workspace` | Ripgrep search over source paths |
| `get_wp_debug_log` | Tail local WordPress debug logs with redaction |
| `lint_php_file` | PHP syntax linting for a workspace `.php` file |
| `docker_compose` | Guarded Docker Compose diagnostics and optional mutations |
| `wp_cli` | WP-CLI through the `wpcli` Compose service |
| `composer_command` | Read-only Composer inspection through the Compose `composer` service |
| `run_quality_check` | Predefined PHP/Node quality commands for the plugin/workspace |

Default mode is read-and-diagnose. Write-capable actions are blocked unless explicitly enabled:

```powershell
$env:MCP_ALLOW_MUTATIONS = "true"
npm run mcp:http
```

File writes are intentionally not exposed by default. Keep `.env`, keys, uploads, dependency directories, and editor config out of the MCP surface.

The server auto-detects this repo's nested WordPress layout under `wp-docker-template` and runs Docker Compose from that directory. Override this only when needed:

```powershell
$env:WP_DEV_COMPOSE_ROOT = "wp-docker-template"
$env:WP_DEV_COMPOSE_ENV_FILE = ".env"
$env:WP_DEV_PLUGIN_PATH = "wp-docker-template/wp-content/plugins/my-plugin"
```

When the Compose root is nested, the MCP server uses the repo-root `.env` as `--env-file ../.env` unless a Compose-local `.env` exists.

## ChatGPT / Project Workspace Path

1. Start the local HTTP server:

   ```powershell
   npm run mcp:http
   ```

2. Verify the health endpoint:

   ```powershell
   Invoke-RestMethod http://127.0.0.1:8787/
   ```

3. Expose it with a trusted HTTPS tunnel when a browser-hosted ChatGPT workspace needs to reach this machine. The public MCP URL should end in `/mcp`, for example:

   ```text
   https://your-trusted-tunnel.example/mcp
   ```

4. In ChatGPT Apps / custom MCP setup, add that HTTPS endpoint as the MCP server URL. The tools advertise `noauth` metadata for Developer mode / no-auth testing.

For anything beyond a private dev tunnel, add OAuth before sharing the URL outside trusted editors. OpenAI's MCP guidance recommends OAuth and dynamic client registration for custom remote MCP servers, and ChatGPT Apps use OAuth when linking authenticated remote servers:

- https://developers.openai.com/api/docs/mcp
- https://developers.openai.com/apps-sdk/deploy/connect-chatgpt
- https://developers.openai.com/apps-sdk/build/auth

## Local Agent Config

Example snippets live in `mcp/clients/`:

- `codex.config.toml.example`
- `vscode-mcp.json`

The local VS Code-style `.vscode/mcp.json` in this workspace points at `npm run mcp:stdio`.

## Commands

| Command | Description |
| --- | --- |
| `npm test` | Run MCP safety and transport tests |
| `npm run test:mcp` | Run MCP-specific tests |
| `npm run mcp:stdio` | Start the MCP server over stdio |
| `npm run mcp:http` | Start the MCP server over Streamable HTTP at `/mcp` |
| `docker compose up -d --build` | Start the WordPress stack from `wp-docker-template` |
| `docker compose ps` | Show local container state from `wp-docker-template` |

## Notes

Docker Desktop must be running for `wp_cli`, Docker Compose, PHP lint/static analysis, and PHPUnit tools. When Docker is unavailable, the MCP server returns the real container error while still allowing source inspection and log reads.

Read-only WP-CLI commands add `--skip-plugins --skip-themes` by default so routine diagnostics finish quickly. Set `MCP_WPCLI_LOAD_PLUGINS=true` when a read-only command really needs the full WordPress plugin/theme bootstrap.
