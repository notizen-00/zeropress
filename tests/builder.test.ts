import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fromBlocks,parseBuilder,copyBranch,moveNode,insertBranch,toBlocks,renderBlockCss} from '../packages/shared/src/builder';
import {newCoreBlock,coreBlockSchema} from '../packages/shared/src/theme';
import {blockSchema} from '../packages/shared/src/index';

test('Hero content, children and responsive design survive layout import and copying',()=>{
  const hero=newCoreBlock('core/hero','hero');
  hero.props={...hero.props,subtitle:'A new chapter',logo:'/uploads/logo.webp',logoAlt:'Studio',image:'/uploads/hero.webp',imageAlt:'Our studio',secondaryLabel:'Learn more',secondaryHref:'#features',showScrollIcon:true,
    body:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Create your next idea',marks:[{type:'bold'}]}]}]}};
  hero.style={width:'100%'};
  hero.children=[newCoreBlock('core/paragraph','extra')];
  hero.appearance={scope:'zp-custom-1111111111111111',rules:[
    {selector:'> .zp-dynamic-hero',declarations:{width:'100%','min-height':'100svh',display:'grid','grid-template-columns':'1fr 1fr'}},
    {selector:'.zp-hero-title',declarations:{'font-size':'48px'}},
    {selector:'.zp-hero-title',declarations:{'font-size':'28px'},conditions:[{type:'media',query:'(max-width: 767px)'}]},
  ]};
  const doc=parseBuilder(JSON.parse(JSON.stringify(fromBlocks([hero]))));
  assert.deepEqual(toBlocks(doc),[hero]);
  const clone=insertBranch(doc,copyBranch(doc,'hero'),null,1);
  assert.deepEqual(doc.nodes[clone].block.props,hero.props);
  assert.notEqual(doc.nodes[clone].children[0],'extra');
  assert.notEqual(doc.nodes[clone].block.appearance?.scope,hero.appearance.scope);
  assert.ok(renderBlockCss(hero.appearance).includes('min-height:100svh'));
  for(const field of ['secondaryHref','logo','image','scrollTarget']) {
    const invalid=structuredClone(hero);invalid.props[field]='javascript:alert(1)';
    assert.equal(coreBlockSchema.safeParse(invalid).success,false);
  }
  for(const body of [{type:'doc',content:[{type:'script'}]},{type:'doc',content:[{type:'image',attrs:{src:'javascript:alert(1)',alt:''}}]}]) {
    assert.equal(coreBlockSchema.safeParse({...hero,props:{...hero.props,body}}).success,false);
  }
  const classic={id:'classic-hero',type:'Hero',version:1,props:{title:'Existing Hero',description:'Existing copy',label:'Contact',url:'/contact/'}};
  assert.deepEqual(blockSchema.parse(classic),classic);
  assert.equal(blockSchema.safeParse({...classic,props:{...classic.props,body:hero.props.body,subtitle:'New subtitle'}}).success,true);
});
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
