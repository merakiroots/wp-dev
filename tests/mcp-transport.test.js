import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function withStdioClient(fn) {
  const client = new Client({ name: 'mcp-transport-test', version: '0.0.1' });
  const transport = new StdioClientTransport({
    command: 'node',
    args: ['mcp/stdio.js'],
    cwd: process.cwd(),
  });

  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}

describe('MCP stdio transport', () => {
  it('exposes browser-compatible noauth metadata for all tools', async () => {
    await withStdioClient(async client => {
      const { tools } = await client.listTools();

      assert.deepEqual(
        tools.map(tool => tool.name),
        [
          'workspace_status',
          'list_workspace_files',
          'read_workspace_file',
          'search_workspace',
          'get_wp_debug_log',
          'lint_php_file',
          'docker_compose',
          'wp_cli',
          'composer_command',
          'run_quality_check',
        ],
      );
      assert.equal(
        tools.every(tool => {
          const schemes = tool.securitySchemes ?? tool._meta?.securitySchemes;
          return schemes?.some(scheme => scheme.type === 'noauth');
        }),
        true,
      );
    });
  });

  it('can read the nested WordPress plugin entrypoint through stdio', async () => {
    await withStdioClient(async client => {
      const result = await client.callTool({
        name: 'read_workspace_file',
        arguments: {
          filePath: 'wp-docker-template/wp-content/plugins/my-plugin/my-plugin.php',
          maxBytes: 1000,
        },
      });

      assert.equal(result.isError ?? false, false);
      assert.match(result.content[0].text, /my-plugin\.php/);
    });
  });
});
