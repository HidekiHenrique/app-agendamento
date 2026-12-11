import { useEffect, useState } from 'react';
import { appointmentsApi } from '../api/resources';
import type { Appointment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatPrice, formatShortDate, formatTime } from '../utils/format';
import { STATUS_LABEL } from '../utils/status';
import { useFeedback } from '../components/Feedback';

export function MyAppointmentsPage({ onNewAppointment }: { onNewAppointment: () => void }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { confirm, notify } = useFeedback();

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setAppointments(await appointmentsApi.listMine());
    } catch (err) {
      setError(errorMessage(err, 'Erro ao carregar seus agendamentos.'));
    } finally {
      setLoading(false);
    }
  }

  async function cancel(appointment: Appointment) {
    const ok = await confirm({
      title: 'Confirmar Cancelamento',
      message: 'Deseja realmente cancelar este horário? Esta vaga ficará disponível para outras clientes.',
      confirmLabel: 'Sim, Cancelar',
      busyLabel: 'Cancelando...',
      action: () => appointmentsApi.cancelMine(appointment.id),
      errorFallback: 'Erro ao cancelar agendamento.',
    });
    if (ok) {
      notify('Agendamento cancelado.');
      await load();
    }
  }

  const now = Date.now();
  const isUpcoming = (a: Appointment) => a.status === 'scheduled' && new Date(a.startsAt).getTime() >= now;
  const upcoming = appointments.filter(isUpcoming);
  const history = appointments.filter((a) => !isUpcoming(a));

  return (
    <div>
      <div style={styles.topHeader}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Meus Agendamentos</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
            Acompanhe seus horários marcados e histórico
          </p>
        </div>
        <button onClick={onNewAppointment} className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
          + Novo Horário
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading && (
        <div style={styles.loadingBox}>
          <span className="spinner" />
          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Carregando seus atendimentos...</span>
        </div>
      )}

      {!loading && appointments.length === 0 && (
        <div style={styles.emptyBox}>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--color-text-main)', marginBottom: '0.3rem' }}>
            Nenhum agendamento encontrado
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginBottom: '1.25rem' }}>
            Você ainda não possui horários marcados no Espaço Selma Sanches.
          </p>
          <button onClick={onNewAppointment} className="btn btn-primary">
            Agendar Agora
          </button>
        </div>
      )}

      {/* Próximos Atendimentos */}
      {upcoming.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <div style={styles.subHeader}>
            <span style={styles.subTitle}>Próximos Atendimentos</span>
            <span style={styles.countBadge}>{upcoming.length}</span>
          </div>

          <div style={styles.grid}>
            {upcoming.map((appointment) => (
              <div key={appointment.id} className="card" style={styles.appointmentCard}>
                <div style={styles.cardBody}>
                  <div style={styles.cardLeft}>
                    <div style={styles.dateTimeBadge}>
                      <span style={styles.timeText}>{formatTime(appointment.startsAt)}</span>
                      <span style={styles.dateText}>{formatShortDate(appointment.startsAt)}</span>
                    </div>

                    <div style={{ marginTop: '0.5rem' }}>
                      <h4 style={styles.serviceTitle}>{appointment.treatment.name}</h4>
                      <p style={styles.serviceInfo}>
                        {appointment.durationMin} min · {formatPrice(appointment.chargedPrice)}
                      </p>
                      {appointment.notes && <p style={styles.notesText}>"{appointment.notes}"</p>}
                    </div>
                  </div>

                  <div style={styles.cardRight}>
                    <span className="badge badge-scheduled">Confirmado</span>
                    <button
                      onClick={() => cancel(appointment)}
                      className="btn btn-danger-outline"
                      style={styles.cancelButton}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Histórico */}
      {history.length > 0 && (
        <section>
          <div style={styles.subHeader}>
            <span style={styles.subTitle}>Histórico de Atendimentos</span>
            <span style={styles.countBadge}>{history.length}</span>
          </div>

          <div style={styles.grid}>
            {history.map((appointment) => (
              <div
                key={appointment.id}
                className="card"
                style={{ ...styles.appointmentCard, opacity: appointment.status === 'canceled' ? 0.75 : 1 }}
              >
                <div style={styles.cardBody}>
                  <div style={styles.cardLeft}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                      {formatShortDate(appointment.startsAt)} às {formatTime(appointment.startsAt)}
                    </span>
                    <h4 style={{ ...styles.serviceTitle, fontSize: '0.95rem', marginTop: '0.2rem' }}>
                      {appointment.treatment.name}
                    </h4>
                    <p style={styles.serviceInfo}>
                      {formatPrice(appointment.chargedPrice)} · {appointment.durationMin} min
                    </p>
                  </div>
                  <div>
                    <span className={`badge badge-${appointment.status}`}>
                      {/* No histórico, "agendado" significa que o horário já passou */}
                      {appointment.status === 'scheduled' ? 'Realizado' : STATUS_LABEL[appointment.status]}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}

const styles = {
  topHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.5rem',
    borderBottom: '1px solid var(--color-border-subtle)',
    paddingBottom: '0.75rem',
    flexWrap: 'wrap' as const,
    gap: '0.75rem',
  },
  subHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '0.85rem',
  },
  subTitle: {
    fontSize: '0.95rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
  },
  countBadge: {
    fontSize: '0.75rem',
    fontWeight: 600,
    background: 'var(--color-surface)',
    color: 'var(--color-text-muted)',
    border: '1px solid var(--color-border)',
    borderRadius: '10px',
    padding: '0.1rem 0.45rem',
  },
  grid: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.75rem',
  },
  appointmentCard: {
    padding: '1.1rem 1.25rem',
  },
  cardBody: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '1rem',
    flexWrap: 'wrap' as const,
  },
  cardLeft: {
    flex: '1 1 200px',
  },
  cardRight: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'flex-end',
    gap: '0.75rem',
  },
  dateTimeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.4rem',
    background: 'var(--color-primary-subtle)',
    border: '1px solid var(--color-primary-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '0.3rem 0.6rem',
  },
  timeText: {
    fontWeight: 600,
    color: 'var(--color-primary)',
    fontSize: '0.95rem',
  },
  dateText: {
    color: 'var(--color-text-secondary)',
    fontSize: '0.8rem',
  },
  serviceTitle: {
    fontSize: '1.05rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
    margin: '0.4rem 0 0.15rem',
  },
  serviceInfo: {
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    margin: 0,
  },
  notesText: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    fontStyle: 'italic' as const,
    marginTop: '0.35rem',
    margin: '0.35rem 0 0',
  },
  cancelButton: {
    padding: '0.35rem 0.75rem',
    fontSize: '0.8rem',
  },
  loadingBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '1.5rem',
    justifyContent: 'center',
  },
  emptyBox: {
    padding: '3rem 1.5rem',
    textAlign: 'center' as const,
    background: 'var(--color-surface)',
    border: '1px dashed var(--color-border)',
    borderRadius: 'var(--radius-md)',
  },
};
