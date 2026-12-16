import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto, CreateOwnAppointmentDto } from './dto/create-appointment.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { HistoryQueryDto } from './dto/history-query.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthUser, CurrentUser } from '../auth/auth-user';

@Controller('appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  // ---- Cliente: só enxerga e mexe nos próprios agendamentos (id vem do token)

  /** GET /appointments/me */
  @Get('me')
  @Roles('client')
  listMine(@CurrentUser() user: AuthUser) {
    return this.appointmentsService.listByClient(user.clientId!);
  }

  /** POST /appointments/me */
  @Post('me')
  @Roles('client')
  createMine(@CurrentUser() user: AuthUser, @Body() data: CreateOwnAppointmentDto) {
    return this.appointmentsService.createByClient(user.clientId!, data);
  }

  /** PATCH /appointments/me/:id/cancel */
  @Patch('me/:id/cancel')
  @Roles('client')
  cancelMine(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.appointmentsService.cancelByClient(id, user.clientId!);
  }

  // ---- Qualquer usuário logado

  /** GET /appointments/available-slots?treatmentId=1&date=2026-09-26 */
  @Get('available-slots')
  getAvailableSlots(@Query('treatmentId', ParseIntPipe) treatmentId: number, @Query('date') date: string) {
    return this.appointmentsService.getAvailableSlots(treatmentId, date);
  }

  // ---- Administradora

  /**
   * GET /appointments?date=2026-09-26 (um dia)
   * GET /appointments?from=2026-09-01&to=2026-09-30 (semana/mês, até 42 dias)
   */
  @Get()
  @Roles('admin')
  list(@Query('date') date?: string, @Query('from') from?: string, @Query('to') to?: string) {
    if (from || to) {
      return this.appointmentsService.listByRange(from!, to!);
    }
    return this.appointmentsService.listByDay(date!);
  }

  /** GET /appointments/history?from=&to=&status=&clientId=&page= (todos opcionais) */
  @Get('history')
  @Roles('admin')
  history(@Query() query: HistoryQueryDto) {
    return this.appointmentsService.history(query);
  }

  /** GET /appointments/summary?from=2026-09-01&to=2026-09-30 (extrato, só concluídos) */
  @Get('summary')
  @Roles('admin')
  summary(@Query('from') from: string, @Query('to') to: string) {
    return this.appointmentsService.summary(from, to);
  }

  @Post()
  @Roles('admin')
  create(@Body() data: CreateAppointmentDto) {
    return this.appointmentsService.createByAdmin(data);
  }

  /** PATCH /appointments/:id/status  { status: "completed", paymentMethod: "pix" } */
  @Patch(':id/status')
  @Roles('admin')
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() data: UpdateStatusDto) {
    return this.appointmentsService.updateStatus(id, data);
  }
}
