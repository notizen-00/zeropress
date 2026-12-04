import { z } from 'zod';

const motion = z.tuple([z.number(), z.number(), z.number()]).refine(values => values.every(n => Math.abs(n) <= 10000));
const effectKeys = ['vertical','horizontal','fade','scale','rotate','blur'] as const;
const percent = z.number().min(0).max(100);
const timeline = z.tuple([percent,percent,percent,percent]).refine(values =>
  values[0] < values[1] && values[1] <= values[2] && values[2] < values[3]);
export const advancedSchema = z.object({
  hidden: z.array(z.enum(['phone','tablet','desktop'])).max(3).optional(),
  overflowX: z.enum(['visible','hidden','scroll','auto']).optional(),
  overflowY: z.enum(['visible','hidden','scroll','auto']).optional(),
  position: z.enum(['relative','absolute','fixed']).optional(),
  origin: z.enum(['top left','top center','top right','center left','center center','center right','bottom left','bottom center','bottom right']).optional(),
  x: z.number().min(-10000).max(10000).optional(), y: z.number().min(-10000).max(10000).optional(),
  zIndex: z.number().int().min(-99999).max(99999).optional(),
  sticky: z.enum(['top','bottom','both']).optional(),
  stickyTop: z.number().min(-10000).max(10000).optional(), stickyBottom: z.number().min(-10000).max(10000).optional(),
  trigger: z.enum(['top','middle','bottom']).optional(),
  timeline: z.partialRecord(z.enum(effectKeys),timeline).optional(),
  vertical: motion.optional(), horizontal: motion.optional(), fade: motion.optional(),
  scale: motion.optional(), rotate: motion.optional(), blur: motion.optional(),
}).strict();
export type Advanced = z.infer<typeof advancedSchema>;
export function advancedCss(root:string, a:Advanced) {
  const style:string[]=[];
  if(a.overflowX)style.push('overflow-x:'+a.overflowX);
  if(a.overflowY)style.push('overflow-y:'+a.overflowY);
  if(a.zIndex!==undefined)style.push('z-index:'+a.zIndex);
  if(a.sticky){
    style.push('position:sticky');
    if(a.sticky!=='bottom')style.push('top:'+(a.stickyTop??0)+'px');
    if(a.sticky!=='top')style.push('bottom:'+(a.stickyBottom??0)+'px');
  }else if(a.position){
    const [v,h]=(a.origin||'top left').split(' ');
    style.push('position:'+a.position);
    style.push((h==='right'?'right':'left')+':'+(h==='center'?'calc(50% + '+(a.x??0)+'px)':(a.x??0)+'px'));
    style.push((v==='bottom'?'bottom':'top')+':'+(v==='center'?'calc(50% + '+(a.y??0)+'px)':(a.y??0)+'px'));
    if(h==='center'||v==='center')style.push('translate:'+(h==='center'?'-50%':'0')+' '+(v==='center'?'-50%':'0'));
  }
  let css=style.length?root+'{'+style.join(';')+'}':'';
  const devices={phone:'(max-width:767px)',tablet:'(min-width:768px) and (max-width:1023px)',desktop:'(min-width:1024px)'};
  for(const d of a.hidden||[])css+='@media '+devices[d]+'{html:not([data-zpb-editing]) '+root+'{display:none!important}html[data-zpb-editing] '+root+'{opacity:.5!important}}';
  if(a.vertical||a.horizontal||a.fade||a.scale||a.rotate||a.blur){
    const name=root.split('.').pop()+'-scroll';
    const stops = (key:typeof effectKeys[number]) => a.timeline?.[key] ?? [0,50,50,100];
    const times = [...new Set([0,100,...effectKeys.filter(key => a[key]).flatMap(stops)])].sort((x,y)=>x-y);
    const frames=times.map(time=>{
      function at(key:typeof effectKeys[number]){
        const [first,mid,last]=a[key]!;
        const [start,hold,release,end]=stops(key);
        if(time<=start)return first;
        if(time<hold)return first+(mid-first)*(time-start)/(hold-start);
        if(time<=release)return mid;
        if(time<end)return mid+(last-mid)*(time-release)/(end-release);
        return last;
      }
      const props:string[]=[];
      const transforms=[
        a.vertical && 'translateY('+at('vertical')+'vh)',
        a.horizontal && 'translateX('+at('horizontal')+'vw)',
        a.scale && 'scale('+at('scale')/100+')',
        a.rotate && 'rotate('+at('rotate')+'deg)',
      ].filter(Boolean);
      if(transforms.length)props.push('transform:'+transforms.join(' '));
      if(a.fade)props.push('opacity:'+at('fade')/100);
      if(a.blur)props.push('filter:blur('+Math.max(0,at('blur'))+'px)');
      return time+'%{'+props.join(';')+'}';
    }).join('');
    const range=a.trigger==='top'?'entry 0% exit 0%':a.trigger==='bottom'?'entry 100% exit 100%':'entry 50% exit 50%';
    css+='@supports (animation-timeline:view()){@media(prefers-reduced-motion:no-preference){@keyframes '+name+'{'+frames+'}'+root+'{animation:'+name+' 1s linear both;animation-timeline:view();animation-range:'+range+'}}';
  }
  return css;
}
