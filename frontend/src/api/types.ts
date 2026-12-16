export type Role = 'admin' | 'client';

export interface User {
  id?: number;
  name?: string;
  email: string;
  role: Role;
}

export interface Session {
  accessToken: string;
  user: User;
}

export interface Client {
  id: number;
  name: string;
  email?: string | null;
  phone: string | null;
  notes: string | null;
  hasLogin?: boolean;
}

export interface Treatment {
  id: number;
  name: string;
  durationMin: number;
  price: string; // Decimal: vem como texto (ex: "150.5") para não perder precisão
  active: boolean;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'canceled';

export type PaymentMethod = 'debit_card' | 'credit_card' | 'pix' | 'cash';

export interface Appointment {
  id: number;
  clientId: number;
  treatmentId: number;
  startsAt: string; // ISO string em UTC, como vem do backend
  chargedPrice: string; // preço no momento em que foi agendado (Decimal, como texto)
  durationMin: number; // duração no momento em que foi agendado
  status: AppointmentStatus;
  paymentMethod: PaymentMethod | null; // só nos concluídos; null nos concluídos antes de existir o campo
  notes: string | null;
  client?: Client;
  treatment: Treatment;
}

export interface TimeBlock {
  id: number;
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdAt: string;
}

export interface AvailableSlots {
  date: string;
  treatmentId: number;
  durationMin: number;
  slots: string[];
}

export interface AppointmentHistory {
  items: Appointment[];
  total: number;
  page: number;
  pageSize: number;
}

/** Extrato: só atendimentos concluídos. Valores em texto ("150.00"). */
export interface AppointmentSummary {
  from: string;
  to: string;
  count: number;
  total: string;
  byTreatment: { treatmentId: number; name: string; count: number; total: string }[];
  /** paymentMethod null = "Não informado". */
  byPaymentMethod: { paymentMethod: PaymentMethod | null; count: number; total: string }[];
  byDay: { date: string; count: number; total: string }[];
}
