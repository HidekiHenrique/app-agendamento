import { useEffect, useRef, useState } from 'react';
import { appointmentsApi } from '../api/resources';
import type { Appointment, AppointmentStatus, Client } from '../api/types';
import { ClientPicker } from '../components/ClientPicker';
import { errorMessage } from '../utils/errors';
import { capitalize, formatPrice, formatShortDate, formatTime, todayISO } from '../utils/format';
import { addDays, addMonths, monthRange } from '../utils/period';
import { STATUS_LABEL } from '../utils/status';
import { paymentLabel } from '../utils/payment';

type Preset = 'last30' | 'thisMonth' | 'lastMonth' | 'all' | 'custom';

const PRESET_LABEL: Record<Preset, string> = {
  last30: 'Últimos 30 dias',
  thisMonth: 'Este mês',
  lastMonth: 'Mês passado',
  all: 'Todo o período',
  custom: 'Personalizado',
};

function presetRange(preset: Preset, today: string): { from?: string; to?: string } {
  switch (preset) {
    case 'last30':
      return { from: addDays(today, -29), to: today };
    case 'thisMonth':
      return monthRange(today);
    case 'lastMonth':
      return monthRange(addMonths(today, -1));
    default:
      return {};
  }
}

/** Histórico de agendamentos com filtros (visão da administradora). */
export function HistoryPage() {
  const today = todayISO();
  const [preset, setPreset] = useState<Preset>('last30');
  const [customFrom, setCustomFrom] = useState(addDays(today, -29));
  const [customTo, setCustomTo] = useState(today);
  const [status, setStatus] = useState<AppointmentStatus | ''>('');
  const [client, setClient] = useState<Client | null>(null);

  const [items, setItems] = useState<Appointment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadCount = useRef(0);

  const range = preset === 'custom' ? { from: customFrom, to: customTo } : presetRange(preset, today);

  async function load(nextPage: number) {
    const current = ++loadCount.current;
    setLoading(true);
    setError('');
    try {
      const result = await appointmentsApi.history({
        ...range,
        status: status || undefined,
        clientId: client?.id,
        page: nextPage,
      });
      if (current !== loadCount.current) return;
      setItems((previous) => (nextPage === 1 ? result.items : [...previous, ...result.items]));
      setTotal(result.total);
      setPage(nextPage);
    } catch (err) {
      if (current === loadCount.current) setError(errorMessage(err, 'Erro ao carregar o histórico.'));
    } finally {
      if (current === loadCount.current) setLoading(false);
    }
  }

  // Qualquer filtro novo recomeça da primeira página.
  useEffect(() => {
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    load(1);
  }, [preset, customFrom, customTo, status, client?.id]);

  return (
    <div>
      <div style={styles.topHeader}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Histórico</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
          Todos os agendamentos, do mais recente para o mais antigo
        </p>
      </div>

      <div className="card" style={styles.filters}>
        <div style={styles.filterRow}>
          <div className="input-group" style={{ flex: '1 1 170px', margin: 0 }}>
            <label className="input-label">Período</label>
            <select value={preset} onChange={(e) => setPreset(e.target.value as Preset)} className="input-field">
              {(Object.keys(PRESET_LABEL) as Preset[]).map((option) => (
                <option key={option} value={option}>{PRESET_LABEL[option]}</option>
              ))}
            </select>
          </div>

          <div className="input-group" style={{ flex: '1 1 140px', margin: 0 }}>
            <label className="input-label">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus | '')} className="input-field">
              <option value="">Todos</option>
              {(Object.keys(STATUS_LABEL) as AppointmentStatus[]).map((option) => (
                <option key={option} value={option}>{STATUS_LABEL[option]}</option>
              ))}
            </select>
          </div>
        </div>

        {preset === 'custom' && (
          <div style={{ ...styles.filterRow, marginTop: '0.75rem' }}>
            <div className="input-group" style={{ flex: '1 1 140px', margin: 0 }}>
              <label className="input-label">De</label>
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input-field" />
            </div>
            <div className="input-group" style={{ flex: '1 1 140px', margin: 0 }}>
              <label className="input-label">Até</label>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input-field" />
            </div>
          </div>
        )}

        <div className="input-group" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
          <label className="input-label">Cliente (opcional)</label>
          <ClientPicker selected={client} onSelect={setClient} autoFocus={false} />
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <p style={styles.count}>
        {loading && page === 1 ? 'Carregando...' : `${total} agendamento(s) encontrado(s)`}
      </p>

      <div style={styles.list}>
        {!loading && items.length === 0 && (
          <div style={styles.emptyBox}>
            <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
              Nenhum agendamento com esses filtros.
            </p>
          </div>
        )}

        {items.map((appointment) => (
          <div
            key={appointment.id}
            className="card"
            style={{ ...styles.item, opacity: appointment.status === 'canceled' ? 0.65 : 1 }}
          >
            <div style={styles.itemDate}>
              <span>{capitalize(formatShortDate(appointment.startsAt))}</span>
              <strong style={{ color: 'var(--color-primary)' }}>{formatTime(appointment.startsAt)}</strong>
            </div>
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{appointment.client?.name || 'Cliente'}</div>
              <div style={{ fontSize: '0.82rem' }}>
                <span style={{ color: 'var(--color-primary)' }}>{appointment.treatment.name}</span>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {' '}· {formatPrice(appointment.chargedPrice)}
                  {appointment.status === 'completed' && ` · ${paymentLabel(appointment.paymentMethod)}`}
                </span>
              </div>
              {appointment.notes && <p style={styles.notes}>Obs: {appointment.notes}</p>}
            </div>
            <span className={`badge badge-${appointment.status}`}>{STATUS_LABEL[appointment.status]}</span>
          </div>
        ))}
      </div>

      {items.length < total && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
          <button type="button" onClick={() => load(page + 1)} disabled={loading} className="btn btn-secondary">
            {loading ? 'Carregando...' : `Carregar mais (${total - items.length} restantes)`}
          </button>
        </div>
      )}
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
  filterRow: {
    display: 'flex',
    gap: '0.75rem',
    flexWrap: 'wrap' as const,
  },
  count: {
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    margin: '0 0 0.6rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.6rem',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '0.85rem 1.1rem',
    flexWrap: 'wrap' as const,
  },
  itemDate: {
    display: 'flex',
    flexDirection: 'column' as const,
    fontSize: '0.8rem',
    color: 'var(--color-text-secondary)',
    minWidth: '120px',
  },
  notes: {
    fontSize: '0.78rem',
    color: 'var(--color-text-muted)',
    fontStyle: 'italic' as const,
    margin: '0.2rem 0 0',
  },
  emptyBox: {
    padding: '2.5rem 1.5rem',
    textAlign: 'center' as const,
    background: 'var(--color-surface)',
    border: '1px dashed var(--color-border)',
    borderRadius: 'var(--radius-md)',
  },
};
