import { useEffect, useState } from 'react';
import { timeBlocksApi } from '../api/resources';
import type { Appointment, TimeBlock } from '../api/types';
import { formatCalendarDate, formatPrice, formatPriceShort, todayISO } from '../utils/format';
import { findOverlapping } from '../utils/overlap';
import { CLOSED_WEEKDAYS, daysBetween, weekday, WEEKDAY_SHORT, weekRange } from '../utils/period';
import { arrange, CLOSING_TIME, DAY_START, dayRange, formatDuration, freeGaps, minutesOf } from '../utils/timeline';
import type { Span } from '../utils/timeline';
import { TONES, toneOf } from '../utils/tones';
import { activeOnly, useAppointmentsByDay } from '../utils/useAppointmentsByDay';
import { Loading } from './ListStatus';

const PX_PER_MINUTE = 0.78;
const MIN_NAME_MINUTES = 25; // abaixo disso o nome não cabe no bloco

type Item = Span & { appointment: Appointment };

/** Semana em grade: um dia por coluna, com o resumo no topo. Tocar no dia abre a agenda dele. */
export function WeekView({ date, onOpenDay }: { date: string; onOpenDay: (day: string) => void }) {
  const { from, to } = weekRange(date);
  const { byDay, loading, error } = useAppointmentsByDay(from, to);
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const today = todayISO();

  // Só para descontar do tempo livre: se falhar, a grade continua valendo.
  useEffect(() => {
    timeBlocksApi.list().then(setBlocks).catch(() => {});
  }, []);

  // Domingo e segunda só aparecem se tiverem atendimento.
  const days = daysBetween(from, to)
    .map((day) => ({
      day,
      items: activeOnly(byDay.get(day)).map((appointment): Item => {
        const start = minutesOf(appointment.startsAt, day);
        return { start, end: start + appointment.durationMin, appointment };
      }),
    }))
    .filter(({ day, items }) => items.length > 0 || !CLOSED_WEEKDAYS.includes(weekday(day)));

  const range = dayRange(days.flatMap(({ items }) => items));
  const hours = Array.from({ length: (range.end - range.start) / 60 + 1 }, (_, i) => range.start + i * 60);
  const y = (minutes: number) => (minutes - range.start) * PX_PER_MINUTE;

  const priceOf = (items: Item[]) => items.reduce((sum, { appointment }) => sum + Number(appointment.chargedPrice), 0);
  const all = days.flatMap(({ items }) => items);

  if (error) return <div className="alert-error">{error}</div>;
  if (loading) return <Loading />;

  return (
    <div>
      <p style={styles.summary}>
        {all.length} atendimento(s) · {formatPrice(priceOf(all))} previstos
      </p>

      <div style={{ ...styles.grid, gridTemplateColumns: `28px repeat(${days.length}, minmax(0, 1fr))` }}>
        <div aria-hidden="true" style={{ ...styles.hours, height: y(range.end) }}>
          {hours.map((hour) => (
            <span key={hour} style={{ ...styles.hour, top: y(hour) }}>{hour / 60}h</span>
          ))}
        </div>

        {days.map(({ day, items }) => {
          const overlapping = findOverlapping(items.map((item) => item.appointment));
          const busy = [
            ...items,
            ...blocks.map((block) => ({ start: minutesOf(block.startsAt, day), end: minutesOf(block.endsAt, day) })),
          ];
          const free = freeGaps(busy, { start: DAY_START, end: CLOSING_TIME })
            .reduce((sum, gap) => sum + gap.end - gap.start, 0);

          return (
            <button
              key={day}
              type="button"
              onClick={() => onOpenDay(day)}
              aria-label={`${formatCalendarDate(day, { weekday: 'long', day: '2-digit', month: 'long' })}: ${items.length} atendimento(s), ${formatPrice(priceOf(items))}, ${formatDuration(free)} livres. Abrir o dia`}
              style={styles.day}
            >
              <span style={{ ...styles.dayHeader, ...(day === today ? styles.today : {}) }}>
                <span>
                  {WEEKDAY_SHORT[weekday(day)]} <strong style={styles.dayNumber}>{Number(day.slice(8, 10))}</strong>
                </span>
                <span><strong>{items.length}</strong> atend.</span>
                <strong>{formatPriceShort(priceOf(items))}</strong>
                <span>{formatDuration(free)} livre</span>
              </span>

              <span style={{ ...styles.column, height: y(range.end) }}>
                {hours.map((hour) => (
                  <span key={hour} style={{ ...styles.line, ...(hour === CLOSING_TIME ? styles.closing : {}), top: y(hour) }} />
                ))}
                {arrange(items, { minLabel: MIN_NAME_MINUTES, inset: 3 }).map(({ item, left, width, depth, label }) => {
                  const { appointment, start, end } = item;
                  const tone = TONES[toneOf(appointment, overlapping.has(appointment.id))];
                  return (
                    <span
                      key={appointment.id}
                      style={{
                        ...styles.block,
                        ...tone,
                        left,
                        width,
                        zIndex: depth,
                        top: y(start) + 1,
                        height: (end - start) * PX_PER_MINUTE - 2,
                        paddingTop: (label.start - start) * PX_PER_MINUTE + 2,
                      }}
                    >
                      {label.end - label.start >= MIN_NAME_MINUTES && appointment.client?.name.split(' ')[0]}
                    </span>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>

      <div style={styles.legend}>
        {(['scheduled', 'completed', 'overlap'] as const).map((tone) => (
          <span key={tone} style={styles.legendItem}>
            <span style={{ ...styles.legendBox, ...TONES[tone] }} />
            {{ scheduled: 'Agendado', completed: 'Concluído', overlap: 'Encaixe' }[tone]}
          </span>
        ))}
      </div>
    </div>
  );
}

const styles = {
  summary: {
    textAlign: 'center' as const,
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    margin: '0 0 0.75rem',
  },
  grid: {
    display: 'grid',
    columnGap: '4px',
    alignItems: 'end',
  },
  hours: {
    position: 'relative' as const,
  },
  hour: {
    position: 'absolute' as const,
    left: 0,
    transform: 'translateY(-50%)',
    fontSize: '0.75rem',
    color: 'var(--color-text-muted)',
  },
  day: {
    display: 'block',
    minWidth: 0,
    padding: 0,
    border: 'none',
    background: 'none',
    cursor: 'pointer',
    fontFamily: 'var(--font-family)',
    color: 'var(--color-text-main)',
    textAlign: 'center' as const,
  },
  dayHeader: {
    display: 'flex',
    flexDirection: 'column' as const,
    justifyContent: 'space-between',
    height: '112px',
    padding: '0.5rem 0',
    marginBottom: '1rem',
    borderRadius: 'var(--radius-md)',
    background: 'var(--color-surface-hover)',
    fontSize: '0.75rem',
    lineHeight: 1.3,
  },
  today: {
    background: 'var(--color-primary)',
    color: '#FFFFFF',
  },
  dayNumber: {
    fontSize: '1rem',
  },
  column: {
    display: 'block',
    position: 'relative' as const,
    isolation: 'isolate' as const,
  },
  line: {
    position: 'absolute' as const,
    left: '-2px',
    right: '-2px',
    borderTop: '1px solid var(--color-border)',
  },
  closing: {
    borderTopColor: '#CFCFCF',
  },
  block: {
    position: 'absolute' as const,
    overflow: 'hidden',
    padding: '0 2px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: '5px',
    fontSize: '0.75rem',
    fontWeight: 600,
    lineHeight: 1.2,
  },
  legend: {
    display: 'flex',
    justifyContent: 'center',
    flexWrap: 'wrap' as const,
    gap: '0.4rem 1rem',
    marginTop: '1.25rem',
    fontSize: '0.8rem',
    color: 'var(--color-text-secondary)',
  },
  legendItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  legendBox: {
    width: '14px',
    height: '14px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: '4px',
  },
};
