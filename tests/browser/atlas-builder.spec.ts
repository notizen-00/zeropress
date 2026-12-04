import { test, expect } from '@playwright/test';
import { useTestServers } from './servers';
useTestServers();

test('Atlas opens full screen and saves visual changes across template parts', async ({page}) => {
  await expect(await page.request.post('/api/auth/setup',{data:{
    name:'Editor',email:'editor@example.test',password:'visual-test-password',siteTitle:'Atlas test',samples:false,
  }})).toBeOK();
  await page.goto('/appearance?tab=editor&theme=atlas');
  const document = page.getByLabel('Document',{exact:true});
  await expect(document).toHaveValue('front-page');
  const viewport = page.viewportSize()!;
  expect(await page.locator('.builder').boundingBox()).toEqual({x:0,y:0,...viewport});
  const frame=page.frameLocator('iframe[title="Private theme preview"]');
  await expect(frame.locator('.atlas-cover')).toHaveCSS('background-image',/linear-gradient/);
  await document.selectOption('page');
  await expect(frame.getByRole('navigation',{name:'Breadcrumb'})).toBeVisible();
  const collection = page.getByLabel('Document collection');
  await collection.selectOption('parts');
  await document.selectOption('header');
  await frame.locator('[data-zp-block="name"][data-zpb-item]').click();
  const settings=page.getByRole('complementary',{name:'Settings panel'});
  await settings.getByRole('button',{name:'Design',exact:true}).click();
  await settings.locator('.background-editor summary').click();
  await settings.getByRole('button',{name:'Color',exact:true}).click();
  await settings.getByLabel('Pick background color').fill('#4a6581');
  await settings.getByRole('button',{name:'Advanced',exact:true}).click();
  await settings.getByText('Visibility',{exact:true}).click();
  await settings.getByLabel('Phone',{exact:true}).check();
  await settings.locator('summary').filter({hasText:/^Position$/}).click();
  await settings.getByLabel('Position',{exact:true}).selectOption('relative');
  await settings.getByLabel('Horizontal offset (px)').fill('12');
  await settings.getByLabel('Horizontal offset (px)').press('Tab');
  await settings.locator('summary').filter({hasText:/^Scroll Effects$/}).click();
  await settings.getByLabel('Fade (%)',{exact:true}).check();
  await expect(frame.locator('[data-zp-block="name"]')).toHaveCSS('animation-timeline','view()');
  await page.getByRole('button',{name:'Save draft'}).click();
  await expect.poll(async()=>{
    const state=await (await page.request.get('/api/v1/themes/atlas/settings')).json();
    return JSON.stringify(state.data.draft.parts.header);
  }).toContain('#4a6581');
  await expect.poll(async()=>{
    const state=await (await page.request.get('/api/v1/themes/atlas/settings')).json();
    return JSON.stringify(state.data.draft.parts.header);
  }).toContain('"fade":[0,100,100]');
  await document.selectOption('footer');
  await document.selectOption('header');
  await expect(frame.locator('[data-zp-block="name"] > :not(style)').first()).toHaveCSS('background-color','rgb(74, 101, 129)');
});
