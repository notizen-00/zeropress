import { Controller, Get, Put, Body, Req, UseGuards, UseFilters } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, requireRole, type Request } from './auth';
import { db } from './db';
import { ThemeErrors, input, success } from './theme-controller';
import { redirectRule, redirectSettings, saveRedirects } from './redirects';
import { assertSiteWritable } from './publication';
import { queueRelease } from './publishing';
@Controller('api/v1/redirects')
@UseGuards(AuthGuard)
@UseFilters(ThemeErrors)
export class RedirectController {
  @Get() get(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return success(redirectSettings());
  }
  @Put() save(@Req() req: Request, @Body() raw: unknown) {
    requireRole(req.user, 'administrator');
    const value = input(
      z
        .object({ revision: z.number().int().positive(), items: z.array(redirectRule).max(500) })
        .strict(),
      raw,
    );
    return db.transaction(() => {
      assertSiteWritable();
      const saved = saveRedirects(value.items, value.revision, req.user.id);
      const jobId = queueRelease('Redirects updated');
      return success({ ...saved, jobId });
    });
  }
}
