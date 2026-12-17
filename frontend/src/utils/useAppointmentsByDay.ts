import { useEffect, useRef, useState } from 'react';
import { appointmentsApi } from '../api/resources';
import type { Appointment } from '../api/types';
import { errorMessage } from './errors';
import { localDateOf } from './period';

/** Busca os agendamentos do período e agrupa por dia (fuso do salão). */
export function useAppointmentsByDay(from: string, to: string) {
  const [byDay, setByDay] = useState<Map<string, Appointment[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Descarta a resposta de um período anterior que chegue atrasada.
  const loadCount = useRef(0);

  useEffect(() => {
    const current = ++loadCount.current;
    setLoading(true);
    setError('');
    appointmentsApi
      .listByRange(from, to)
      .then((list) => {
        if (current !== loadCount.current) return;
        const grouped = new Map<string, Appointment[]>();
        for (const appointment of list) {
          const day = localDateOf(appointment.startsAt);
          grouped.set(day, [...(grouped.get(day) ?? []), appointment]);
        }
        setByDay(grouped);
      })
      .catch((err) => {
        if (current === loadCount.current) setError(errorMessage(err, 'Erro ao carregar a agenda.'));
      })
      .finally(() => {
        if (current === loadCount.current) setLoading(false);
      });
  }, [from, to]);

  return { byDay, loading, error };
}

/** Sem os cancelados. */
export const activeOnly = (list: Appointment[] = []) => list.filter((a) => a.status !== 'canceled');
