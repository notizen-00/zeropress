import {test,expect} from '@playwright/test';
import {useTestServers} from './servers';
useTestServers();

test('navigation builder creates a mega menu, styles links and preserves brand settings',async({page})=>{
  await expect(await page.request.post('/api/auth/setup',{data:{name:'Menus',email:'menus@example.test',password:'menu-test-password',siteTitle:'Atlas',samples:false}})).toBeOK();
  const auth=await(await page.request.get('/api/auth/me')).json();
  for (const theme of ['atlas', 'fkg-unej']) {
    const themeApi = '/api/v1/themes/' + theme + '/settings';
    const state=(await(await page.request.get(themeApi)).json()).data;
    const nav=state.packaged.parts.header.blocks[0].children.find((b:any)=>b.type==='core/navigation');
    nav.props={location:'primary',builder:true,brand:'Atlas brand',linkStyle:'underline-hover',items:[
      {id:'programs',label:'Programs',url:'/programs/',mega:true,columns:3,icon:'★',children:[
        {id:'design',label:'Design',url:'/design/',description:'Learn design'},
        {id:'code',label:'Code',url:'/code/'},
      ]},
    ]};
    state.draft.parts.header=state.packaged.parts.header;
    await expect(await page.request.patch(themeApi,{headers:{'x-csrf-token':auth.csrf},data:{revision:state.revision,draft:state.draft}})).toBeOK();
    await page.goto('/appearance?tab=editor&theme=' + theme);
    await page.getByLabel('Document collection').selectOption('parts');
    await page.getByLabel('Document',{exact:true}).selectOption('header');
    const frame=page.frameLocator('iframe[title="Private theme preview"]');
    await expect(frame.getByRole('link',{name:'Atlas brand'})).toBeVisible();
    await frame.locator('[data-zp-block="primary"][data-zpb-item]').click({position:{x:5,y:5}});
    const panel=page.getByRole('complementary',{name:'Settings panel'});
    await expect(panel.getByLabel('Menu source')).toHaveValue('custom');
    await panel.getByLabel('Label',{exact:true}).first().fill('Explore');
    await panel.getByLabel('Label',{exact:true}).first().press('Tab');
    await panel.getByRole('button',{name:'Design',exact:true}).click();
    await panel.getByLabel('Link style',{exact:true}).selectOption('underline');
    await expect(frame.locator('.builder-menu')).toHaveAttribute('data-link-style','underline');
    await page.getByRole('button',{name:'Preview page'}).click();
    await frame.locator('summary').filter({hasText:'Explore'}).click();
    await expect(frame.getByRole('link',{name:'Code',exact:true})).toBeVisible();
    expect(await frame.locator('.mega > details > ul').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(3);
    const menuBounds = await frame.locator('.mega > details > ul').boundingBox();
    const navigationBounds = await frame.locator('.builder-menu').boundingBox();
    expect(menuBounds!.y).toBeCloseTo(navigationBounds!.y + navigationBounds!.height, 0);
    expect(menuBounds!.x).toBeCloseTo(navigationBounds!.x, 0);
    expect(menuBounds!.width).toBeCloseTo(navigationBounds!.width, 0);
    expect(menuBounds!.x + menuBounds!.width).toBeCloseTo(navigationBounds!.x + navigationBounds!.width, 0);
    await page.screenshot({path:test.info().outputPath(theme + '-mega-menu.png')});
    await page.getByRole('button',{name:'Exit preview'}).click();
    await page.getByRole('button',{name:'mobile viewport'}).click();
    await page.getByRole('button',{name:'Preview page'}).click();
    await frame.getByRole('button',{name:'Menu',exact:true}).click();
    await expect(frame.getByRole('dialog')).toBeVisible();
    const mobileMenu = frame.locator('.mega > details > ul');
    if (!(await frame.locator('.mega > details').evaluate(el=>(el as HTMLDetailsElement).open))) {
      await frame.locator('summary').filter({hasText:'Explore'}).click();
    }
    await expect(mobileMenu).toBeVisible();
    expect(await mobileMenu.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
    await frame.getByRole('button',{name:'Close menu',exact:true}).click();
    await expect(frame.getByRole('dialog')).not.toBeVisible();
    await page.getByRole('button',{name:'Exit preview'}).click();
    await page.getByRole('button',{name:'Save draft'}).click();
    await expect.poll(async()=>JSON.stringify((await(await page.request.get(themeApi)).json()).data.draft.parts.header)).toContain('Explore');
  }
});

