import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fromBlocks,parseBuilder,copyBranch,moveNode,insertBranch,toBlocks,renderBlockCss} from '../packages/shared/src/builder';
import {newCoreBlock,coreBlockSchema} from '../packages/shared/src/theme';
test('builder preserves classic content, stable moves and independent nested clones',()=>{
  const a=newCoreBlock('core/container','section'), b=newCoreBlock('core/paragraph','copy');
  a.children=[b];
  const classic={type:'Paragraph' as const,id:'classic',version:1 as const,props:{text:'Kept'}};
  const d=fromBlocks([classic,a]);
  assert.deepEqual(toBlocks(parseBuilder(d)),[classic,a]);
  const clone=insertBranch(d,copyBranch(d,'section'),null,1);
  assert.notEqual(d.nodes[clone].children[0],'copy');
  moveNode(d,'copy',clone,0);
  assert.equal(d.nodes[clone].children[0],'copy');
  assert.throws(()=>moveNode(d,clone,clone,0));
  assert.throws(()=>moveNode(d,'classic',clone,0));
  const orphan=structuredClone(d);orphan.roots.shift();
  assert.throws(()=>parseBuilder(orphan));
  d.nodes[clone].children.push('copy');assert.throws(()=>parseBuilder(d));
});

test('background video survives serialization and rejects executable or unsupported URLs',()=>{
  const block=newCoreBlock('core/container','video-section');
  block.appearance={scope:'zp-custom-1111111111111111',rules:[],backgroundVideo:'https://example.test/campus.webm'};
  assert.deepEqual(toBlocks(parseBuilder(JSON.parse(JSON.stringify(fromBlocks([block])))))[0].appearance,block.appearance);
  for(const source of ['javascript:alert(1)','https://example.test/video.html','/api/private.mp4']){
    block.appearance.backgroundVideo=source;
    assert.equal(coreBlockSchema.safeParse(block).success,false);
  }
});

test('background images survive copying with their own scope and must use upload filenames',()=>{
  const block=newCoreBlock('core/paragraph','intro');
  block.appearance={scope:'zp-custom-1111111111111111',rules:[{selector:'> :not(style)',declarations:{},backgroundMedia:'/uploads/paper.webp'}]};
  const doc=parseBuilder(fromBlocks([block]));
  const copyId=insertBranch(doc,copyBranch(doc,'intro'),null,1);
  const copy=doc.nodes[copyId].block.appearance!;
  assert.notEqual(copy.scope,block.appearance.scope);
  assert.deepEqual(copy.rules,block.appearance.rules);
  for(const path of ['https://example.test/paper.webp','/uploads/../paper.webp','/uploads/paper.webp?variant=1']){
    copy.rules[0].backgroundMedia=path;
    assert.throws(()=>parseBuilder(doc));
  }
});


test('template edits preserve nested page content and scoped advanced styles across serialization',()=>{
  const section=newCoreBlock('core/container','section');
  section.children=[newCoreBlock('core/post-content','body')];
  section.appearance={scope:'zp-custom-1111111111111111',rules:[],advanced:{hidden:['phone'],position:'fixed',x:12,fade:[0,100,80]}};
  const stored=JSON.parse(JSON.stringify(fromBlocks([section])));
  assert.throws(()=>parseBuilder(stored));
  assert.deepEqual(toBlocks(parseBuilder(stored,true)),[section]);
  const css=renderBlockCss(section.appearance);
  for(const part of ['display:none!important','position:fixed','left:12px','opacity:0.8','animation-timeline:view()'])assert.ok(css.includes(part));
});

test('navigation modules preserve mega-menu media and reject unsafe URLs',()=>{
  const block=newCoreBlock('core/navigation','menu');
  block.props={location:'primary',builder:true,brand:'Atlas',logo:'/uploads/logo.webp',linkStyle:'underline',items:[
    {id:'learn',label:'Learn',url:'/learn/',icon:'★',mega:true,columns:3,children:[
      {id:'design',label:'Design',url:'/design/',image:'/uploads/design.webp',description:'Design courses'},
    ]},
  ]};
  assert.deepEqual(toBlocks(parseBuilder(fromBlocks([block]))),[coreBlockSchema.parse(block)]);
  for(const url of ['javascript:alert(1)','data:image/svg+xml,bad','//external.test']){
    const invalid=structuredClone(block);invalid.props.items[0].children[0].image=url;
    assert.equal(coreBlockSchema.safeParse(invalid).success,false);
  }
});
