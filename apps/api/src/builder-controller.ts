import { Body, Controller, Get, Param, Put, Req, UseGuards, ForbiddenException, ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AuthGuard, type Request } from './auth';
import { getContent, saveContent } from './content';
import { canAccessContent, validateContentFields } from './content-types';
import { sqlite, now, log } from './db';
import { assertSiteWritable } from './publication';
import { publishedThemeSnapshot } from './theme-store';
import { visibleDatasets } from './dataset-service';
import { fromBlocks, parseBuilder, toBlocks } from '../../../packages/shared/src/builder';
import { contentSchema, canPublish } from '../../../packages/shared/src/index';

const input = z.object({ revision:z.number().int().nonnegative(), version:z.number().int().positive(), mutation:z.uuid(), title:z.string().trim().min(1).max(200), document:z.unknown(), action:z.enum(['autosave','save','publish','review']) }).strict();
type Row = {revision:number;content_version:number;document:string;title:string;request_hash:string};
const latest = sqlite.prepare('SELECT * FROM builder_revisions WHERE content_id=? ORDER BY revision DESC LIMIT 1');
function page(id:string, req:Request) {
  const item=getContent(id);
  if (!canAccessContent(req.user,item)) throw new ForbiddenException();
  if (item.type!=='page' || item.status==='trash') throw new ConflictException('Open a page outside the trash to edit its layout.');
  return item;
}

@Controller('api/builder/documents')
@UseGuards(AuthGuard)
export class BuilderController {
  @Get(':id') open(@Param('id') id:string,@Req() req:Request) {
    const item=page(id,req), last=latest.get(id) as Row|undefined;
    const current=last?.content_version===item.version ? last : undefined;
    const theme=publishedThemeSnapshot();
    return {item,revision:last?.revision ?? 0, title:current?.title ?? item.title,document:current ? JSON.parse(current.document) : fromBlocks(item.blocks), classicChanged:!!last&&!current,
      themeId:theme.manifest.id, tokens:theme.config.settings,patterns:Object.values(theme.patterns).map(p=>({id:p.id,name:p.name,blocks:p.blocks})),
      datasets:visibleDatasets(req.user).map(d=>({id:d.id,name:d.name,createdAt:d.createdAt,version:d.version,columns:d.publicColumns || [],publicColumns:d.publicColumns || [],rows:[]}))};
  }
  @Get(':id/revisions') history(@Param('id') id:string,@Req() req:Request) {
    page(id,req);
    return sqlite.prepare('SELECT revision,title,action,created_at AS date FROM builder_revisions WHERE content_id=? ORDER BY revision DESC LIMIT 50').all(id);
  }
  @Get(':id/revisions/:revision') revision(@Param('id') id:string,@Param('revision') revision:string,@Req() req:Request) {
    page(id,req);
    const row=sqlite.prepare('SELECT document,title FROM builder_revisions WHERE content_id=? AND revision=?').get(id,Number(revision)) as Row|undefined;
    if(!row) throw new NotFoundException();
    return {document:JSON.parse(row.document),title:row.title};
  }
  @Put(':id') write(@Param('id') id:string,@Body() raw:unknown,@Req() req:Request) {
    const result=input.safeParse(raw);
    if(!result.success) throw new UnprocessableEntityException(result.error.issues);
    const payload=result.data, data=JSON.stringify(payload);
    if(data.length>1000000) throw new UnprocessableEntityException('Layout exceeds 1 MB');
    const signature=createHash('sha256').update(data).digest('hex');
    let doc;
    try { doc=parseBuilder(payload.document); } catch(e) { throw new UnprocessableEntityException(e instanceof Error ? e.message : 'Invalid layout'); }
    const document=JSON.stringify(doc), blocks=toBlocks(doc);
    return sqlite.transaction(() => {
      const item=page(id,req);
      assertSiteWritable();
      const prior=sqlite.prepare('SELECT * FROM builder_revisions WHERE content_id=? AND author_id=? AND mutation=?').get(id,req.user.id,payload.mutation) as Row|undefined;
      if(prior){
        if(prior.request_hash!==signature) throw new ConflictException('Mutation ID was already used');
        return {revision:prior.revision,version:prior.content_version};
      }
      const last=latest.get(id) as Row|undefined;
      if(payload.version!==item.version || payload.revision!==(last?.revision ?? 0))
        throw new ConflictException('This page changed in another editor. Reload the latest revision before saving.');
      const {action,title}=payload;
      if(action==='publish' && !canPublish(req.user)) throw new ForbiddenException();
      const status=action==='publish'?'published':action==='review'?'pending':'draft';
      const parsed=contentSchema.safeParse({...item,title,blocks,status});
      if(!parsed.success) throw new UnprocessableEntityException(parsed.error.issues);
      validateContentFields(parsed.data,req.user);
      let version=item.version;
      if(action==='publish' || action==='review' || (action==='save' && item.status==='draft'))
        version=saveContent(req.user,parsed.data,id).version;
      const revision=payload.revision+1;
      sqlite.prepare('INSERT INTO builder_revisions(content_id,revision,content_version,document,title,author_id,action,mutation,request_hash,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,revision,version,document,title,req.user.id,action,payload.mutation,signature,now());
      sqlite.prepare("DELETE FROM builder_revisions WHERE content_id=? AND action='autosave' AND revision < ?").run(id,revision-50);
      if(action!=='autosave') log(req.user.id,'builder.'+action,id);
      return {revision,version};
    }).immediate();
  }
}

