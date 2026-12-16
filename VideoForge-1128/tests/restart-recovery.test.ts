import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { DataStore } from '../plugins/cocode-data-store/index.js';
import { Director } from '../plugins/cocode-director/index.js';
import { readConfig } from '../shared/config.js';
import { activeStatus, type Brief } from '../shared/contracts.js';
import { CreativeWorkspace } from '../plugins/cocode-director/workspace.js';
import { renderFingerprint } from '../plugins/cocode-director/render-cache.js';
import { fixtureBoard } from './fixtures.js';

const brief: Brief = { prompt: '讨论创作计划', duration: 15, aspect: '16:9', style: 'minimal' };

function recoveryConfig(dir: string) {
  return {
    ...readConfig(), dataRoot: join(dir,'data'), logsRoot: join(dir,'logs'),
    apiKey: 'test-only', nativePlugins: [], creationMode: 'harness' as const,
    officialAccountsOnly: false, officialQuotaApiUrl: '', inviteFreeVideosPerIp: 5, inviteCode: 'kuma',
  };
}

test('restart continues the original native job and retries a broken model stream in place', { timeout: 20000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(),'vf-restart-'));
  const requests: { messages: unknown }[] = [];
  let reachCheckpoint!: () => void;
  const checkpoint = new Promise<void>(resolve => { reachCheckpoint = resolve; });
  const provider = createServer(async (request,response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    requests.push(JSON.parse(body));
    response.setHeader('Content-Type','text/event-stream');
    const step = requests.length;
    if (step === 2) {
      response.write('data: '+JSON.stringify({ choices: [{ delta: { content: '重启前的流式片段' } }] })+'\n\n');
      reachCheckpoint();
      return;
    }
    if (step === 3) {
      response.end('data: '+JSON.stringify({ choices: [{ delta: { content: '网络中断前的片段' } }] })+'\n\n');
      return;
    }
    const tool = step === 1 ? 'set_plan' : 'finish_response';
    const args = step === 1 ? { steps: [{ title: '恢复时保留的计划', status: 'active' }] } : { summary: '同一任务已继续并完成' };
    const data = { choices: [{ finish_reason:'tool_calls', delta: { tool_calls: [{
      index: 0, id: 'recover-'+step, type:'function', function:{ name:tool, arguments:JSON.stringify(args) },
    }] } }], usage:{ prompt_tokens:10, completion_tokens:5 } };
    response.end('data: '+JSON.stringify(data)+'\n\ndata: [DONE]\n\n');
  }).listen(0,'127.0.0.1');
  await new Promise<void>(resolve => provider.once('listening',resolve));
  let director: Director | undefined;
  try {
    const config = {
      ...recoveryConfig(dir), model: 'qwen3.8-flash',
      baseUrl: 'http://127.0.0.1:'+(provider.address() as {port:number}).port,
    };
    const start = new DataStore(config);
    await start.init();
    director = new Director(start);
    const user = await start.register('restart@example.com','password-restart','Restart','kuma','192.0.2.70');
    const project = await start.createProject(user.id,'Restart');
    const job = await director.submit(user.id,project.id,brief);
    await Promise.race([checkpoint,sleep(6000,undefined,{ref:false}).then(()=>{throw Error('创作未到达重启测试点');})]);
    await director.dispose({ resumeOnRestart: true });
    assert.equal((await start.usage(user.id)).invitePromo?.reserved,1);

    const restarted = new DataStore(config);
    await restarted.init({ recoverHarness:true });
    assert.deepEqual(restarted.restartJobs.map(item=>item.job.id),[job.id]);
    assert.equal((await restarted.loadProject(user.id,project.id)).renders[0].status,'queued');
    assert.equal((await restarted.usage(user.id)).invitePromo?.reserved,1);
    director = new Director(restarted);
    director.restoreQueuedWork(restarted.restartJobs);
    let finished;
    for (let i=0; i<160; i++) {
      finished = await restarted.loadProject(user.id,project.id);
      if (!activeStatus(finished.renders[0].status) &&
          finished.messages.some(message => message.text === '同一任务已继续并完成')) break;
      await sleep(40);
    }
    assert.ok(finished);
    assert.equal(finished.renders.length,1);
    assert.equal(finished.renders[0].id,job.id);
    assert.equal(finished.renders[0].status,'completed',finished.renders[0].error);
    assert.ok(finished.messages.some(message=>message.text==='同一任务已继续并完成'));
    assert.ok(finished.messages.some(message=>message.event?.type==='llm/retry'));
    assert.match(JSON.stringify(requests[2].messages),/恢复时保留的计划/);
    assert.equal(requests.length,4);
    assert.equal((await restarted.usage(user.id)).invitePromo?.reserved,0);
  } finally {
    await director?.dispose();
    provider.closeAllConnections();
    await new Promise<void>(resolve=>provider.close(()=>resolve()));
    await rm(dir,{recursive:true,force:true});
  }
});

test('restart preserves a checkpoint for an unfinished external call pending confirmation', async () => {
  const dir = await mkdtemp(join(tmpdir(),'vf-restart-external-'));
  try {
    const config = recoveryConfig(dir), before = new DataStore(config);
    await before.init();
    const user = await before.register('pending@example.com','password-pending','Pending','kuma','192.0.2.71');
    const project = await before.createProject(user.id,'Pending');
    const job = await before.enqueue(user.id,project.id,brief);
    const time = new Date().toISOString();
    await before.updateProject(user.id,project.id,p=>{
      Object.assign(p.renders[0],{ generationMode:'harness', status:'rendering', checkpoint:true });
      p.messages.push({
        id:randomUUID(), jobId:job.id, kind:'tool', role:'assistant', text:'生成素材', createdAt:time,
        tool:{ name:'generate_asset', status:'running', startedAt:time },
      });
    });
    const restarted = new DataStore(config);
    await restarted.init({ recoverHarness:true });
    assert.equal(restarted.restartJobs.length,0);
    const saved = await restarted.loadProject(user.id,project.id);
    assert.equal(saved.renders[0].status,'failed');
    assert.equal(saved.renders[0].checkpoint,true);
    assert.match(saved.renders[0].message,/结果待确认/);
    assert.equal(saved.messages.at(-1)?.tool?.status,'interrupted');
    assert.equal((await restarted.usage(user.id)).invitePromo?.reserved,0);
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
});

test('restart retries quota release after a terminal interruption was already saved', async () => {
  const dir = await mkdtemp(join(tmpdir(),'vf-release-restart-'));
  try {
    const config = recoveryConfig(dir), before = new DataStore(config);
    await before.init();
    const user = await before.register('release@example.com','password-release','Release','kuma','192.0.2.73');
    const project = await before.createProject(user.id,'Release');
    const job = await before.enqueue(user.id,project.id,brief);
    await before.updateProject(user.id,project.id,p=>{
      p.renders[0].generationMode='harness';
      p.renders[0].status='failed';
    });
    const unavailable = new DataStore(config);
    unavailable.releaseQuota = async () => { throw new Error('Temporary quota service interruption'); };
    await unavailable.init({recoverHarness:true});
    assert.equal((await unavailable.usage(user.id)).invitePromo?.reserved,1);
    await assert.rejects(unavailable.deleteProject(user.id,project.id),/待结算/);
    const retry = new DataStore(config);
    await retry.init({recoverHarness:true});
    assert.equal((await retry.usage(user.id)).invitePromo?.reserved,0);
    assert.equal((await retry.loadProject(user.id,project.id)).renders[0].id,job.id);
    await retry.deleteProject(user.id,project.id);
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
});

for (const settlement of ['reserved', 'committed', 'committed-no-model', 'changed-source'] as const) {
  test('restart checks saved delivery before publishing with quota ' + settlement, async () => {
    const dir = await mkdtemp(join(tmpdir(),'vf-delivery-restart-'));
    let director: Director | undefined;
    try {
      const config = recoveryConfig(dir), before = new DataStore(config);
      await before.init();
      const user = await before.register('delivery@example.com','password-delivery','Delivery','kuma','192.0.2.72');
      const project = await before.createProject(user.id,'Delivery');
      const job = await before.enqueue(user.id,project.id,brief);
      const jobRoot = join(await before.projectDir(user.id,project.id),'renders',job.id);
      const workspace = new CreativeWorkspace(join(jobRoot,'workspace'));
      const spec = {engine:'browser',entry:'index.html',duration:15,width:1280,height:720,fps:30};
      await workspace.write('project.json',JSON.stringify(spec));
      await workspace.write('index.html','<html>Verified delivery source</html>');
      await workspace.write('runtime/library.js','// Render dependency');
      const bytes = Buffer.from('previously verified video receipt fixture');
      await mkdir(jobRoot,{recursive:true});
      await writeFile(join(jobRoot,'final.mp4'),bytes);
      const current = await before.loadProject(user.id,project.id);
      await writeFile(join(jobRoot,'harness-review.json'),JSON.stringify({
        passed:true,mode:'code',sha256:createHash('sha256').update(bytes).digest('hex'),
        source:await renderFingerprint(workspace,{spec},false),lastUser:current.messages.at(-1)!.id,
      }));
      await before.updateProject(user.id,project.id,p=>{
        p.storyboard=fixtureBoard;
        Object.assign(p.renders[0],{
          generationMode:'harness',status:'assembling',progress:99,checkpoint:true,
          video:'renders/'+job.id+'/final.mp4',duration:15,
          qualityReport:{passed:true,checks:['actual-video'],repairs:0},
        });
      });
      if (settlement.startsWith('committed')) await before.commitQuota(user.id,project.id,job.id);
      if (settlement === 'changed-source') await workspace.write('index.html','<html>Changed after review</html>');
      const restarted = new DataStore(settlement === 'committed-no-model' ? {...config,apiKey:''} : config);
      await restarted.init({recoverHarness:true});
      assert.deepEqual(restarted.restartJobs.map(item=>item.job.id),[job.id]);
      director = new Director(restarted);
      let allowCommit!: () => void;
      let enteredCommit!: () => void;
      const publishing = new Promise<void>(resolve=>{enteredCommit=resolve;});
      const proceed = new Promise<void>(resolve=>{allowCommit=resolve;});
      const commit = restarted.commitQuota.bind(restarted);
      if (settlement === 'reserved') restarted.commitQuota = async (...args) => {
        enteredCommit();
        await proceed;
        return commit(...args);
      };
      director.restoreQueuedWork(restarted.restartJobs);
      if (settlement === 'reserved') {
        try {
          await publishing;
          await assert.rejects(director.steer(user.id,project.id,'交付期间修改'),/正在交付/);
          await assert.rejects(director.cancel(user.id,project.id,job.id),/正在交付/);
          await assert.rejects(director.configure(user.id,project.id,{duration:30}),/正在交付/);
        } finally {
          allowCommit();
        }
      }
      let saved = await restarted.loadProject(user.id,project.id);
      for (let i=0; i<100 && activeStatus(saved.renders[0].status); i++) {
        await sleep(30);
        saved=await restarted.loadProject(user.id,project.id);
      }
      const usage = await restarted.usage(user.id);
      assert.equal(saved.renders.length,1);
      assert.equal(saved.renders[0].status,settlement === 'changed-source' ? 'failed' : 'completed');
      assert.equal(saved.renders[0].tokenUsage?.calls,0);
      assert.equal(usage.invitePromo?.reserved,0);
      assert.equal(usage.invitePromo?.completed,settlement === 'changed-source' ? 0 : 1);
    } finally {
      await director?.dispose();
      await rm(dir,{recursive:true,force:true});
    }
  });
}
