import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  assertAllowedReadPath,
  assertInsideWorkspace,
  buildDockerComposeCommand,
  isMutationAllowed,
  isReadOnlyComposerArgs,
  isReadOnlyWpCliArgs,
  redactSensitiveText,
} from '../mcp/lib/safety.js';
import { buildWpCliArgs, createWorkspaceConfig } from '../mcp/lib/workspace.js';

const root = process.cwd();

describe('workspace path safety', () => {
  it('allows normal relative source paths inside the workspace', () => {
    const resolved = assertInsideWorkspace(root, 'wp-content/plugins/my-plugin/my-plugin.php');

    assert.match(resolved, /wp-content[\\/]+plugins[\\/]+my-plugin[\\/]+my-plugin\.php$/);
  });

  it('rejects traversal outside the workspace', () => {
    assert.throws(() => assertInsideWorkspace(root, '../outside.txt'), /outside workspace/i);
  });

  it('rejects secret-like files even when they are inside the workspace', () => {
    assert.throws(() => assertAllowedReadPath(root, '.env'), /not readable/i);
  });

  it('rejects uploads under nested WordPress workspace roots', () => {
    assert.throws(
      () => assertAllowedReadPath(root, 'wp-docker-template/wp-content/uploads/woocommerce-placeholder.webp'),
      /not readable/i,
    );
  });
});

describe('command safety', () => {
  it('allows read-only WP-CLI commands by default', () => {
    assert.equal(isReadOnlyWpCliArgs(['plugin', 'list']), true);
    assert.equal(isReadOnlyWpCliArgs(['option', 'get', 'siteurl']), true);
  });

  it('classifies write-capable WP-CLI commands as mutations', () => {
    assert.equal(isReadOnlyWpCliArgs(['plugin', 'activate', 'woocommerce']), false);
    assert.equal(isReadOnlyWpCliArgs(['db', 'import', 'dump.sql']), false);
    assert.equal(isReadOnlyWpCliArgs(['eval', 'echo get_option("home");']), false);
  });

  it('adds fast bootstrap flags to read-only WP-CLI commands', () => {
    assert.deepEqual(buildWpCliArgs(['plugin', 'list'], { env: {}, readOnly: true }), [
      'plugin',
      'list',
      '--allow-root',
      '--skip-plugins',
      '--skip-themes',
    ]);
  });

  it('does not add plugin skips to WooCommerce WP-CLI commands', () => {
    assert.deepEqual(buildWpCliArgs(['wc', 'product', 'list'], { env: {}, readOnly: true }), [
      'wc',
      'product',
      'list',
      '--allow-root',
    ]);
  });

  it('allows only read-only Composer commands by default', () => {
    assert.equal(isReadOnlyComposerArgs(['validate']), true);
    assert.equal(isReadOnlyComposerArgs(['show', '--direct']), true);
    assert.equal(isReadOnlyComposerArgs(['install']), false);
    assert.equal(isReadOnlyComposerArgs(['update']), false);
  });

  it('requires an explicit environment switch for mutations', () => {
    assert.equal(isMutationAllowed({ MCP_ALLOW_MUTATIONS: 'true' }), true);
    assert.equal(isMutationAllowed({ MCP_ALLOW_MUTATIONS: '1' }), true);
    assert.equal(isMutationAllowed({ MCP_ALLOW_MUTATIONS: 'false' }), false);
    assert.equal(isMutationAllowed({}), false);
  });

  it('builds only known docker compose commands', () => {
    assert.deepEqual(buildDockerComposeCommand('ps'), ['docker', ['compose', 'ps']]);
    assert.deepEqual(buildDockerComposeCommand('logs', { service: 'wordpress', tail: 20 }), [
      'docker',
      ['compose', 'logs', '--tail=20', 'wordpress'],
    ]);
    assert.throws(() => buildDockerComposeCommand('exec'), /Unsupported docker compose action/);
  });
});

describe('workspace layout detection', () => {
  it('detects the nested wp-docker-template layout used by this workspace', () => {
    const config = createWorkspaceConfig({ env: {} });

    assert.equal(config.composeRoot, 'wp-docker-template');
    assert.equal(config.composeEnvFile, '../.env');
    assert.equal(config.pluginPath, 'wp-docker-template/wp-content/plugins/my-plugin');
    assert.equal(config.debugLogPath, 'wp-docker-template/logs/debug.log');
  });

  it('prefers a Compose-local env file when one exists', () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), 'mcp-wp-layout-'));
    try {
      mkdirSync(path.join(tmp, 'wp-docker-template', 'wp-content', 'plugins', 'my-plugin'), { recursive: true });
      writeFileSync(path.join(tmp, 'wp-docker-template', 'docker-compose.yaml'), 'services: {}\n');
      writeFileSync(path.join(tmp, 'wp-docker-template', '.env'), 'PROJECT_NAME=local\n');
      writeFileSync(path.join(tmp, '.env'), 'PROJECT_NAME=root\n');

      const config = createWorkspaceConfig({ workspaceRoot: tmp, env: {} });

      assert.equal(config.composeRoot, 'wp-docker-template');
      assert.equal(config.composeEnvFile, '.env');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('output hygiene', () => {
  it('redacts env-style secrets from command output', () => {
    const redacted = redactSensitiveText('DB_PASSWORD=hunter2\nAuthorization: Bearer abc123\nnormal=value');

    assert.match(redacted, /DB_PASSWORD=<redacted>/);
    assert.match(redacted, /Authorization: <redacted>/);
    assert.match(redacted, /normal=value/);
  });
});
