import { useState } from 'react';
import type { MouseEvent } from 'react';
import { DayView } from '../components/DayView';
import { MonthView } from '../components/MonthView';
import { WeekView } from '../components/WeekView';
import { capitalize, formatCalendarDate, todayISO } from '../utils/format';
import { addDays, addMonths, weekRange } from '../utils/period';

type View = 'day' | 'week' | 'month';

const VIEW_LABEL: Record<View, string> = { day: 'Dia', week: 'Semana', month: 'Mês' };

function titleFor(view: View, date: string): string {
  if (view === 'day') {
    return formatCalendarDate(date, { weekday: 'long', day: 'numeric', month: 'long' }).replace('-feira', '');
  }
  if (view === 'month') return formatCalendarDate(date, { month: 'long', year: 'numeric' });

  const { from, to } = weekRange(date);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${formatCalendarDate(from, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} a ${formatCalendarDate(to, { day: 'numeric', month: sameMonth ? 'long' : 'short' })}`;
}

/** Abre o calendário do sistema ao clicar em qualquer ponto do título (no iPhone já abre sozinho). */
function openPicker(e: MouseEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker();
  } catch {
    // Navegador sem showPicker: o campo continua funcionando.
  }
}

/** Agenda da administradora: visão do dia, da semana ou do mês. */
export function SchedulePage() {
  const [view, setView] = useState<View>('day');
  const [date, setDate] = useState(todayISO());

  const step = (direction: 1 | -1) => {
    if (view === 'day') setDate(addDays(date, direction));
    if (view === 'week') setDate(addDays(date, 7 * direction));
    if (view === 'month') setDate(addMonths(date, direction));
  };

  const openDay = (day: string) => {
    setDate(day);
    setView('day');
    window.scrollTo({ top: 0 });
  };

  return (
    <div>
      <div style={styles.viewToggle} role="tablist" aria-label="Visão da agenda">
        {(Object.keys(VIEW_LABEL) as View[]).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={view === option}
            onClick={() => setView(option)}
            style={styles.viewOption(view === option)}
          >
            {VIEW_LABEL[option]}
          </button>
        ))}
      </div>

      <div style={styles.dateBar}>
        <button type="button" onClick={() => step(-1)} className="btn btn-secondary" style={styles.arrowButton} aria-label="Anterior">
          ‹
        </button>
        {/* O título é o campo de data: tocar nele abre o calendário. */}
        <label className="date-title">
          <h2 style={styles.title}>{capitalize(titleFor(view, date))}</h2>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            onClick={openPicker}
            aria-label="Escolher a data"
          />
        </label>
        <button type="button" onClick={() => step(1)} className="btn btn-secondary" style={styles.arrowButton} aria-label="Próximo">
          ›
        </button>
      </div>

      {date !== todayISO() && (
        <div style={{ textAlign: 'center' }}>
          <button type="button" onClick={() => setDate(todayISO())} style={styles.todayLink}>
            Voltar para hoje
          </button>
        </div>
      )}

      {view === 'day' && <DayView date={date} />}
      {view === 'week' && <WeekView date={date} onOpenDay={openDay} />}
      {view === 'month' && <MonthView date={date} onOpenDay={openDay} />}
    </div>
  );
}

const styles = {
  viewToggle: {
    display: 'flex',
    padding: '3px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-full)',
  },
  viewOption: (selected: boolean) => ({
    flex: 1,
    minHeight: '44px',
    border: 'none',
    background: selected ? '#FFFFFF' : 'transparent',
    color: selected ? 'var(--color-primary)' : 'var(--color-text-secondary)',
    fontWeight: selected ? 600 : 500,
    fontSize: '0.9rem',
    padding: '0.4rem 0.9rem',
    borderRadius: 'var(--radius-full)',
    cursor: 'pointer',
    boxShadow: selected ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
    fontFamily: 'var(--font-family)',
  }),
  dateBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.5rem',
    margin: '0.9rem 0 0.35rem',
  },
  arrowButton: {
    width: '44px',
    height: '44px',
    padding: 0,
    fontSize: '1.25rem',
    lineHeight: 1,
    flex: 'none',
  },
  title: {
    margin: 0,
    fontSize: '1.1rem',
    fontWeight: 600,
  },
  todayLink: {
    minHeight: '36px',
    padding: '0 0.75rem',
    border: 'none',
    background: 'none',
    color: 'var(--color-primary)',
    fontFamily: 'var(--font-family)',
    fontSize: '0.83rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
};
