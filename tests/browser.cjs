const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const address = process.env.PHONG_HOUSE_TEST_URL || 'http://127.0.0.1:4174/';
const screenshots = process.env.PHONG_HOUSE_TEST_OUTPUT;

async function verify() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: {width:1440,height:960}, acceptDownloads:true });
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    page.on('console', message=>{ if (message.type()==='error') errors.push(message.text()); });
    const shot = name=>screenshots ? page.screenshot({path:path.join(screenshots,name)}) : null;
    const ready = async ()=>{
      await page.waitForFunction(()=>document.getElementById('stage-status').hidden || !document.querySelector('#stage-status').textContent.startsWith('Đang tải'));
      assert.equal(await page.locator('#stage-status').isHidden(),true,errors.join('\n') || await page.locator('#stage-status').textContent());
      await page.waitForFunction(()=>document.querySelector('#viewport canvas')?.dataset.drawCalls);
    };
    const started = Date.now();
    await page.goto(address);
    await ready();
    const canvas = page.locator('#viewport canvas');
    const diagnostics = await canvas.evaluate(node=>({calls:Number(node.dataset.drawCalls),triangles:Number(node.dataset.triangles)}));
    console.log(JSON.stringify({firstFrameMs:Date.now()-started,...diagnostics}));
    const idle = await canvas.getAttribute('data-frames');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await canvas.getAttribute('data-frames'),idle,'A static scene should not render continuously');
    await shot('phong-house-explore.png');
    await page.locator('#exterior-preset').selectOption('front');
    await page.locator('#exterior-preset').selectOption('iso');
    for (const style of ['wire','xray','mep','solid']) {
      await page.locator('#display-style').selectOption(style);
      assert.equal(await page.locator('#service-legend').isVisible(),style==='mep');
    }

    await page.getByRole('button',{name:'Kiểm tra',exact:true}).click();
    await page.locator('#object-search').fill('ph-0001');
    await page.locator('#object-results button').first().click();
    assert.match(await page.locator('#tool-result').textContent(),/ph-0001/);
    await page.locator('#add-issue').click();
    await page.locator('#issue-title').fill('Kiểm tra cốt lát sàn');
    await page.locator('#issue-form button').click();
    assert.match(await page.locator('#issue-list').textContent(),/Kiểm tra cốt lát sàn/);
    await page.locator('#section-axis').selectOption('x');
    assert.equal(await page.locator('#section-position').isVisible(),true);
    await page.locator('#section-axis').selectOption('');
    await page.locator('#measure').click();
    await page.locator('#mode-plan').click();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const bounds = await canvas.boundingBox();
    await page.mouse.click(bounds.x+bounds.width*.36,bounds.y+bounds.height*.51);
    await page.mouse.click(bounds.x+bounds.width*.52,bounds.y+bounds.height*.52);
    assert.match(await page.locator('#tool-result').textContent(),/3D .* m · Ngang/);
    await shot('phong-house-inspect.png');

    await page.getByRole('button',{name:'Bản vẽ',exact:true}).click();
    assert.equal(await page.locator('#drawing-stage svg').isVisible(),true);
    assert.ok((await page.locator('#drawing-stage svg').boundingBox()).height>180);
    const svgDownload = page.waitForEvent('download');
    await page.locator('#export-svg').click();
    const svg = await fs.readFile(await (await svgDownload).path(),'utf8');
    assert.equal(await page.evaluate(text=>new DOMParser().parseFromString(text,'image/svg+xml').querySelector('parsererror')===null,svg),true);
    assert.match(svg,/PHONG HOUSE/);
    const csvDownload = page.waitForEvent('download');
    await page.locator('#export-csv').click();
    assert.match(await fs.readFile(await (await csvDownload).path(),'utf8'),/Phòng khách/);
    await shot('phong-house-drawing.png');

    await page.getByRole('button',{name:'Mô phỏng',exact:true}).click();
    const marker = page.locator('.map-marker');
    assert.ok((await page.locator('#minimap svg').boundingBox()).height>45);
    const oldPosition = await marker.evaluate(node=>node.style.left);
    await page.keyboard.down('w');
    await page.waitForFunction(old=>document.querySelector('.map-marker').style.left!==old,oldPosition);
    await page.keyboard.up('w');
    await page.locator('#walk-third').click();
    assert.equal(await page.locator('#walk-third').getAttribute('aria-pressed'),'true');
    await page.locator('#minimap [aria-label="Bếp"]').click();
    assert.match(await page.locator('#view-caption').textContent(),/Bếp/);
    await page.getByRole('button',{name:'Đóng cửa phòng ngủ',exact:true}).click();
    assert.match(await page.locator('#door-status').textContent(),/Đóng cửa phòng ngủ/);
    await page.getByRole('button',{name:'Mở cửa phòng ngủ',exact:true}).click();
    assert.match(await page.locator('#door-status').textContent(),/Mở cửa phòng ngủ/);
    await shot('phong-house-walk.png');

    await page.getByRole('button',{name:'Cải tạo',exact:true}).click();
    await page.locator('#scenario-name').fill('Thử lùi tủ');
    await page.locator('#new-scenario button').click();
    await page.locator('#offset-x').fill('-0.4');
    await page.getByRole('button',{name:'Áp dụng',exact:true}).click();
    assert.match(await page.locator('#scenario-result').textContent(),/-0.4/);
    await page.locator('#undo-scenario').click();
    assert.equal(await page.locator('#offset-x').inputValue(),'0');
    await page.locator('#redo-scenario').click();
    await page.locator('#compare-scenario').click();
    assert.equal(await page.locator('#compare-scenario').getAttribute('aria-pressed'),'true');
    await page.locator('#compare-scenario').click();
    await shot('phong-house-renovate.png');
    await page.locator('#open-project').click();
    for (const profile of ['low','high','balanced']) await page.locator('#quality').selectOption(profile);
    await page.locator('#save-view').click();
    assert.equal(await page.locator('#saved-views button').count(),1);
    const projectDownload = page.waitForEvent('download');
    await page.locator('#export-project').click();
    const backupPath = await (await projectDownload).path();
    const backup = JSON.parse(await fs.readFile(backupPath,'utf8'));
    assert.equal(backup.scenarios[0].offsets['living-cabinet'][0],-.4);
    await page.locator('#project-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    const glbDownload = page.waitForEvent('download');
    await page.locator('#export-glb').click();
    const glb = await fs.readFile(await (await glbDownload).path());
    assert.equal(glb.readUInt32LE(0),0x46546c67);
    assert.equal(glb.readUInt32LE(8),glb.length);
    assert.equal(JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12))).asset.version,'2.0');
    const pngDownload = page.waitForEvent('download');
    await page.locator('#export-png').click();
    const png = await fs.readFile(await (await pngDownload).path());
    assert.equal(png.subarray(1,4).toString(),'PNG');
    await page.keyboard.press('Escape');
    await page.reload();
    await ready();
    await page.getByRole('button',{name:'Cải tạo',exact:true}).click();
    await page.locator('#scenario-list').selectOption({label:'Thử lùi tủ'});
    assert.equal(await page.locator('#offset-x').inputValue(),'-0.4');

    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button',{name:'Khám phá',exact:true}).click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await shot('phong-house-mobile.png');
    await page.goto(address+'?sample');
    await ready();
    assert.match(await page.locator('#project-state').textContent(),/MINH HỌA/);
    assert.deepEqual(errors,[]);
    console.log('Browser workflow passed: inspect, measure, section, SVG/CSV, walkthrough, scenario, GLB/JSON, reload, sample and mobile.');
  } finally { await browser.close(); }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
