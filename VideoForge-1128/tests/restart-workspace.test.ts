import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataStore } from '../plugins/cocode-data-store/index.js';
import { CreativeHarness } from '../plugins/cocode-director/harness.js';
import { CreativeWorkspace } from '../plugins/cocode-director/workspace.js';
import { readConfig } from '../shared/config.js';
import type { Brief } from '../shared/contracts.js';

test('restart preserves edits in an initialized workspace with an unreadable checkpoint', { timeout: 15000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'vf-restart-workspace-'));
  let requests = 0;
  const provider = createServer(async (request, response) => {
    for await (const _chunk of request) { /* Drain the local fixture request. */ }
    const id = 'finish-' + ++requests;
    response.setHeader('Content-Type', 'text/event-stream');
    response.end('data: ' + JSON.stringify({ choices: [{
      delta: { tool_calls: [{ index: 0, id, type: 'function',
        function: { name: 'finish_response', arguments: '{"summary":"已完成"}' } }] },
      finish_reason: 'tool_calls',
    }] }) + '\n\ndata: [DONE]\n\n');
  }).listen(0, '127.0.0.1');
  try {
    await once(provider, 'listening');
    const config = {
      ...readConfig(), dataRoot: join(dir, 'data'), logsRoot: join(dir, 'logs'),
      apiKey: 'test-only', model: 'deepseek-flash', nativePlugins: [],
      baseUrl: 'http://127.0.0.1:' + (provider.address() as { port: number }).port,
      officialAccountsOnly: false, officialQuotaApiUrl: '', inviteCode: 'kuma',
    };
    const store = new DataStore(config);
    await store.init();
    const user = await store.register('restart-workspace@example.com', 'password-restart-workspace', 'Restart', 'kuma', '192.0.2.75');
    const project = await store.createProject(user.id, 'Restart workspace');
    const brief: Brief = { prompt: '讨论改稿', duration: 15, aspect: '16:9', style: 'minimal', taskMode: 'chat' };
    const previous = await store.enqueue(user.id, project.id, brief);
    await store.releaseQuota(user.id, project.id, previous.id);
    await store.updateProject(user.id, project.id, saved => {
      Object.assign(saved.renders[0], { status: 'completed', generationMode: 'harness' });
    });
    const projectDir = await store.projectDir(user.id, project.id);
    const oldWorkspace = new CreativeWorkspace(join(projectDir, 'renders', previous.id, 'workspace'));
    await mkdir(oldWorkspace.root, { recursive: true });
    await oldWorkspace.write('index.html', 'old cut');
    const current = await store.enqueue(user.id, project.id, brief);
    const root = join(projectDir, 'renders', current.id, 'workspace');
    const scope = {
      userId: user.id, projectId: project.id, jobId: current.id,
      signal: new AbortController().signal, tokenUsage: { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    };
    const hooks = { emit: () => {}, progress: async () => {}, input: async () => [] };
    assert.deepEqual(await new CreativeHarness(store, scope, root, hooks).run(), { response: '已完成' });
    assert.equal(await readFile(join(root, 'index.html'), 'utf8'), 'old cut');

    // The version written by a previous process may already be truncated.
    await writeFile(join(root, 'index.html'), 'current edit');
    await writeFile(join(root, '.harness/state.json'), '{"project":');
    const nativeSession = await readFile(join(root, '.harness/native-session.json'), 'utf8');
    assert.deepEqual(
      await new CreativeHarness(store, { ...scope, restartProgress: 5 }, root, hooks).run(),
      { response: '已完成' },
    );
    assert.equal(await readFile(join(root, 'index.html'), 'utf8'), 'current edit');
    assert.equal(await readFile(join(root, '.harness/native-session.json'), 'utf8'), nativeSession);
    assert.doesNotThrow(() => JSON.parse(nativeSession));
    JSON.parse(await readFile(join(root, '.harness/state.json'), 'utf8'));
    assert.equal(requests, 2);
  } finally {
    provider.closeAllConnections();
    await new Promise<void>(resolve => provider.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});
