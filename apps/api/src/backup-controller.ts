import { Controller, Get, Req, Res, UseGuards, UseFilters } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AuthGuard, requireRole, type Request } from './auth';
import { ThemeErrors } from './theme-controller';
import { createSiteBackup } from './backup';
import { log } from './db';
@Controller('api/v1/tools')
@UseGuards(AuthGuard)
@UseFilters(ThemeErrors)
export class BackupController {
  @Get('backup') async backup(@Req() req: Request, @Res() reply: FastifyReply) {
    requireRole(req.user, 'administrator');
    const archive = await createSiteBackup();
    log(req.user.id, 'backup.full.created', 'Portable site backup');
    reply
      .type('application/zip')
      .header('Cache-Control', 'no-store')
      .header('Content-Disposition', `attachment; filename="zeropress-backup-${Date.now()}.zip"`)
      .send(archive);
  }
}
