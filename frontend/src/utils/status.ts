import type { AppointmentStatus } from '../api/types';

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: 'Agendado',
  completed: 'Concluído',
  canceled: 'Cancelado',
};
