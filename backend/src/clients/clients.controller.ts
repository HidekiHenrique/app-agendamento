import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { SetCredentialsDto } from './dto/set-credentials.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  /** GET /clients?search=Maria */
  @Get()
  list(@Query('search') search?: string) {
    return this.clientsService.list(search);
  }

  @Post()
  create(@Body() data: CreateClientDto) {
    return this.clientsService.create(data);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() data: UpdateClientDto) {
    return this.clientsService.update(id, data);
  }

  @Patch(':id/credentials')
  setCredentials(@Param('id', ParseIntPipe) id: number, @Body() data: SetCredentialsDto) {
    return this.clientsService.setCredentials(id, data);
  }
}
