import type { CoreBlock, ThemeBundle } from '../../../packages/theme-sdk/src/contracts';

function block(id:string,type:CoreBlock['type'],props:CoreBlock['props']={},children?:CoreBlock[],className?:string):CoreBlock {
  return {id,type,version:1,props,...(children?{children}:{}),...(className?{className}:{})};
}

export function configureMaterialYou(bundle:ThemeBundle) {
  const admin=process.env.ADMIN_ORIGIN||'http://localhost:5173';
  Object.assign(bundle.config.settings.colors,{
    primary:'#7044ce',secondary:'#60536d',background:'#fbf8ff',foreground:'#230c3e',muted:'#eee3fc',border:'#e5d9f3',
  });
  bundle.config.settings.typography.fontFamily={body:'MaterialInter, sans-serif',heading:'MaterialInter, sans-serif'};
  bundle.manifest.screenshot='assets/images/preview.webp';
  bundle.assets=['assets/images/builder.webp','assets/fonts/inter.woff2',bundle.manifest.screenshot];
  bundle.css='@font-face{font-family:MaterialInter;src:url("assets/fonts/inter.woff2") format("woff2");font-style:normal;font-weight:100 900;font-display:swap}';
  bundle.variations={};
  bundle.parts.header.blocks=[block('material-header','core/header',{},[
    block('brand','core/button',{label:'zeropress',href:'/'},undefined,'my-brand'),
    block('primary','core/navigation',{builder:true,responsive:true,location:'primary',textColor:'#230c3e',activeColor:'#7044ce',fontSize:14,gap:24,items:[
      {id:'features-link',label:'Features',url:'/#features'},
      {id:'how-link',label:'How it works',url:'/#how-it-works'},
      {id:'themes-link',label:'Themes',url:'/#themes'},
    ]}),
    block('header-actions','core/row',{},[
      block('sign-in','core/button',{label:'Masuk',href:admin},undefined,'my-button my-soft'),
      block('get-started','core/button',{label:'Mulai sekarang',href:admin},undefined,'my-button'),
    ],'my-header-actions'),
  ])];
  const benefits=[
    ['intuitive','↖','Intuitive by design','Bangun website dengan cara yang mudah, cepat, dan menyenangkan, langsung dari visual builder.','my-pink'],
    ['freedom','▱','Room to create','Kebebasan penuh untuk mengatur layout, konten, dan gaya visual sesuai kebutuhan Anda.','my-mint'],
    ['growth','↗','Ready to grow','Website yang siap berkembang bersama ide, audiens, dan bisnis Anda di masa depan.','my-yellow'],
  ];
  const features=[
    ['visual','▰','Visual Builder','Atur layout, konten, dan gaya visual secara langsung dengan editor drag-and-drop yang responsif dan intuitif.'],
    ['themes','◫','Flexible Themes','Pilih tema siap pakai atau kustomisasi sesuai brand Anda, dengan dukungan Material You yang modern dan adaptif.'],
    ['blocks','▦','Reusable Blocks','Gunakan kembali section, komponen, atau layout favorit untuk membangun lebih cepat dan konsisten.'],
  ];
  bundle.templates['front-page'].blocks=[
    block('header-part','core/template-part',{slug:'header'}),
    block('hero','core/columns',{columns:2},[
      block('hero-copy','core/group',{},[
        block('eyebrow','core/paragraph',{content:'THE CREATIVE WEBSITE BUILDER'},undefined,'my-eyebrow'),
        block('hero-heading','core/heading',{level:1,content:'Build your ideas. Make them'},undefined,'my-headline'),
        block('hero-emphasis','core/paragraph',{content:'beautiful.'},undefined,'my-emphasis'),
        block('hero-description','core/paragraph',{content:'ZeroPress adalah website builder modern untuk membuat website yang cepat, indah, dan sepenuhnya milik Anda. Nikmati kebebasan desain yang sesungguhnya.'},undefined,'my-hero-description'),
        block('hero-actions','core/row',{},[
          block('start-building','core/button',{label:'Mulai membangun  →',href:admin},undefined,'my-button my-primary-action'),
          block('explore','core/button',{label:'Jelajahi fitur',href:'/#features'},undefined,'my-text-link'),
        ],'my-hero-actions'),
        block('hero-note','core/paragraph',{content:'Satu ruang untuk ide, desain, dan website yang sepenuhnya milik Anda.'},undefined,'my-note'),
      ],'my-hero-copy'),
      block('hero-art','core/image',{src:'asset:assets/images/builder.webp',alt:'Ilustrasi editor ZeroPress dengan kanvas website Studio dan kontrol desain.',width:1400,height:1050,priority:true},undefined,'my-art'),
    ],'my-hero'),
    block('manifesto','core/paragraph',{content:'DESIGN WITH INTENTION    ✣    BUILD WITH FREEDOM    ✣    PUBLISH WITH CONFIDENCE'},undefined,'my-ribbon'),
    block('how-it-works','core/group',{},[
      block('benefits-heading','core/heading',{level:2,content:'Your website should feel like you.'},undefined,'my-section-heading'),
      block('benefits-description','core/paragraph',{content:'Bukan sekadar template, tapi ruang kreatif untuk mewujudkan ide, brand, atau proyek Anda dengan cara yang lebih personal dan fleksibel.'},undefined,'my-section-description'),
      block('benefits-grid','core/grid',{columns:3},benefits.map(([id,icon,title,description,color])=>block(id,'core/group',{},[
        block(id+'-icon','core/paragraph',{content:icon},undefined,'my-card-icon'),
        block(id+'-heading','core/heading',{level:3,content:title}),
        block(id+'-description','core/paragraph',{content:description}),
      ],'my-benefit '+color)),'my-benefits'),
    ],'my-benefits-section'),
    block('features','core/group',{},[
      block('features-heading','core/heading',{level:2,content:'Everything you need. Nothing you don’t.'},undefined,'my-section-heading'),
      block('features-description','core/paragraph',{content:'Fitur esensial yang fokus pada hal penting: membangun website yang indah, cepat, dan mudah dikelola.'},undefined,'my-section-description'),
      block('themes','core/grid',{columns:3},features.map(([id,icon,title,description])=>block('feature-'+id,'core/group',{},[
        block('feature-'+id+'-icon','core/paragraph',{content:icon},undefined,'my-feature-icon'),
        block('feature-'+id+'-heading','core/heading',{level:3,content:title}),
        block('feature-'+id+'-description','core/paragraph',{content:description}),
      ],'my-feature my-feature-'+id)),'my-features'),
      block('theme-action','core/button',{label:'Mulai dengan ide Anda',href:admin},undefined,'my-button my-bottom-action'),
    ],'my-features-section'),
    block('footer-part','core/template-part',{slug:'footer'}),
  ];
  bundle.parts.footer.blocks=[block('material-footer','core/footer',{},[
    block('footer-brand','core/button',{label:'zeropress',href:'/'},undefined,'my-brand'),
    block('footer-note','core/paragraph',{content:'Your canvas. Your rules.'}),
    block('footer-link','core/button',{label:'Kembali ke atas',href:'/#hero'},undefined,'my-text-link'),
  ])];
  bundle.patterns['material-benefits']={id:'material-benefits',name:'Material You cards',type:'pattern',synced:false,locked:false,blocks:structuredClone(bundle.templates['front-page'].blocks[3].children||[])};
}
