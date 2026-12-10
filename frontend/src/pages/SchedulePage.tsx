import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { appointmentsApi, clientsApi, timeBlocksApi, treatmentsApi } from '../api/resources';
import type { Appointment, Client, TimeBlock, Treatment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatCalendarDate, formatPrice, formatTime, todayISO } from '../utils/format';
import { STATUS_LABEL } from '../utils/status';

/** Agenda do dia (visão da administradora). */
export function SchedulePage() {
  const [date, setDate] = useState(todayISO());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);

  useEffect(() => {
    treatmentsApi.list().then(setTreatments).catch(() => {});
    clientsApi.list().then(setClients).catch(() => {});
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [date]);

  async function loadSchedule() {
    setLoading(true);
    setError('');
    try {
      const [appointmentList, blockList] = await Promise.all([
        appointmentsApi.listByDay(date),
        timeBlocksApi.list(date),
      ]);
      setAppointments(appointmentList);
      setTimeBlocks(blockList);
    } catch (err) {
      setError(errorMessage(err, 'Erro ao carregar agenda do dia.'));
    } finally {
      setLoading(false);
    }
  }

  /** Pede confirmação (se houver), executa a ação e recarrega a agenda. */
  async function runAction(action: () => Promise<unknown>, fallbackError: string, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    try {
      await action();
      loadSchedule();
    } catch (err) {
      alert(errorMessage(err, fallbackError));
    }
  }

  const complete = (id: number) =>
    runAction(() => appointmentsApi.updateStatus(id, 'completed'), 'Erro ao concluir atendimento.');

  const cancel = (id: number) =>
    runAction(
      () => appointmentsApi.updateStatus(id, 'canceled'),
      'Erro ao cancelar agendamento.',
      'Deseja realmente cancelar este agendamento?',
    );

  const removeTimeBlock = (id: number) =>
    runAction(() => timeBlocksApi.remove(id), 'Erro ao remover bloqueio.', 'Deseja remover este bloqueio de horário?');

  return (
    <div>
      <div style={styles.topHeader}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Agenda Diária</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0', textTransform: 'capitalize' }}>
            {formatCalendarDate(date, { weekday: 'long', day: '2-digit', month: 'long' })}
          </p>
        </div>

        <div style={styles.actionButtons}>
          <button
            onClick={() => setShowAppointmentForm((v) => !v)}
            className="btn btn-primary"
            style={{ fontSize: '0.85rem', padding: '0.5rem 0.9rem' }}
          >
            {showAppointmentForm ? 'Fechar Formulário' : '+ Agendar Atendimento'}
          </button>
          <button
            onClick={() => setShowBlockForm((v) => !v)}
            className="btn btn-outline"
            style={{ fontSize: '0.85rem', padding: '0.5rem 0.9rem' }}
          >
            {showBlockForm ? 'Fechar Bloqueio' : '🔒 Bloquear Horário'}
          </button>
        </div>
      </div>

      <div style={styles.dateControlBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', fontWeight: 500 }}>
            Selecionar Data:
          </span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field"
            style={{ width: 'auto', padding: '0.45rem 0.75rem', fontWeight: 500 }}
          />
        </div>
        <button
          onClick={() => setDate(todayISO())}
          className="btn btn-secondary"
          style={{ padding: '0.45rem 0.8rem', fontSize: '0.8rem' }}
        >
          Hoje
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {showBlockForm && (
        <NewTimeBlockForm
          date={date}
          onCreated={() => {
            setShowBlockForm(false);
            loadSchedule();
          }}
          onCancel={() => setShowBlockForm(false)}
        />
      )}

      {showAppointmentForm && (
        <NewAppointmentForm
          date={date}
          clients={clients}
          treatments={treatments}
          onCreated={() => {
            setShowAppointmentForm(false);
            loadSchedule();
          }}
          onCancel={() => setShowAppointmentForm(false)}
        />
      )}

      {loading && (
        <div style={styles.loadingBox}>
          <span className="spinner" />
          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Carregando atendimentos...</span>
        </div>
      )}

      {/* Bloqueios do Dia */}
      {timeBlocks.length > 0 && (
        <div style={styles.blocksSection}>
          <div style={{ marginBottom: '0.5rem' }}>
            <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--color-primary)' }}>
              🔒 Horários Bloqueados no Dia
            </span>
          </div>
          <div style={styles.blocksList}>
            {timeBlocks.map((block) => (
              <div key={block.id} style={styles.blockItem}>
                <div>
                  <strong>{formatTime(block.startsAt)} às {formatTime(block.endsAt)}</strong>
                  {block.reason && <span style={{ color: 'var(--color-text-muted)' }}> — {block.reason}</span>}
                </div>
                <button onClick={() => removeTimeBlock(block.id)} style={styles.unblockLink}>
                  Desbloquear
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lista de Atendimentos */}
      <div style={styles.scheduleList}>
        {!loading && appointments.length === 0 && (
          <div style={styles.emptyBox}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
              Nenhum agendamento marcado para esta data.
            </p>
          </div>
        )}

        {appointments.map((appointment) => (
          <div
            key={appointment.id}
            className="card"
            style={{ ...styles.appointmentCard, opacity: appointment.status === 'canceled' ? 0.65 : 1 }}
          >
            <div style={styles.cardContent}>
              <div style={styles.timeColumn}>
                <span style={styles.timeHighlight}>{formatTime(appointment.startsAt)}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  {appointment.durationMin} min
                </span>
              </div>

              <div style={styles.infoColumn}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h4 style={styles.clientName}>{appointment.client?.name || 'Cliente'}</h4>
                  {appointment.client?.phone && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                      ({appointment.client.phone})
                    </span>
                  )}
                </div>
                <div style={styles.treatmentInfo}>
                  <span style={{ color: 'var(--color-primary)', fontWeight: 500 }}>{appointment.treatment.name}</span>
                  <span style={{ color: 'var(--color-text-muted)' }}> · {formatPrice(appointment.chargedPrice)}</span>
                </div>
                {appointment.notes && <p style={styles.notesText}>Obs: {appointment.notes}</p>}
              </div>

              <div style={styles.actionsColumn}>
                {appointment.status === 'scheduled' ? (
                  <>
                    <button onClick={() => complete(appointment.id)} className="btn btn-primary" style={styles.completeButton}>
                      ✓ Concluir
                    </button>
                    <button onClick={() => cancel(appointment.id)} className="btn btn-danger-outline" style={styles.smallButton}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <span className={`badge badge-${appointment.status}`}>{STATUS_LABEL[appointment.status]}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NewTimeBlockForm({
  date,
  onCreated,
  onCancel,
}: {
  date: string;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (endTime <= startTime) {
      setError('O horário final deve ser posterior ao horário inicial.');
      return;
    }

    setSaving(true);
    try {
      await timeBlocksApi.create({
        startsAt: `${date}T${startTime}:00`,
        endsAt: `${date}T${endTime}:00`,
        reason: reason.trim() || undefined,
      });
      onCreated();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao criar bloqueio.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card" style={styles.formBox}>
      <div style={styles.formBoxHeader}>
        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-primary)' }}>
          Bloquear Horário / Indisponibilidade
        </h4>
        <button type="button" onClick={onCancel} style={styles.closeButton}>✕</button>
      </div>

      <div style={styles.formRow}>
        <div className="input-group" style={{ flex: '1 1 120px', margin: 0 }}>
          <label className="input-label">Início</label>
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required className="input-field" />
        </div>
        <div className="input-group" style={{ flex: '1 1 120px', margin: 0 }}>
          <label className="input-label">Término</label>
          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required className="input-field" />
        </div>
        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">Motivo (opcional)</label>
          <input
            type="text"
            placeholder="Ex: Almoço, Intervalo, Consulta"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            className="input-field"
          />
        </div>
      </div>

      {error && <div className="alert-error" style={{ margin: '0.75rem 0 0' }}>{error}</div>}

      <div style={styles.formActions}>
        <button type="button" onClick={onCancel} className="btn btn-secondary">Cancelar</button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Salvando...' : 'Salvar Bloqueio'}
        </button>
      </div>
    </form>
  );
}

function NewAppointmentForm({
  date,
  clients,
  treatments,
  onCreated,
  onCancel,
}: {
  date: string;
  clients: Client[];
  treatments: Treatment[];
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [clientId, setClientId] = useState('');
  const [treatmentId, setTreatmentId] = useState('');
  const [time, setTime] = useState('09:00');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await appointmentsApi.create({
        clientId: Number(clientId),
        treatmentId: Number(treatmentId),
        startsAt: `${date}T${time}:00`,
      });
      onCreated();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao agendar horário.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card" style={styles.formBox}>
      <div style={styles.formBoxHeader}>
        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-primary)' }}>
          Agendar Atendimento Manualmente
        </h4>
        <button type="button" onClick={onCancel} style={styles.closeButton}>✕</button>
      </div>

      <div style={styles.formRow}>
        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">Cliente</label>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} required className="input-field">
            <option value="">Selecione a cliente...</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.phone ? `(${c.phone})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">Procedimento</label>
          <select value={treatmentId} onChange={(e) => setTreatmentId(e.target.value)} required className="input-field">
            <option value="">Selecione o procedimento...</option>
            {treatments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.durationMin}min - {formatPrice(t.price)})
              </option>
            ))}
          </select>
        </div>

        <div className="input-group" style={{ flex: '1 1 120px', margin: 0 }}>
          <label className="input-label">Horário</label>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className="input-field" />
        </div>
      </div>

      {error && <div className="alert-error" style={{ margin: '0.75rem 0 0' }}>{error}</div>}

      <div style={styles.formActions}>
        <button type="button" onClick={onCancel} className="btn btn-secondary">Cancelar</button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Salvando...' : 'Confirmar Agendamento'}
        </button>
      </div>
    </form>
  );
}

const styles = {
  topHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
    flexWrap: 'wrap' as const,
    gap: '0.75rem',
  },
  actionButtons: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap' as const,
  },
  dateControlBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '0.6rem 0.9rem',
    marginBottom: '1.25rem',
    flexWrap: 'wrap' as const,
    gap: '0.5rem',
  },
  formBox: {
    marginBottom: '1.5rem',
    background: '#FFFFFF',
    border: '1.5px solid var(--color-primary-border)',
  },
  formBoxHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  closeButton: {
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    fontSize: '0.9rem',
  },
  formRow: {
    display: 'flex',
    gap: '0.75rem',
    flexWrap: 'wrap' as const,
  },
  formActions: {
    display: 'flex',
    gap: '0.5rem',
    justifyContent: 'flex-end',
    marginTop: '1rem',
  },
  blocksSection: {
    background: 'var(--color-primary-subtle)',
    border: '1px solid var(--color-primary-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '0.85rem 1rem',
    marginBottom: '1.25rem',
  },
  blocksList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.4rem',
  },
  blockItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.85rem',
    color: 'var(--color-primary-dark)',
  },
  unblockLink: {
    background: 'none',
    border: 'none',
    color: 'var(--color-primary)',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 600,
    textDecoration: 'underline',
  },
  scheduleList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.75rem',
  },
  appointmentCard: {
    padding: '1rem 1.25rem',
  },
  cardContent: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    flexWrap: 'wrap' as const,
  },
  timeColumn: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '65px',
    padding: '0.4rem 0.6rem',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
  },
  timeHighlight: {
    fontSize: '1.05rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
  },
  infoColumn: {
    flex: '1 1 200px',
  },
  clientName: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
    margin: 0,
  },
  treatmentInfo: {
    fontSize: '0.85rem',
    marginTop: '0.2rem',
  },
  notesText: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    fontStyle: 'italic' as const,
    margin: '0.3rem 0 0',
  },
  actionsColumn: {
    display: 'flex',
    gap: '0.4rem',
    alignItems: 'center',
  },
  completeButton: {
    padding: '0.4rem 0.8rem',
    fontSize: '0.8rem',
    backgroundColor: '#166534',
    borderColor: '#166534',
  },
  smallButton: {
    padding: '0.4rem 0.8rem',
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
