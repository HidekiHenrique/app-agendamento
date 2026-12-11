import { useEffect, useRef, useState } from 'react';
import { appointmentsApi } from '../api/resources';
import type { Appointment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { capitalize, formatCalendarDate, formatPrice, formatTime, todayISO } from '../utils/format';
import { CLOSED_WEEKDAYS, daysBetween, localDateOf, monthRange, weekday, weekRange, WEEKDAY_SHORT } from '../utils/period';
import { STATUS_LABEL } from '../utils/status';
import { WhatsAppButton } from './WhatsAppButton';

/** Busca os agendamentos do período e agrupa por dia (fuso do salão). */
function useAppointmentsByDay(from: string, to: string) {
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

const active = (list: Appointment[] = []) => list.filter((a) => a.status !== 'canceled');

/** Semana de domingo a sábado em lista de dias (cabe no celular). */
export function WeekView({ date, onOpenDay }: { date: string; onOpenDay: (day: string) => void }) {
  const { from, to } = weekRange(date);
  const { byDay, loading, error } = useAppointmentsByDay(from, to);
  const today = todayISO();

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}
      {loading && <Loading />}

      <div style={styles.weekList}>
        {daysBetween(from, to).map((day) => {
          const list = byDay.get(day) ?? [];
          const closed = CLOSED_WEEKDAYS.includes(weekday(day));
          const expected = active(list).reduce((sum, a) => sum + Number(a.chargedPrice), 0);

          return (
            <div
              key={day}
              className="card"
              style={{ ...styles.weekDay, ...(day === today ? styles.todayBorder : {}), opacity: closed && !list.length ? 0.6 : 1 }}
            >
              <button type="button" onClick={() => onOpenDay(day)} style={styles.weekDayHeader}>
                <span style={{ fontWeight: 600 }}>
                  {capitalize(formatCalendarDate(day, { weekday: 'long', day: '2-digit', month: '2-digit' }))}
                  {day === today && <span style={styles.todayTag}>hoje</span>}
                </span>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                  {closed && !list.length
                    ? 'Fechado'
                    : active(list).length === 0
                      ? 'Sem atendimentos'
                      : `${active(list).length} atendimento(s) · ${formatPrice(expected)}`}
                </span>
              </button>

              {list.length > 0 && (
                <div style={styles.weekItems}>
                  {list.map((appointment) => (
                    <div
                      key={appointment.id}
                      style={{ ...styles.weekItem, opacity: appointment.status === 'canceled' ? 0.55 : 1 }}
                    >
                      <span style={styles.weekTime}>{formatTime(appointment.startsAt)}</span>
                      <span style={styles.weekText}>
                        <strong>{appointment.client?.name || 'Cliente'}</strong>
                        <span style={{ color: 'var(--color-text-muted)' }}> · {appointment.treatment.name}</span>
                      </span>
                      {appointment.status === 'scheduled' ? (
                        <WhatsAppButton appointment={appointment} />
                      ) : (
                        <span className={`badge badge-${appointment.status}`} style={{ fontSize: '0.65rem' }}>
                          {STATUS_LABEL[appointment.status]}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Calendário do mês: quantos atendimentos há em cada dia. */
export function MonthView({ date, onOpenDay }: { date: string; onOpenDay: (day: string) => void }) {
  const { from, to } = monthRange(date);
  const { byDay, loading, error } = useAppointmentsByDay(from, to);
  const today = todayISO();
  const days = daysBetween(from, to);
  const leadingBlanks = weekday(from);

  const monthTotal = days.reduce((sum, day) => sum + active(byDay.get(day)).length, 0);

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}

      <div style={styles.monthSummary}>
        <span>{loading ? 'Carregando...' : `${monthTotal} atendimento(s) no mês (sem contar cancelados)`}</span>
        <span style={{ display: 'inline-flex', gap: '0.6rem' }}>
          <span><span style={{ ...styles.legendDot, background: 'var(--badge-scheduled-text)' }} /> agendados</span>
          <span><span style={{ ...styles.legendDot, background: 'var(--badge-completed-text)' }} /> concluídos</span>
        </span>
      </div>

      <div style={styles.monthGrid}>
        {WEEKDAY_SHORT.map((label) => (
          <div key={label} style={styles.monthWeekday}>{label}</div>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => <div key={`blank-${i}`} />)}

        {days.map((day) => {
          const list = byDay.get(day) ?? [];
          const scheduled = list.filter((a) => a.status === 'scheduled').length;
          const completed = list.filter((a) => a.status === 'completed').length;
          const closed = CLOSED_WEEKDAYS.includes(weekday(day));

          return (
            <button
              key={day}
              type="button"
              onClick={() => onOpenDay(day)}
              aria-label={[
                formatCalendarDate(day, { weekday: 'long', day: '2-digit', month: 'long' }),
                scheduled > 0 && `${scheduled} agendado(s)`,
                completed > 0 && `${completed} concluído(s)`,
              ]
                .filter(Boolean)
                .join(', ')}
              style={{
                ...styles.monthCell,
                ...(closed ? styles.monthCellClosed : {}),
                ...(day === today ? styles.todayBorder : {}),
              }}
            >
              <span style={styles.monthDayNumber}>{Number(day.slice(8, 10))}</span>
              {scheduled > 0 && (
                <span style={{ ...styles.monthPill, ...styles.pillScheduled }} aria-hidden="true">
                  {scheduled}
                </span>
              )}
              {completed > 0 && (
                <span style={{ ...styles.monthPill, ...styles.pillCompleted }} aria-hidden="true">
                  {completed}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div style={styles.loadingBox}>
      <span className="spinner" />
      <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Carregando...</span>
    </div>
  );
}

const styles = {
  loadingBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '1rem',
    justifyContent: 'center',
  },
  weekList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.6rem',
  },
  weekDay: {
    padding: '0.75rem 1rem',
  },
  todayBorder: {
    borderColor: 'var(--color-primary)',
    boxShadow: '0 0 0 1px var(--color-primary)',
  },
  weekDayHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '0.5rem',
    width: '100%',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    fontFamily: 'var(--font-family)',
    fontSize: '0.9rem',
    color: 'var(--color-text-main)',
    textAlign: 'left' as const,
    flexWrap: 'wrap' as const,
  },
  todayTag: {
    marginLeft: '0.4rem',
    fontSize: '0.7rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
    textTransform: 'none' as const,
  },
  weekItems: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.35rem',
    marginTop: '0.6rem',
    paddingTop: '0.6rem',
    borderTop: '1px solid var(--color-border-subtle)',
  },
  weekItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    fontSize: '0.83rem',
  },
  weekTime: {
    fontWeight: 600,
    color: 'var(--color-primary)',
    minWidth: '42px',
  },
  weekText: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  monthSummary: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap' as const,
    gap: '0.4rem',
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    margin: '0 0 0.6rem',
  },
  legendDot: {
    display: 'inline-block',
    width: '9px',
    height: '9px',
    borderRadius: '50%',
    verticalAlign: 'middle',
  },
  monthGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    gap: '4px',
  },
  monthWeekday: {
    textAlign: 'center' as const,
    fontSize: '0.72rem',
    fontWeight: 600,
    color: 'var(--color-text-muted)',
    padding: '0.25rem 0',
  },
  monthCell: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'flex-start',
    gap: '3px',
    minHeight: '72px',
    padding: '0.35rem',
    background: '#FFFFFF',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    fontFamily: 'var(--font-family)',
    textAlign: 'left' as const,
  },
  monthCellClosed: {
    background: 'var(--color-surface)',
  },
  monthDayNumber: {
    fontSize: '0.8rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
  },
  monthPill: {
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
    fontSize: '0.7rem',
    fontWeight: 600,
    padding: '1px 7px',
    borderRadius: 'var(--radius-full)',
  },
  pillScheduled: {
    background: 'var(--badge-scheduled-bg)',
    color: 'var(--badge-scheduled-text)',
    border: '1px solid var(--badge-scheduled-border)',
  },
  pillCompleted: {
    background: 'var(--badge-completed-bg)',
    color: 'var(--badge-completed-text)',
    border: '1px solid var(--badge-completed-border)',
  },
};
