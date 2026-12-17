import { api } from './client';
import type {
  Appointment,
  AppointmentHistory,
  AppointmentSummary,
  AppointmentStatus,
  AvailableSlots,
  Client,
  PaymentMethod,
  Session,
  TimeBlock,
  Treatment,
} from './types';

type TreatmentInput = { name: string; durationMin: number; price: number };

/** Na edição, null apaga o campo opcional. */
type ClientInput = { name: string; phone?: string | null; email?: string | null; notes?: string | null };

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const authApi = {
  /** Login único: o backend descobre se é administradora ou cliente. */
  login: (email: string, password: string) =>
    api.post<Session>('/auth/login', { email, password }),

  signup: (data: { name: string; email: string; password: string; phone?: string }) =>
    api.post<Session>('/auth/signup', data),
};

export const clientsApi = {
  list: (search?: string) => api.get<Client[]>(`/clients${query({ search })}`),

  create: (data: ClientInput) => api.post<Client>('/clients', data),

  update: (id: number, data: Partial<ClientInput>) => api.patch<Client>(`/clients/${id}`, data),

  setCredentials: (id: number, data: { email: string; password: string }) =>
    api.patch<{ message: string; email: string }>(`/clients/${id}/credentials`, data),
};

export const treatmentsApi = {
  list: () => api.get<Treatment[]>('/treatments'),

  create: (data: TreatmentInput) => api.post<Treatment>('/treatments', data),

  update: (id: number, data: Partial<TreatmentInput>) =>
    api.patch<Treatment>(`/treatments/${id}`, data),

  deactivate: (id: number) => api.delete<Treatment>(`/treatments/${id}`),
};

export const timeBlocksApi = {
  list: (date?: string) => api.get<TimeBlock[]>(`/time-blocks${query({ date })}`),

  create: (data: { startsAt: string; endsAt: string; reason?: string }) =>
    api.post<TimeBlock>('/time-blocks', data),

  remove: (id: number) => api.delete<TimeBlock>(`/time-blocks/${id}`),
};

export const appointmentsApi = {
  // Administradora
  listByDay: (date: string) => api.get<Appointment[]>(`/appointments${query({ date })}`),

  /** Semana/mês: período de até 42 dias. */
  listByRange: (from: string, to: string) =>
    api.get<Appointment[]>(`/appointments${query({ from, to })}`),

  history: (filters: { from?: string; to?: string; status?: AppointmentStatus; clientId?: number; page?: number }) =>
    api.get<AppointmentHistory>(`/appointments/history${query(filters)}`),

  /** Extrato (só concluídos), período de até 366 dias. */
  summary: (from: string, to: string) =>
    api.get<AppointmentSummary>(`/appointments/summary${query({ from, to })}`),

  create: (data: { clientId: number; treatmentId: number; startsAt: string; notes?: string; allowOverlap?: boolean }) =>
    api.post<Appointment>('/appointments', data),

  /** allowOverlap: ao reativar, aceita sobrepor outros atendimentos (encaixe). */
  updateStatus: (id: number, status: Exclude<AppointmentStatus, 'completed'>, allowOverlap?: boolean) =>
    api.patch<Appointment>(`/appointments/${id}/status`, { status, allowOverlap }),

  /** Conclui o atendimento; se já estava concluído, corrige a forma de pagamento. */
  complete: (id: number, paymentMethod: PaymentMethod) =>
    api.patch<Appointment>(`/appointments/${id}/status`, { status: 'completed', paymentMethod }),

  // Cliente
  listMine: () => api.get<Appointment[]>('/appointments/me'),

  createMine: (data: { treatmentId: number; startsAt: string; notes?: string }) =>
    api.post<Appointment>('/appointments/me', data),

  cancelMine: (id: number) => api.patch<Appointment>(`/appointments/me/${id}/cancel`, {}),

  // Disponibilidade
  getAvailableSlots: (treatmentId: number, date: string) =>
    api.get<AvailableSlots>(`/appointments/available-slots${query({ treatmentId, date })}`),
};
