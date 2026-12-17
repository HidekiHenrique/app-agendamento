import type { Appointment } from '../api/types';

/** IDs dos encaixes: atendimentos que começam enquanto outro ainda está em andamento. */
export function findOverlapping(appointments: Appointment[]): Set<number> {
  const ids = new Set<number>();
  const active = appointments
    .filter((a) => a.status !== 'canceled')
    .map((a) => ({ id: a.id, start: Date.parse(a.startsAt), end: Date.parse(a.startsAt) + a.durationMin * 60_000 }))
    .sort((a, b) => a.start - b.start || a.id - b.id);

  let busyUntil = 0;
  for (const { id, start, end } of active) {
    if (start < busyUntil) ids.add(id);
    busyUntil = Math.max(busyUntil, end);
  }
  return ids;
}
