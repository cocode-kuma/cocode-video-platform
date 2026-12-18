import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyJobUpdate, mergeProjectIndex, mergeProjectSnapshot } from '../plugins/cocode-studio-ui/client/project-state.js';
import type { Message, Project, RenderRecord } from '../shared/contracts.js';

const early = '2026-11-28T01:00:00.000Z';
const later = '2026-11-28T01:00:01.000Z';
const project: Project = {
  id: 'project', userId: 'owner', workspaceId: 'workspace', name: 'Test', createdAt: early, updatedAt: later,
  messages: [], renders: [],
};
const running: RenderRecord = {
  id: 'job', status: 'rendering', message: 'Rendering', createdAt: early, progress: 50, revision: 4,
};
const streaming: Message = {
  id: 'message', role: 'assistant', text: 'Newer progress', createdAt: later, streaming: true, revision: 2,
};

test('stale snapshots preserve streamed edits and jobs missing from the earlier response', () => {
  const job = { ...running, id: 'next', createdAt: later };
  const current = { ...project, name: 'Newer title', renders: [running, job], messages: [streaming] };
  const stale = { ...project, updatedAt: early, renders: [{ ...running, progress: 0, revision: 1 }], messages: [] };
  assert.equal(mergeProjectSnapshot(current, stale), current);
  const caughtUp = { ...current, updatedAt: '2026-11-28T01:00:02.000Z', messages: [
    { ...streaming, text: 'Finished', streaming: false, revision: 3 },
  ] };
  assert.deepEqual(mergeProjectSnapshot(current, caughtUp).messages, caughtUp.messages);
});

test('a persisted interruption cannot be revived by buffered active updates', () => {
  const before = { ...project, renders: [running] };
  const interrupted: RenderRecord = { ...running, status: 'failed', message: 'Restarted' };
  const after = mergeProjectSnapshot(before, { ...project, updatedAt: later, renders: [interrupted] });
  assert.equal(after.renders[0].status, 'failed');
  const delayed = { ...running, revision: 5 };
  assert.equal(applyJobUpdate(after, delayed), after);
  assert.deepEqual(applyJobUpdate(after, { ...running, id: 'resumed', createdAt: later }).renders.map(job => job.id),
    [running.id, 'resumed']);
});

test('an earlier project index response retains a project first discovered while the request was in flight', () => {
  const created = { ...project, id: 'new-project' };
  const deleted = { ...project, id: 'deleted-project' };
  const known = new Set([project.id, deleted.id]);
  assert.deepEqual(mergeProjectIndex([created, project, deleted], [project], known), [created, project]);
});
