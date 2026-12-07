import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
  UseFilters,
  HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { AuthGuard, requireRole, type Request } from './auth';
import {
  aiThemeContext,
  queueGeneration,
  generationInput,
  inlineTargetSchema,
  prepareInlineGeneration,
} from './ai-service';
import { getProvider, generatePage } from './ai';
import { success, input, ThemeErrors } from './theme-controller';
import { z } from 'zod';
import { compileMarkup } from './ai-markup';
@Controller('api/v1/ai')
@UseGuards(AuthGuard)
@UseFilters(ThemeErrors)
export class AIController {
  @Post('compile/css')
  async css(@Body() raw:unknown, @Req() req:Request) {
    requireRole(req.user, 'administrator', 'designer', 'editor', 'author');
    const { css } = input(z.object({css:z.string().max(50000)}).strict(),raw);
    const compiled = await compileMarkup({language:'html',sourceCode:'<div></div>',css});
    return success({scope:compiled.scope,rules:compiled.rules,keyframes:compiled.keyframes});
  }
  @Get('theme-context') context(@Req() req: Request) {
    requireRole(req.user, 'administrator', 'designer', 'editor', 'author');
    return success(aiThemeContext());
  }
  @Get('providers') providers(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    return success(getProvider());
  }
  @Post('providers/test') async test(@Req() req: Request) {
    requireRole(req.user, 'administrator');
    await generatePage(
      'Create a test page titled Connection test, slug connection-test, excerpt Provider connection test, with one Paragraph containing Connection test.',
    );
    return success({ connected: true });
  }
  @Post('selection') selection(@Body() raw: unknown, @Req() req: Request) {
    return success(prepareInlineGeneration(req.user, input(inlineTargetSchema, raw)));
  }
  @Post(['generate/page', 'generate/template', 'generate/pattern', 'modify/block'])
  @HttpCode(202)
  generate(@Body() raw: unknown, @Req() req: Request) {
    const value = input(generationInput, raw),
      action = req.url.split('?')[0];
    if (
      (action.endsWith('/modify/block') && !value.target?.blockId) ||
      (action.endsWith('/generate/pattern') &&
        (value.target?.kind !== 'patterns' || value.target.blockId)) ||
      (action.endsWith('/generate/template') &&
        (!value.target || value.target.kind === 'patterns' || value.target.blockId)) ||
      (action.endsWith('/generate/page') && value.target)
    )
      throw new BadRequestException('Generation target must match the requested action');
    return success(queueGeneration(req.user, value));
  }
}
