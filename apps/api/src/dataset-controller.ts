import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Req,
  Body,
  UseGuards,
  UseFilters,
  BadRequestException,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, type Request } from './auth';
import { success, input, ThemeErrors } from './theme-controller';
import { datasetItem, visibleDatasets, importDataset, setDatasetPolicy } from './dataset-service';
@Controller('api/v1/datasets')
@UseGuards(AuthGuard)
@UseFilters(ThemeErrors)
export class DatasetController {
  @Get() list(@Req() req: Request) {
    return success(visibleDatasets(req.user));
  }
  @Post('upload') async upload(@Req() req: Request) {
    const file = await req.file();
    if (!file) throw new BadRequestException('Choose a dataset');
    return success(await importDataset(await file.toBuffer(), file.filename, req.user));
  }
  @Get(':id/schema') schema(@Param('id') datasetId: string, @Req() req: Request) {
    const item = visibleDatasets(req.user).find((item) => item.id === datasetId);
    if (!item) throw new BadRequestException('Dataset not found');
    return success({
      id: item.id,
      version: item.version,
      columns: item.columns,
      publicColumns: item.publicColumns || item.columns,
      aiColumns: item.aiColumns || [],
      rows: item.rows.length,
    });
  }
  @Get(':id/preview') preview(@Param('id') datasetId: string, @Req() req: Request) {
    const item = visibleDatasets(req.user).find((item) => item.id === datasetId);
    if (!item) throw new BadRequestException('Dataset not found');
    return success({ ...item, rows: item.rows.slice(0, 20) });
  }
  @Post(':id/refresh') async refresh(
    @Param('id') datasetId: string,
    @Query('version') version: string,
    @Req() req: Request,
  ) {
    const file = await req.file();
    if (!file) throw new BadRequestException('Choose the replacement dataset');
    return success(
      await importDataset(
        await file.toBuffer(),
        file.filename,
        req.user,
        datasetId,
        Number(version),
      ),
    );
  }
  @Patch(':id/policy') policy(
    @Param('id') datasetId: string,
    @Body() raw: unknown,
    @Req() req: Request,
  ) {
    const value = input(
      z
        .object({
          version: z.number().int().positive(),
          publicColumns: z.array(z.string()).max(100),
          aiColumns: z.array(z.string()).max(100),
        })
        .strict(),
      raw,
    );
    return success(
      setDatasetPolicy(datasetId, req.user, value.version, value.publicColumns, value.aiColumns),
    );
  }
}
