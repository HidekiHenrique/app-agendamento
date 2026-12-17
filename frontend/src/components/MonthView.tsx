import { formatCalendarDate, todayISO } from '../utils/format';
import { CLOSED_WEEKDAYS, daysBetween, monthRange, weekday, WEEKDAY_SHORT } from '../utils/period';
import { activeOnly, useAppointmentsByDay } from '../utils/useAppointmentsByDay';

/** Calendário do mês: quantos atendimentos há em cada dia. */
export function MonthView({ date, onOpenDay }: { date: string; onOpenDay: (day: string) => void }) {
  const { from, to } = monthRange(date);
  const { byDay, loading, error } = useAppointmentsByDay(from, to);
  const today = todayISO();
  const days = daysBetween(from, to);
  const leadingBlanks = weekday(from);

  const monthTotal = days.reduce((sum, day) => sum + activeOnly(byDay.get(day)).length, 0);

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

const styles = {
  todayBorder: {
    borderColor: 'var(--color-primary)',
    boxShadow: '0 0 0 1px var(--color-primary)',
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
