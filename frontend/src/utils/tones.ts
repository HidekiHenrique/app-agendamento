import type { Appointment } from '../api/types';

const badge = (name: string) => ({
  background: `var(--badge-${name}-bg)`,
  color: `var(--badge-${name}-text)`,
  borderColor: `var(--badge-${name}-border)`,
});

/** Cores dos blocos da agenda (dia e semana), as mesmas das etiquetas de status. */
export const TONES = {
  scheduled: badge('scheduled'),
  completed: badge('completed'),
  overlap: badge('overlap'),
  blocked: { background: '#F4F4F5', color: '#5F5F68', borderColor: '#D4D4D8' },
};

/** Encaixe concluído fica como os outros concluídos. */
export const toneOf = (appointment: Appointment, isOverlap: boolean) =>
  appointment.status === 'completed' ? 'completed' : isOverlap ? 'overlap' : 'scheduled';
