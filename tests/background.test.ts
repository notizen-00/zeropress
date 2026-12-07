import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultGradient,defaultMask,gradientCss,parseGradient,maskImage,maskShapes,backgroundMaskSchema,gradientSchema} from '../packages/shared/src/background';
import {newCoreBlock,coreBlockSchema} from '../packages/shared/src/theme';
import {fromBlocks,parseBuilder,toBlocks,copyBranch,insertBranch,renderBlockCss} from '../packages/shared/src/builder';

test('gradient controls serialize common CSS and retain unsupported CSS for manual editing',()=>{
  assert.deepEqual(parseGradient(gradientCss(defaultGradient)),defaultGradient);
  for(const type of ['linear','radial','conic'] as const) {
    const value={...defaultGradient,type,repeat:true,position:type==='linear'?'center' as const:'right top' as const};
    assert.deepEqual(parseGradient(gradientCss(value)),value);
  }
  assert.equal(gradientCss({...defaultGradient,length:40}).includes('#29bfa6 40%'),true);
  assert.equal(parseGradient('linear-gradient(to right, #abc, rgba(255, 0, 0, 50%))')?.stops[1].color,'#ff000080');
  for(const css of ['url(https://example.test/image.png)','linear-gradient(var(--angle), red, blue)','linear-gradient(180deg, #12345, #123456)'])assert.equal(parseGradient(css),null);
  assert.equal(gradientSchema.safeParse({...defaultGradient,stops:[{color:'red; color:blue',position:0}]}).success,false);
  assert.equal(gradientSchema.safeParse({...defaultGradient,length:0}).success,false);
});

test('background masks and gradient/image layers survive layout transfer and are scoped',()=>{
  const block=newCoreBlock('core/hero','background');
  block.children=[newCoreBlock('core/paragraph','extra')];
  block.appearance={scope:'zp-custom-1111111111111111',rules:[
    {selector:'> .zp-dynamic-hero',declarations:{'background-image':gradientCss(defaultGradient),'background-size':'contain','background-position':'left top'},backgroundMedia:'/uploads/campus.webp',gradient:defaultGradient,backgroundMask:{...defaultMask,opacity:.3,flipX:true,rotate:90,invert:true}},
    {selector:'> .zp-dynamic-hero',declarations:{},backgroundMask:null,conditions:[{type:'media',query:'(max-width: 767px)'}]},
  ]};
  const doc=parseBuilder(JSON.parse(JSON.stringify(fromBlocks([block]))));
  assert.deepEqual(toBlocks(doc),[block]);
  const cloned=insertBranch(doc,copyBranch(doc,block.id),null,1);
  assert.notEqual(doc.nodes[cloned].block.appearance?.scope,block.appearance.scope);
  assert.deepEqual(doc.nodes[cloned].block.appearance?.rules,block.appearance.rules);
  let css=renderBlockCss(block.appearance);
  assert.ok(css.includes('background-image:linear-gradient(180deg, #315bc5 0%, #29bfa6 100%), url("/uploads/campus.webp")!important'));
  assert.ok(css.includes('background-size:contain!important'));
  assert.ok(css.includes('.zp-node.zp-custom-1111111111111111 > .zp-dynamic-hero::before'));
  assert.ok(css.includes('@media (max-width: 767px){.zp-node.zp-custom-1111111111111111 > .zp-dynamic-hero'));
  assert.ok(css.includes('content:none'));
  assert.ok(css.includes('pointer-events:none'));
  block.appearance.rules[0].gradient={...defaultGradient,aboveImage:false};
  css=renderBlockCss(block.appearance);
  assert.ok(css.includes('background-image:url("/uploads/campus.webp"), linear-gradient'));
  for(const shape of Object.keys(maskShapes))assert.ok(maskImage({...defaultMask,shape:shape as keyof typeof maskShapes}).startsWith('url("data:image/svg+xml,'));
  assert.ok(decodeURIComponent(maskImage({...defaultMask,invert:true})).includes('mask="url(#m)"'));
  for(const value of [{shape:'javascript:alert(1)'},{color:'red;display:none'},{opacity:3},{rotate:45},{blend:'url(evil)'}]) {
    assert.equal(backgroundMaskSchema.safeParse({...defaultMask,...value}).success,false);
    const invalid=structuredClone(block);invalid.appearance!.rules[0].backgroundMask={...defaultMask,...value} as any;
    assert.equal(coreBlockSchema.safeParse(invalid).success,false);
  }
});
