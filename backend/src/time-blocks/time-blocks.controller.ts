import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { TimeBlocksService } from './time-blocks.service';
import { CreateTimeBlockDto } from './dto/create-time-block.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('time-blocks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class TimeBlocksController {
  constructor(private readonly timeBlocksService: TimeBlocksService) {}

  /** GET /time-blocks?date=2026-12-11 */
  @Get()
  list(@Query('date') date?: string) {
    return this.timeBlocksService.list(date);
  }

  @Post()
  create(@Body() data: CreateTimeBlockDto) {
    return this.timeBlocksService.create(data);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.timeBlocksService.remove(id);
  }
}
