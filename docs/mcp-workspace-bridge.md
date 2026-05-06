# MCP Workspace Bridge

## What This Gives Agents

The MCP server turns this repo into a bounded WordPress development environment for agents. It can inspect source, search code, read debug logs, report git/Docker status, lint PHP files, run read-only Composer and WP-CLI commands, and run predefined quality checks.

It does not expose `.env`, keys, uploads, `.git`, `.vscode`, `node_modules`, or `vendor` directories through file tools.

This workspace currently stores the WordPress stack under `wp-docker-template`. The MCP server auto-detects that nested Compose root and runs Docker-backed tools from there.

If the Compose root is nested, the server passes the repo-root `.env` as `--env-file ../.env` unless a Compose-local `.env` exists. This keeps Docker tools working after the WordPress stack is moved under `wp-docker-template`.

## Start Local HTTP

```powershell
npm run mcp:http
```

Default endpoint:

```text
http://127.0.0.1:8787/mcp
```

The server binds to `0.0.0.0` by default for browser/tunnel/container use. Use `127.0.0.1` locally, or set `MCP_HOST` if you want a narrower bind:

```powershell
$env:MCP_HOST = "127.0.0.1"
npm run mcp:http
```

Health check:

```powershell
Invoke-RestMethod http://127.0.0.1:8787/
```

Custom port:

```powershell
$env:MCP_PORT = "8790"
npm run mcp:http
```

Useful environment overrides:

```powershell
$env:WP_DEV_COMPOSE_ROOT = "wp-docker-template"
$env:WP_DEV_COMPOSE_ENV_FILE = ".env"
$env:WP_DEV_PLUGIN_PATH = "wp-docker-template/wp-content/plugins/my-plugin"
```

## Start Local Stdio

```powershell
npm run mcp:stdio
```

Use stdio for agents running on this same machine. Use HTTP only when the client needs a URL.

## Connect ChatGPT

ChatGPT web cannot reach `127.0.0.1` on this machine. To connect a ChatGPT project workspace, expose the local server through a trusted HTTPS tunnel and use the tunneled `/mcp` URL.

Example final URL shape:

```text
https://your-trusted-tunnel.example/mcp
```

Keep the server in default read-and-diagnose mode for the first connection. Enable mutations only when you want agents to run write-capable WP-CLI or Docker actions:

```powershell
$env:MCP_ALLOW_MUTATIONS = "true"
npm run mcp:http
```

For any durable public endpoint, add OAuth. OpenAI's docs recommend OAuth and dynamic client registration for custom remote MCP servers protecting private data:

- https://developers.openai.com/api/docs/mcp
- https://developers.openai.com/apps-sdk/build/auth

## Smoke Test HTTP Manually

Streamable HTTP clients must send an `Accept` header that allows JSON and server-sent events:

```powershell
$body = @{
  jsonrpc = "2.0"
  id = 1
  method = "initialize"
  params = @{
    protocolVersion = "2025-06-18"
    capabilities = @{}
    clientInfo = @{ name = "manual-smoke"; version = "0.0.1" }
  }
} | ConvertTo-Json -Depth 10

Invoke-RestMethod `
  -Uri "http://127.0.0.1:8787/mcp" `
  -Method Post `
  -ContentType "application/json" `
  -Headers @{ Accept = "application/json, text/event-stream" } `
  -Body $body
```

## Tool Safety Model

Read tools:

- `workspace_status`
- `list_workspace_files`
- `read_workspace_file`
- `search_workspace`
- `get_wp_debug_log`
- `lint_php_file`
- `composer_command` when the Composer command is in the read-only allowlist

Guarded command tools:

- `docker_compose`
- `wp_cli`
- `composer_command` when the Composer command is not read-only
- `run_quality_check`

Mutation switch:

```powershell
$env:MCP_ALLOW_MUTATIONS = "true"
```

The default should stay read-only for ChatGPT project agents until the agent and tunnel are trusted.

Read-only WP-CLI commands add `--skip-plugins --skip-themes` by default so they stay below typical MCP client timeouts. Set `MCP_WPCLI_LOAD_PLUGINS=true` when a read-only command needs full plugin/theme bootstrap. WooCommerce `wp wc ...` commands are not skipped because they need WooCommerce loaded.

## Useful Browser Prompts

- `Use the Meraki Roots app to search the workspace for add_action hooks.`
- `Use the Meraki Roots app to lint wp-docker-template/wp-content/plugins/my-plugin/my-plugin.php.`
- `Use the Meraki Roots app to run composer validate.`
- `Use the Meraki Roots app to read wp-docker-template/wp-content/plugins/my-plugin/my-plugin.php.`
