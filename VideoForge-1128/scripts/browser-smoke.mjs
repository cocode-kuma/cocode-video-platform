import "dotenv/config";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.PUBLIC_ORIGIN || "http://localhost:3088";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 1,
});
const errors = [];
const serverErrors = [];
const screenshotDir = ".test-artifacts/browser";
page.on("response", (r) => {
  if (r.status() === 500) serverErrors.push(r.url());
});
page.on("pageerror", (e) => errors.push(e.message));
await mkdir(screenshotDir, { recursive: true });
try {
  await page.goto(origin);
  await page.locator('.frame').first().waitFor();
  await page.getByRole('link',{name:'免费开始创作'}).click();
  await page.getByRole("heading", { name: "欢迎回到工作室" }).waitFor();
  await page.screenshot({ path: `${screenshotDir}/login-preview.png`, fullPage: true });
  await page.getByRole("button", { name: "免费注册" }).click();
  const email = `ui-${Date.now()}@example.com`;
  await page.getByLabel("怎么称呼你").fill("界面验证");
  await page.getByLabel("邮箱地址").fill(email);
  await page
    .getByLabel("密码", { exact: true })
    .fill("cocode-ui-test-password");
  await page.getByLabel("邀请码").fill("kuma");
  await page.getByRole("button", { name: "创建账号", exact: true }).click();
  await page.getByText("今天，想创作什么？").waitFor();
  await page.screenshot({ path: `${screenshotDir}/studio-preview.png`, fullPage: true });
  assert.equal(await page.locator("select:visible").count(), 0);
  assert.equal(
    await page.locator(".panel-heading .lucide-ellipsis").count(),
    0,
  );
  await page.getByRole("combobox", { name: "规格规划" }).click();
  await page.getByRole("option", { name: /手动指定规格/ }).click();
  await page.getByRole("combobox", { name: "视频时长" }).click();
  await page.getByRole("option", { name: /60 秒/ }).click();
  assert.equal(
    await page
      .getByRole("combobox", { name: "视频时长" })
      .getAttribute("data-value"),
    "60",
  );
  await page.getByRole("combobox", { name: "视频时长" }).press("Enter");
  await page.getByRole("combobox", { name: "视频时长" }).press("Home");
  await page.getByRole("combobox", { name: "视频时长" }).press("Enter");
  assert.equal(
    await page
      .getByRole("combobox", { name: "视频时长" })
      .getAttribute("data-value"),
    "15",
  );
  await page.getByRole("combobox", { name: "视频时长" }).click();
  await page.getByRole('listbox').evaluate(async el=>{
    await Promise.all(el.parentElement.getAnimations().map(animation=>animation.finished));
  });
  await page.screenshot({ path: `${screenshotDir}/dropdown-preview.png`, fullPage: true });
  await page.getByRole("combobox", { name: "视频时长" }).press("Escape");
  assert.equal(await page.getByRole("listbox").count(), 0);
  await page.getByRole("button", { name: "发送消息", exact: true }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "输入你的消息或创作要求" })
    .waitFor();
  await page.getByRole("button", { name: /产品宣传片/ }).click();
  assert.ok(
    (
      await page.getByRole("textbox", { name: "视频创意" }).inputValue()
    ).includes("科技耳机"),
  );
  const draft=page.getByLabel("视频创意");
  await draft.fill("保留我的原始构思");
  await page.getByRole("button",{name:"查看脚本"}).click();
  await page.locator(".script-copy").last().click();
  await page.getByRole("button",{name:"恢复原文"}).click();
  assert.equal(await draft.inputValue(),"保留我的原始构思");
  await page.getByRole("button",{name:"作品",exact:true}).click();
  await page.getByRole("button", { name: "新建对话" }).click();
  await page.getByRole('textbox',{name:'项目名称'}).fill('   ');
  await page.getByRole('button',{name:'创建项目',exact:true}).click();
  await page.getByRole('dialog').getByRole('alert').waitFor();
  await page.getByRole("textbox", { name: "项目名称" }).fill("界面测试项目");
  await page.getByRole("button", { name: "创建项目", exact: true }).click();
  await page.getByRole('button',{name:'界面测试项目的项目菜单',exact:true}).waitFor();
  await page.locator(".return-home").click();
  await page.getByRole("button",{name:"作品",exact:true}).click();
  await page.locator(".phase-filter").getByText("已完成").click();
  await page.getByText("清除筛选").click();
  await page.locator(".project-item").filter({hasText:"界面测试项目"}).click();
  const divider=page.getByRole("separator",{name:"调整双栏宽度"});
  await divider.press("ArrowRight");
  assert.equal(await divider.getAttribute("aria-valuenow"),"46");
  await page.getByRole("button",{name:"收起侧栏"}).click();
  await page.getByRole("button",{name:"展开侧栏"}).click();
  await page.getByRole("tab",{name:"创作对话"}).click();
  const rail=page.locator('.inspiration-grid');
  await rail.waitFor();
  const bounds=await rail.boundingBox();
  const x=bounds.x+bounds.width*.75,y=bounds.y+60;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-300,y,{steps:12});
  await page.mouse.up();
  await page.locator('.inspiration-grid[data-last=true]').waitFor();
  assert.equal(await page.getByLabel('视频创意').inputValue(),'');
  const cards=rail.locator('button');
  assert.equal(await cards.evaluateAll(items=>new Set(items.map(el=>el.offsetTop)).size),1);
  await cards.nth(2).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await cards.last().evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Enter');
  assert.match(await page.getByLabel('视频创意').inputValue(),/建筑设计展/);
  await page.getByRole('button',{name:'上一组灵感'}).click();
  await page.locator('.inspiration-grid[data-first=true]').waitFor();
  await page.getByRole('button',{name:'新建对话'}).click();
  await page.getByRole('textbox',{name:'项目名称'}).fill('当前项目');
  await page.getByRole('button',{name:'创建项目',exact:true}).click();
  await page.getByRole('button',{name:'界面测试项目的项目菜单',exact:true}).click();
  await page.getByRole('menuitem',{name:'重命名',exact:true}).click();
  await page.getByRole("textbox", { name: "项目名称" }).fill("已重命名的作品");
  await page.getByRole("button", { name: "保存名称" }).click();
  await page.getByRole('button',{name:'已重命名的作品的项目菜单',exact:true}).waitFor();
  assert.equal(await page.locator('.topbar strong').innerText(),'当前项目');
  assert.equal(await page.locator('.topbar').getByRole('button',{name:/重命名|删除/}).count(),0);
  await page.getByRole('button',{name:'已重命名的作品的项目菜单',exact:true}).press('ArrowDown');
  await page.getByRole('menu',{name:'已重命名的作品的操作'}).waitFor();
  await page.screenshot({ path: `${screenshotDir}/project-menu-preview.png`, fullPage: true });
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('menu').count(),0);
  await page.getByRole("tab", { name: "作品预览" }).click();
  await page.getByText('暂无成片',{exact:true}).waitFor();
  await settleAppearance();
  await page.screenshot({path:`${screenshotDir}/workbench-empty-desktop.png`,fullPage:true});
  await page.getByRole('button',{name:'切换深色外观'}).click();
  await settleAppearance();
  await page.screenshot({path:`${screenshotDir}/workbench-empty-dark.png`,fullPage:true});
  await page.getByRole('button',{name:'切换浅色外观'}).click();
  await page.getByRole("button", { name: "创作参数" }).click();
  assert.equal(await page.getByText('本地中文配音',{exact:true}).count(),0);
  await page.getByRole('combobox',{name:'创作类型'}).click();
  assert.equal(await page.getByRole('listbox').getByRole('option').count(),12);
  const workflowPopup=await page.locator('.studio-select-menu').boundingBox();
  assert.ok(workflowPopup.y>=0&&workflowPopup.y+workflowPopup.height<=960);
  await page.getByRole('option',{name:/通用视频/}).click();
  await page.getByRole('combobox',{name:'背景音乐'}).click();
  await page.getByRole('option',{name:/自动配乐/}).click();
  assert.equal(await page.getByRole('combobox',{name:'背景音乐'}).getAttribute('data-value'),'generated');
  await page.getByLabel('上传项目素材').setInputFiles({name:'creative-notes.txt',mimeType:'text/plain',buffer:Buffer.from('使用深蓝背景和青色图形。')});
  await page.locator('.asset-row').getByText('creative-notes.txt',{exact:true}).waitFor();
  await page.getByRole("button", { name: "9:16", exact: true }).click();
  assert.equal(
    await page.getByRole("button", { name: "9:16", exact: true }).getAttribute("class"),
    "active",
  );
  await page.getByRole("combobox", { name: "视觉风格" }).click();
  await page.getByRole("option", { name: /极简/ }).click();
  assert.equal(
    await page
      .getByRole("combobox", { name: "视觉风格" })
      .getAttribute("data-value"),
    "minimal",
  );
  await page.getByRole("combobox", { name: "视觉风格" }).click();
  await page.getByRole("heading", { name: "创作参数" }).click();
  assert.equal(await page.getByRole("listbox").count(), 0);
  await page.getByRole("button", { name: "视频预览", exact: true }).click();
  assert.ok(
    !/插件市场|启用插件|API Key|模型设置|PTC/.test(
      await page.locator("body").innerText(),
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button',{name:'创作参数'}).click();
  await page.getByRole('combobox',{name:'创作类型'}).click();
  const mobileWorkflow=await page.locator('.studio-select-menu').boundingBox();
  assert.ok(mobileWorkflow.x>=0&&mobileWorkflow.x+mobileWorkflow.width<=390&&mobileWorkflow.y>=0&&mobileWorkflow.y+mobileWorkflow.height<=844);
  await page.getByRole('option',{name:/Remotion 迁移/}).click();
  await page.getByRole('button',{name:'视频预览',exact:true}).click();
  await page.getByRole('tab',{name:'创作对话'}).click();
  await page.getByRole('combobox',{name:'画面比例'}).click();
  const popup=await page.locator('.studio-select-menu').boundingBox();
  assert.ok(popup.x>=0&&popup.x+popup.width<=390&&popup.y>=0&&popup.y+popup.height<=844);
  await page.getByRole('option',{name:/1:1/}).click();
  assert.equal(await page.getByRole('combobox',{name:'画面比例'}).getAttribute('data-value'),'1:1');
  await page.screenshot({ path: `${screenshotDir}/mobile-preview.png`, fullPage: true });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByRole('button',{name:'已重命名的作品的项目菜单',exact:true}).click();
  await page.getByRole('menuitem',{name:'删除项目',exact:true}).click();
  await page.getByRole('dialog').getByText('「已重命名的作品」中的分镜、记录和视频会一并删除。').waitFor();
  await page.getByRole("button", { name: "确认删除", exact: true }).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  assert.equal(await page.locator('.topbar strong').innerText(),'当前项目');
  assert.equal(await page.getByRole('button',{name:'已重命名的作品的项目菜单',exact:true}).count(),0);
  await page.getByRole('button',{name:'当前项目的项目菜单',exact:true}).click();
  await page.getByRole('menuitem',{name:'删除项目',exact:true}).click();
  await page.getByRole('button',{name:'确认删除',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.getByText("今天，想创作什么？").waitFor();
  assert.equal(await draft.inputValue(),"保留我的原始构思");
  await page.getByLabel("视频创意").fill("未提交的私人草稿");
  await page.getByRole("button",{name:"我的",exact:true}).click();
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await page.getByRole("heading", { name: "欢迎回到工作室" }).waitFor();
  await page.getByLabel("邮箱地址").fill(email);
  await page.getByLabel("密码",{exact:true}).fill("cocode-ui-test-password");
  await page.locator(".auth-submit").click();
  await page.locator(".welcome").waitFor();
  assert.equal(await page.getByLabel("视频创意").inputValue(),"");
  assert.deepEqual(errors, []);
  assert.deepEqual(serverErrors, []);
  await verifyConnectionRecovery();
  console.log(
    "cocode 酷码工作室 · Cocode Studio VideoForge — 桌面/移动 UI 验证通过",
  );
} finally {
  await browser.close();
}

async function verifyConnectionRecovery() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const recovery = await context.newPage();
  const now = new Date().toISOString();
  const original = {
    id: 'connection-project', userId: 'test-owner', workspaceId: 'test-workspace',
    name: '断线恢复验证', createdAt: now, updatedAt: now,
    messages: [{id:'request',role:'user',text:'断线恢复验证',createdAt:now}],
    renders: [{id:'connection-job',status:'rendering',message:'任务正在后台运行',
      generationMode:'harness',checkpoint:true,createdAt:now,progress:20,revision:1}],
  };
  let current = structuredClone(original), outage = false, reads = 0;
  const errors = [];
  recovery.on('pageerror', error => errors.push(error.message));
  await recovery.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let status = 200, value = {};
    if (path === '/api/auth/session') value = {id:'test-owner',name:'回归验证',email:'recovery@example.com',createdAt:now};
    else if (path === '/api/projects') value = [original]; // Keep index stale to exercise the active-project fallback.
    else if (path === '/api/projects/connection-project') {
      reads++;
      if (outage) { status = 503; value = {error:'暂时无法连接'}; }
      else value = current;
    } else if (path.endsWith('/events')) { status = 503; value = {error:'模拟事件流断开'}; }
    else if (path === '/api/usage') value = {plan:'free',availableUnits:0,generated:0,internalAvailableUnits:0,official:{connected:false,availableUnits:0}};
    else if (path === '/api/billing/catalog') value = {packages:[],models:[],products:[]};
    else if (path === '/api/creation/capabilities') value = {voices:[],narration:false,vision:false,mediaGeneration:false};
    await route.fulfill({status,contentType:'application/json',body:JSON.stringify(value)});
  });
  try {
    await recovery.goto(origin + '/studio');
    await recovery.getByRole('button',{name:'作品',exact:true}).click();
    await recovery.locator('.project-item').filter({hasText:'断线恢复验证'}).click();
    await recovery.locator('.job-card.rendering').waitFor();
    outage = true;
    await recovery.getByRole('status').filter({hasText:'正在重连'}).waitFor({timeout:15000});
    assert.equal(await recovery.locator('.job-card.failed').count(),0);
    await recovery.evaluate(() => {
      Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    current = {...original,updatedAt:new Date().toISOString(),renders:[{
      ...original.renders[0],status:'failed',error:'服务重启',message:'服务重启，工程已保存，可以继续创作。',revision:3,
    }]};
    outage = false;
    await recovery.evaluate(() => {
      Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'});
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
    });
    await recovery.getByText('服务重启，创作中断',{exact:true}).waitFor({timeout:20000});
    await recovery.getByRole('button',{name:'继续当前工程'}).waitFor();
    assert.ok(reads <= 10, 'Reconnect polling issued excessive requests');
    assert.deepEqual(errors,[]);
  } catch (error) {
    await recovery.screenshot({path:`${screenshotDir}/connection-recovery-error.png`,fullPage:true});
    console.error('Connection recovery browser errors',errors);
    throw error;
  } finally {
    await context.close();
  }
}

async function settleAppearance() {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations()
      .filter(animation=>animation.effect?.getTiming().iterations !== Infinity)
      .map(animation=>animation.finished.catch(()=>{})));
  });
}
