import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { TreatmentsService } from './treatments.service';
import { CreateTreatmentDto } from './dto/create-treatment.dto';
import { UpdateTreatmentDto } from './dto/update-treatment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('treatments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TreatmentsController {
  constructor(private readonly treatmentsService: TreatmentsService) {}

  /** Qualquer usuário logado: clientes precisam da lista para agendar. */
  @Get()
  listActive() {
    return this.treatmentsService.listActive();
  }

  @Post()
  @Roles('admin')
  create(@Body() data: CreateTreatmentDto) {
    return this.treatmentsService.create(data);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseIntPipe) id: number, @Body() data: UpdateTreatmentDto) {
    return this.treatmentsService.update(id, data);
  }

  @Delete(':id')
  @Roles('admin')
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.treatmentsService.deactivate(id);
  }
}
