import { z } from 'zod';

const color = z.string().regex(/^#[\da-f]{6}(?:[\da-f]{2})?$/i);
export const gradientSchema = z.object({
  type: z.enum(['linear','radial','conic']), angle: z.number().min(0).max(360),
  position: z.enum(['center','top','bottom','left','right','left top','right top','left bottom','right bottom']),
  repeat: z.boolean(), length: z.number().min(1).max(200), aboveImage: z.boolean(),
  stops: z.array(z.object({color,position:z.number().min(0).max(100)}).strict()).min(2).max(12),
}).strict();
export type BackgroundGradient=z.infer<typeof gradientSchema>;
export const defaultGradient:BackgroundGradient={type:'linear',angle:180,position:'center',repeat:false,length:100,aboveImage:true,stops:[{color:'#315bc5',position:0},{color:'#29bfa6',position:100}]};
export function gradientCss(value:BackgroundGradient) {
  const head=value.type==='linear'?value.angle+'deg':value.type==='radial'?'circle at '+value.position:'from '+value.angle+'deg at '+value.position;
  const stops=[...value.stops].sort((a,b)=>a.position-b.position).map(stop=>`${stop.color} ${Math.round(stop.position*value.length)/100}%`);
  return `${value.repeat?'repeating-':''}${value.type}-gradient(${head}, ${stops.join(', ')})`;
}
export function parseGradient(css:string):BackgroundGradient|null {
  const match=css.trim().match(/^(repeating-)?(linear|radial|conic)-gradient\((.*)\)$/i);
  if(!match)return null;
  const parts:string[]=[];let start=0,depth=0;
  for(let i=0;i<match[3].length;i++) {
    if(match[3][i]==='(')depth++;
    if(match[3][i]===')')depth--;
    if(match[3][i]===','&&depth===0){parts.push(match[3].slice(start,i).trim());start=i+1;}
  }
  parts.push(match[3].slice(start).trim());
  let angle=180,position='center';
  if(/^\d+(?:\.\d+)?deg$/.test(parts[0]))angle=parseFloat(parts.shift()!);
  else if(/^to (top|right|bottom|left)$/.test(parts[0]))angle=({top:0,right:90,bottom:180,left:270} as Record<string,number>)[parts.shift()!.slice(3)];
  else if(/^(circle|ellipse)( at )?/.test(parts[0]))position=parts.shift()!.replace(/^(circle|ellipse)( at )?/,'')||'center';
  else if(/^from /.test(parts[0])){
    const head=parts.shift()!.match(/^from (\d+(?:\.\d+)?)deg(?: at (.*))?$/);if(!head)return null;
    angle=Number(head[1]);position=head[2]||'center';
  }
  const stops=[];
  for(const [index,part] of parts.entries()) {
    const stop=part.match(/^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\)|transparent)(?:\s+(\d+(?:\.\d+)?)%)?$/i);
    if(!stop)return null;
    let shade=stop[1];
    if(/^#[\da-f]{3,4}$/i.test(shade))shade='#'+[...shade.slice(1)].map(c=>c+c).join('');
    if(shade==='transparent')shade='#00000000';
    if(shade.startsWith('rgb')) {
      const values=shade.match(/[\d.]+%?/g)!;
      if(values.length<3||values.length>4)return null;
      shade='#'+values.map((v,i)=>Math.round(Number(v.replace('%',''))*(i===3||v.endsWith('%')?255:1)/(v.endsWith('%')?100:1)).toString(16).padStart(2,'0')).join('');
    }
    stops.push({color:shade,position:stop[2]===undefined?index*100/(parts.length-1):Number(stop[2])});
  }
  const result=gradientSchema.safeParse({...defaultGradient,type:match[2].toLowerCase(),repeat:!!match[1],angle,position,stops});
  return result.success?result.data:null;
}

export const maskShapes={
  blob:{label:'Layer Blob',path:'M0 0H34C62 0 39 27 68 35C98 42 85 64 68 68C39 73 61 100 26 100H0Z M76 8C88 8 87 22 77 23C65 24 65 9 76 8Z M90 67C98 61 104 79 94 83C83 88 81 73 90 67Z'},
  wave:{label:'Wave',path:'M0 0H100V55C70 12 30 98 0 55Z'},
  arc:{label:'Arc',path:'M0 0H100V100C30 100 0 70 0 0Z'},
  diagonal:{label:'Diagonal',path:'M0 0H100L0 100Z'},
  chevron:{label:'Chevron',path:'M0 0H40L80 50L40 100H0L40 50Z'},
  steps:{label:'Steps',path:'M0 0H25V25H50V50H75V75H100V100H0Z'},
  circle:{label:'Circle',path:'M100 50A50 50 0 1 1 0 50A50 50 0 1 1 100 50Z'},
  oval:{label:'Oval',path:'M95 50A45 24 0 1 1 5 50A45 24 0 1 1 95 50Z'},
  triangle:{label:'Triangle',path:'M50 0L100 100H0Z'},
  hexagon:{label:'Hexagon',path:'M25 5H75L100 50L75 95H25L0 50Z'},
  stripes:{label:'Diagonal Stripes',path:'M0 0H15L0 15Z M30 0H45L0 45V30Z M60 0H75L0 75V60Z M90 0H100V5L5 100H0V90Z M100 20V35L35 100H20Z M100 50V65L65 100H50Z M100 80V95L95 100H80Z'},
  corner:{label:'Rounded Corner',path:'M0 0H100C45 0 0 45 0 100Z'},
} as const;
export const backgroundMaskSchema=z.object({
  shape:z.enum(Object.keys(maskShapes) as [keyof typeof maskShapes,...(keyof typeof maskShapes)[]]),
  color, opacity:z.number().min(0).max(1), flipX:z.boolean(),flipY:z.boolean(),rotate:z.number().min(0).max(270).multipleOf(90),invert:z.boolean(),
  aspect:z.enum(['landscape','square','portrait']),size:z.enum(['stretch','cover','contain']),
  blend:z.enum(['normal','multiply','screen','overlay','darken','lighten','difference','exclusion','hue','saturation','color','luminosity']),
}).strict();
export type BackgroundMask=z.infer<typeof backgroundMaskSchema>;
export const defaultMask:BackgroundMask={shape:'blob',color:'#ffffff',opacity:1,flipX:false,flipY:false,rotate:0,invert:false,aspect:'landscape',size:'stretch',blend:'normal'};
export function maskImage(mask:BackgroundMask) {
  const ratio=mask.aspect==='landscape'?'1 .625':mask.aspect==='portrait'?'.625 1':'1 1';
  const path=maskShapes[mask.shape].path;
  const shape=`<g transform="translate(50 50) rotate(${mask.rotate}) scale(${mask.flipX?-1:1} ${mask.flipY?-1:1}) translate(-50 -50)"><path fill="${mask.invert?'black':'white'}" fill-rule="evenodd" d="${path}" transform="translate(50 50) scale(${ratio}) translate(-50 -50)"/></g>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${mask.invert?`<defs><mask id="m"><rect width="100" height="100" fill="white"/>${shape}</mask></defs><rect width="100" height="100" fill="white" mask="url(#m)"/>`:shape}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
export function maskCss(selectors:string,mask:BackgroundMask|null) {
  const pseudo=selectors.split(/,(?![^()]*\))/).map(s=>s+'::before').join(',');
  if(!mask)return `${pseudo}{content:none}`;
  const image=maskImage(mask),size=mask.size==='stretch'?'100% 100%':mask.size;
  return `${selectors}{position:relative;isolation:isolate}${pseudo}{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;background-color:${mask.color};opacity:${mask.opacity};mix-blend-mode:${mask.blend};-webkit-mask-image:${image};mask-image:${image};-webkit-mask-size:${size};mask-size:${size};-webkit-mask-position:center;mask-position:center;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}`;
}
