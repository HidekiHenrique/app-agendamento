import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { appointmentsApi } from '../api/resources';
import type { AppointmentSummary } from '../api/types';
import { errorMessage } from '../utils/errors';
import { capitalize, formatCalendarDate, formatPrice, todayISO } from '../utils/format';
import { addDays, addMonths, monthRange, weekRange } from '../utils/period';
import { paymentLabel } from '../utils/payment';

type Mode = 'day' | 'week' | 'month' | 'custom';

const MODE_LABEL: Record<Mode, string> = {
  day: 'Dia',
  week: 'Semana',
  month: 'Mês',
  custom: 'Personalizado',
};

/** Extrato: soma dos atendimentos concluídos no período (visão da administradora). */
export function StatementPage() {
  const today = todayISO();
  const [mode, setMode] = useState<Mode>('month');
  const [date, setDate] = useState(today);
  const [customFrom, setCustomFrom] = useState(monthRange(today).from);
  const [customTo, setCustomTo] = useState(today);

  const [summary, setSummary] = useState<AppointmentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadCount = useRef(0);

  const range =
    mode === 'day'
      ? { from: date, to: date }
      : mode === 'week'
        ? weekRange(date)
        : mode === 'month'
          ? monthRange(date)
          : { from: customFrom, to: customTo };

  useEffect(() => {
    if (!range.from || !range.to) return;
    const current = ++loadCount.current;
    setLoading(true);
    setError('');
    appointmentsApi
      .summary(range.from, range.to)
      .then((result) => current === loadCount.current && setSummary(result))
      .catch((err) => {
        if (current !== loadCount.current) return;
        setSummary(null);
        setError(errorMessage(err, 'Erro ao carregar o extrato.'));
      })
      .finally(() => current === loadCount.current && setLoading(false));
  }, [range.from, range.to]);

  const step = (direction: 1 | -1) => {
    if (mode === 'day') setDate(addDays(date, direction));
    if (mode === 'week') setDate(addDays(date, 7 * direction));
    if (mode === 'month') setDate(addMonths(date, direction));
  };

  const shortDate = (iso: string) => formatCalendarDate(iso, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const periodLabel =
    mode === 'day'
      ? formatCalendarDate(date, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
      : mode === 'month'
        ? formatCalendarDate(date, { month: 'long', year: 'numeric' })
        : `${shortDate(range.from)} a ${shortDate(range.to)}`;

  const average = summary && summary.count > 0 ? Number(summary.total) / summary.count : 0;

  return (
    <div>
      <div style={styles.topHeader}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Extrato</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
          Soma dos atendimentos concluídos, pelo valor cobrado
        </p>
      </div>

      <div className="card" style={styles.filters}>
        <div style={styles.modeToggle} role="tablist" aria-label="Período do extrato">
          {(Object.keys(MODE_LABEL) as Mode[]).map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={mode === option}
              onClick={() => setMode(option)}
              style={styles.modeOption(mode === option)}
            >
              {MODE_LABEL[option]}
            </button>
          ))}
        </div>

        {mode === 'custom' ? (
          <div style={styles.filterRow}>
            <div className="input-group" style={{ flex: '1 1 140px', margin: 0 }}>
              <label className="input-label">De</label>
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input-field" />
            </div>
            <div className="input-group" style={{ flex: '1 1 140px', margin: 0 }}>
              <label className="input-label">Até</label>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input-field" />
            </div>
          </div>
        ) : (
          <div style={{ ...styles.filterRow, alignItems: 'center', justifyContent: 'center' }}>
            <button type="button" onClick={() => step(-1)} className="btn btn-secondary" style={styles.arrowButton} aria-label="Anterior">
              ‹
            </button>
            {mode === 'month' ? (
              <input
                type="month"
                value={date.slice(0, 7)}
                onChange={(e) => e.target.value && setDate(`${e.target.value}-01`)}
                className="input-field"
                style={{ width: 'auto' }}
              />
            ) : (
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="input-field"
                style={{ width: 'auto' }}
              />
            )}
            <button type="button" onClick={() => step(1)} className="btn btn-secondary" style={styles.arrowButton} aria-label="Próximo">
              ›
            </button>
            <button type="button" onClick={() => setDate(today)} className="btn btn-secondary" style={{ padding: '0.45rem 0.8rem', fontSize: '0.8rem' }}>
              Hoje
            </button>
          </div>
        )}

        <p style={styles.periodLabel}>{capitalize(periodLabel)}</p>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div style={styles.stats}>
        <Stat label="Total" value={summary ? formatPrice(summary.total) : '—'} highlight loading={loading} />
        <Stat label="Atendimentos" value={summary ? String(summary.count) : '—'} loading={loading} />
        <Stat label="Ticket médio" value={summary && summary.count ? formatPrice(average) : '—'} loading={loading} />
      </div>

      {summary && summary.count === 0 && !loading && (
        <div style={styles.emptyBox}>
          <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
            Nenhum atendimento concluído nesse período.
          </p>
        </div>
      )}

      {summary && summary.count > 0 && (
        <>
          <Section title="Por forma de pagamento">
            {summary.byPaymentMethod.map((row) => (
              <Row
                key={row.paymentMethod ?? 'none'}
                label={paymentLabel(row.paymentMethod)}
                count={row.count}
                total={row.total}
              />
            ))}
          </Section>

          <Section title="Por serviço">
            {summary.byTreatment.map((row) => (
              <Row key={row.treatmentId} label={row.name} count={row.count} total={row.total} />
            ))}
          </Section>

          {summary.byDay.length > 1 && (
            <Section title="Por dia">
              {summary.byDay.map((row) => (
                <Row
                  key={row.date}
                  label={capitalize(formatCalendarDate(row.date, { weekday: 'short', day: '2-digit', month: '2-digit' }))}
                  count={row.count}
                  total={row.total}
                />
              ))}
            </Section>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, highlight, loading }: { label: string; value: string; highlight?: boolean; loading: boolean }) {
  return (
    <div className="card" style={styles.stat}>
      <span style={styles.statLabel}>{label}</span>
      <span style={{ ...styles.statValue, ...(highlight ? { color: 'var(--color-primary)' } : {}), opacity: loading ? 0.4 : 1 }}>
        {value}
      </span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card" style={styles.section}>
      <h4 style={styles.sectionTitle}>{title}</h4>
      <div>{children}</div>
    </div>
  );
}

function Row({ label, count, total }: { label: string; count: number; total: string }) {
  return (
    <div style={styles.row}>
      <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
      <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', minWidth: '90px', textAlign: 'right' }}>
        {count} atend.
      </span>
      <strong style={{ minWidth: '100px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{formatPrice(total)}</strong>
    </div>
  );
}

const styles = {
  topHeader: {
    textAlign: 'center' as const,
    marginBottom: '1rem',
    borderBottom: '1px solid var(--color-border-subtle)',
    paddingBottom: '0.75rem',
  },
  filters: {
    marginBottom: '1rem',
    padding: '1rem 1.25rem',
  },
  modeToggle: {
    display: 'flex',
    width: 'fit-content',
    margin: '0 auto',
    justifyContent: 'center',
    flexWrap: 'wrap' as const,
    padding: '3px',
    marginBottom: '0.85rem',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-full)',
  },
  modeOption: (selected: boolean) => ({
    border: 'none',
    background: selected ? '#FFFFFF' : 'transparent',
    color: selected ? 'var(--color-primary)' : 'var(--color-text-secondary)',
    fontWeight: selected ? 600 : 500,
    fontSize: '0.82rem',
    padding: '0.4rem 0.9rem',
    borderRadius: 'var(--radius-full)',
    cursor: 'pointer',
    boxShadow: selected ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
    fontFamily: 'var(--font-family)',
  }),
  filterRow: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap' as const,
  },
  arrowButton: {
    padding: '0.35rem 0.7rem',
    fontSize: '1rem',
    lineHeight: 1,
  },
  periodLabel: {
    margin: '0.75rem 0 0',
    textAlign: 'center' as const,
    fontSize: '0.85rem',
    color: 'var(--color-text-secondary)',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '0.6rem',
    marginBottom: '1rem',
  },
  stat: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.25rem',
    padding: '0.9rem 1.1rem',
  },
  statLabel: {
    fontSize: '0.75rem',
    fontWeight: 600,
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.04em',
  },
  statValue: {
    fontSize: '1.35rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
    fontVariantNumeric: 'tabular-nums' as const,
  },
  section: {
    padding: '1rem 1.25rem',
    marginBottom: '0.75rem',
  },
  sectionTitle: {
    margin: '0 0 0.5rem',
    fontSize: '0.9rem',
    color: 'var(--color-primary)',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.45rem 0',
    borderBottom: '1px solid var(--color-border-subtle)',
    fontSize: '0.85rem',
  },
  emptyBox: {
    padding: '2.5rem 1.5rem',
    textAlign: 'center' as const,
    background: 'var(--color-surface)',
    border: '1px dashed var(--color-border)',
    borderRadius: 'var(--radius-md)',
  },
};
