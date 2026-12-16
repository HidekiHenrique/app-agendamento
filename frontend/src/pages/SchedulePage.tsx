import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { appointmentsApi, timeBlocksApi, treatmentsApi } from '../api/resources';
import type { Appointment, Client, PaymentMethod, TimeBlock, Treatment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { capitalize, formatCalendarDate, formatPrice, formatTime, todayISO } from '../utils/format';
import { STATUS_LABEL } from '../utils/status';
import { PAYMENT_OPTIONS, paymentLabel } from '../utils/payment';
import { formatPhone } from '../utils/phone';
import { WhatsAppButton } from '../components/WhatsAppButton';
import { ClientPicker } from '../components/ClientPicker';
import { MonthView, WeekView } from '../components/CalendarViews';
import { addDays, addMonths, weekRange } from '../utils/period';
import { useFeedback } from '../components/Feedback';
import type { ConfirmOptions } from '../components/Feedback';
import { validateForm } from '../utils/formValidation';

type View = 'day' | 'week' | 'month';

const VIEW_LABEL: Record<View, string> = { day: 'Dia', week: 'Semana', month: 'Mês' };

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
  };

  const week = weekRange(date);
  const subtitle =
    view === 'day'
      ? formatCalendarDate(date, { weekday: 'long', day: '2-digit', month: 'long' })
      : view === 'week'
        ? `${formatCalendarDate(week.from, { day: '2-digit', month: '2-digit' })} a ${formatCalendarDate(week.to, { day: '2-digit', month: '2-digit', year: 'numeric' })}`
        : formatCalendarDate(date, { month: 'long', year: 'numeric' });

  return (
    <div>
      <div style={styles.topHeader}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Agenda</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
            {capitalize(subtitle)}
          </p>
        </div>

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
      </div>

      <div style={styles.dateControlBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <button type="button" onClick={() => step(-1)} className="btn btn-secondary" style={styles.arrowButton} aria-label="Anterior">
            ‹
          </button>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="input-field"
            style={{ width: 'auto', padding: '0.45rem 0.75rem', fontWeight: 500 }}
          />
          <button type="button" onClick={() => step(1)} className="btn btn-secondary" style={styles.arrowButton} aria-label="Próximo">
            ›
          </button>
        </div>
        <button
          onClick={() => setDate(todayISO())}
          className="btn btn-secondary"
          style={{ padding: '0.45rem 0.8rem', fontSize: '0.8rem' }}
        >
          Hoje
        </button>
      </div>

      {view === 'day' && <DaySchedule date={date} />}
      {view === 'week' && <WeekView date={date} onOpenDay={openDay} />}
      {view === 'month' && <MonthView date={date} onOpenDay={openDay} />}
    </div>
  );
}

/** Agenda de um dia: atendimentos, bloqueios e formulários. */
function DaySchedule({ date }: { date: string }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);

  useEffect(() => {
    treatmentsApi.list().then(setTreatments).catch(() => {});
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [date]);

  // Conta as cargas: se a data mudar enquanto uma busca está em andamento,
  // a resposta antiga é descartada (senão a lista de outro dia sobrescreveria
  // a do dia escolhido).
  const loadCount = useRef(0);

  async function loadSchedule() {
    const current = ++loadCount.current;
    setLoading(true);
    setError('');
    try {
      const [appointmentList, blockList] = await Promise.all([
        appointmentsApi.listByDay(date),
        timeBlocksApi.list(date),
      ]);
      if (current !== loadCount.current) return;
      setAppointments(appointmentList);
      setTimeBlocks(blockList);
    } catch (err) {
      if (current !== loadCount.current) return;
      setError(errorMessage(err, 'Erro ao carregar agenda do dia.'));
    } finally {
      if (current === loadCount.current) setLoading(false);
    }
  }

  const { confirm, notify } = useFeedback();

  /** Pede confirmação na janela do app; a janela executa a ação e mostra o erro, se houver. */
  async function confirmAction(options: ConfirmOptions, successMessage: string) {
    if (await confirm(options)) {
      notify(successMessage);
      loadSchedule();
    }
  }

  const who = (appointment: Appointment) =>
    `${appointment.client?.name || 'Cliente'} às ${formatTime(appointment.startsAt)}`;

  const paymentChoice = (initial?: PaymentMethod | null): ConfirmOptions['choice'] => ({
    label: 'Forma de pagamento',
    options: PAYMENT_OPTIONS,
    initial: initial ?? undefined,
    requiredMessage: 'Escolha a forma de pagamento.',
  });

  const complete = (appointment: Appointment) =>
    confirmAction(
      {
        title: 'Concluir atendimento',
        message: `${who(appointment)} · ${formatPrice(appointment.chargedPrice)}`,
        choice: paymentChoice(),
        confirmLabel: 'Concluir',
        busyLabel: 'Concluindo...',
        action: (method) => appointmentsApi.complete(appointment.id, method as PaymentMethod),
        errorFallback: 'Erro ao concluir atendimento.',
      },
      'Atendimento concluído.',
    );

  const changePayment = (appointment: Appointment) =>
    confirmAction(
      {
        title: appointment.paymentMethod ? 'Alterar pagamento' : 'Informar pagamento',
        message: `${who(appointment)} · ${formatPrice(appointment.chargedPrice)}`,
        choice: paymentChoice(appointment.paymentMethod),
        confirmLabel: 'Salvar',
        busyLabel: 'Salvando...',
        action: (method) => appointmentsApi.complete(appointment.id, method as PaymentMethod),
        errorFallback: 'Erro ao salvar a forma de pagamento.',
      },
      'Forma de pagamento salva.',
    );

  const cancel = (appointment: Appointment) =>
    confirmAction(
      {
        title: 'Cancelar agendamento',
        message: `Cancelar o horário de ${who(appointment)}? O horário fica livre na agenda.`,
        confirmLabel: 'Sim, cancelar',
        busyLabel: 'Cancelando...',
        action: () => appointmentsApi.updateStatus(appointment.id, 'canceled'),
        errorFallback: 'Erro ao cancelar agendamento.',
      },
      'Agendamento cancelado.',
    );

  // O backend recusa se, enquanto estava cancelado, o horário foi ocupado.
  const reactivate = (appointment: Appointment) =>
    confirmAction(
      {
        title: 'Reativar agendamento',
        message: `Reativar o horário de ${who(appointment)}? Ele volta para a agenda como Agendado.`,
        confirmLabel: 'Reativar',
        busyLabel: 'Reativando...',
        action: () => appointmentsApi.updateStatus(appointment.id, 'scheduled'),
        errorFallback: 'Erro ao reativar agendamento.',
      },
      'Agendamento reativado.',
    );

  const removeTimeBlock = (block: TimeBlock) =>
    confirmAction(
      {
        title: 'Remover bloqueio',
        message: `Remover o bloqueio das ${formatTime(block.startsAt)} às ${formatTime(block.endsAt)}? O horário volta a ficar livre para agendamentos.`,
        confirmLabel: 'Remover bloqueio',
        busyLabel: 'Removendo...',
        action: () => timeBlocksApi.remove(block.id),
        errorFallback: 'Erro ao remover bloqueio.',
      },
      'Bloqueio removido.',
    );

  return (
    <div>
      <div style={{ ...styles.actionButtons, marginBottom: '1rem' }}>
        <button
          onClick={() => setShowAppointmentForm((v) => !v)}
          className="btn btn-primary"
          style={{ fontSize: '0.85rem', padding: '0.5rem 0.9rem' }}
        >
          {showAppointmentForm ? 'Fechar Formulário' : '+ Agendar'}
        </button>
        <button
          onClick={() => setShowBlockForm((v) => !v)}
          className="btn btn-outline"
          style={{ fontSize: '0.85rem', padding: '0.5rem 0.9rem' }}
        >
          {showBlockForm ? 'Fechar Bloqueio' : '🔒 Bloquear Horário'}
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {showBlockForm && (
        <NewTimeBlockForm
          date={date}
          onCreated={() => {
            setShowBlockForm(false);
            notify('Horário bloqueado.');
            loadSchedule();
          }}
          onCancel={() => setShowBlockForm(false)}
        />
      )}

      {showAppointmentForm && (
        <NewAppointmentForm
          date={date}
          treatments={treatments}
          onCreated={() => {
            setShowAppointmentForm(false);
            notify('Agendamento criado.');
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
                <button onClick={() => removeTimeBlock(block)} style={styles.unblockLink}>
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
                      {formatPhone(appointment.client.phone)}
                    </span>
                  )}
                  {appointment.status === 'scheduled' && <WhatsAppButton appointment={appointment} />}
                </div>
                <div style={styles.treatmentInfo}>
                  <span style={{ color: 'var(--color-primary)', fontWeight: 500 }}>{appointment.treatment.name}</span>
                  <span style={{ color: 'var(--color-text-muted)' }}>
                    {' '}· {formatPrice(appointment.chargedPrice)}
                    {appointment.status === 'completed' && ` · ${paymentLabel(appointment.paymentMethod)}`}
                  </span>
                </div>
                {appointment.notes && <p style={styles.notesText}>Obs: {appointment.notes}</p>}
              </div>

              <div style={styles.actionsColumn}>
                {appointment.status === 'scheduled' ? (
                  <>
                    <button onClick={() => complete(appointment)} className="btn btn-primary" style={styles.completeButton}>
                      ✓ Concluir
                    </button>
                    <button onClick={() => cancel(appointment)} className="btn btn-danger-outline" style={styles.smallButton}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <>
                    <span className={`badge badge-${appointment.status}`}>{STATUS_LABEL[appointment.status]}</span>
                    {appointment.status === 'completed' && (
                      <button onClick={() => changePayment(appointment)} className="btn btn-outline" style={styles.smallButton}>
                        {appointment.paymentMethod ? 'Alterar pagamento' : 'Informar pagamento'}
                      </button>
                    )}
                    {appointment.status === 'canceled' && (
                      <button onClick={() => reactivate(appointment)} className="btn btn-outline" style={styles.smallButton}>
                        Reativar
                      </button>
                    )}
                  </>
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

    const invalid = validateForm(e.currentTarget as HTMLFormElement);
    if (invalid) {
      setError(invalid);
      return;
    }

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
    <form onSubmit={handleSubmit} noValidate className="card" style={styles.formBox}>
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
  treatments,
  onCreated,
  onCancel,
}: {
  date: string;
  treatments: Treatment[];
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [client, setClient] = useState<Client | null>(null);
  const [treatmentId, setTreatmentId] = useState('');
  const [time, setTime] = useState('09:00');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!client) {
      setError('Busque e selecione a cliente.');
      return;
    }
    const invalid = validateForm(e.currentTarget as HTMLFormElement);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    try {
      await appointmentsApi.create({
        clientId: client.id,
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
    <form onSubmit={handleSubmit} noValidate className="card" style={styles.formBox}>
      <div style={styles.formBoxHeader}>
        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-primary)' }}>
          Agendar Atendimento Manualmente
        </h4>
        <button type="button" onClick={onCancel} style={styles.closeButton}>✕</button>
      </div>

      <div style={styles.formRow}>
        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">Cliente</label>
          <ClientPicker selected={client} onSelect={setClient} />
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
    flexDirection: 'column' as const,
    alignItems: 'center',
    textAlign: 'center' as const,
    marginBottom: '1rem',
    gap: '0.75rem',
  },
  viewToggle: {
    display: 'inline-flex',
    padding: '3px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-full)',
  },
  viewOption: (selected: boolean) => ({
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
  arrowButton: {
    padding: '0.35rem 0.7rem',
    fontSize: '1rem',
    lineHeight: 1,
  },
  actionButtons: {
    display: 'flex',
    justifyContent: 'center',
    gap: '0.5rem',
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
