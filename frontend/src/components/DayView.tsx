import { useEffect, useRef, useState } from 'react';
import { appointmentsApi, timeBlocksApi, treatmentsApi } from '../api/resources';
import type { Appointment, PaymentMethod, TimeBlock, Treatment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatPrice, formatTime } from '../utils/format';
import { PAYMENT_OPTIONS } from '../utils/payment';
import { activeOnly } from '../utils/useAppointmentsByDay';
import { useOverlapConfirm } from '../utils/useOverlapConfirm';
import { DayTimeline } from './DayTimeline';
import { useFeedback } from './Feedback';
import type { ConfirmOptions } from './Feedback';
import { Loading } from './ListStatus';
import { NewAppointmentForm } from './NewAppointmentForm';
import { NewTimeBlockForm } from './NewTimeBlockForm';
import { WhatsAppButton } from './WhatsAppButton';

/** Agenda de um dia: linha do tempo, cancelados e formulários. */
export function DayView({ date }: { date: string }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  // Dia das listas acima: ao trocar de data, espera as novas; ao recarregar, mantém a tela.
  const [loadedDate, setLoadedDate] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState<'appointment' | 'block' | null>(null);
  const [pickedTime, setPickedTime] = useState<number | null>(null);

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
    setError('');
    try {
      const [appointmentList, blockList] = await Promise.all([
        appointmentsApi.listByDay(date),
        timeBlocksApi.list(date),
      ]);
      if (current !== loadCount.current) return;
      setAppointments(appointmentList);
      setTimeBlocks(blockList);
      setLoadedDate(date);
    } catch (err) {
      if (current !== loadCount.current) return;
      setError(errorMessage(err, 'Erro ao carregar agenda do dia.'));
    }
  }

  const { confirm, notify } = useFeedback();
  const confirmOverlap = useOverlapConfirm();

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

  // Se, enquanto estava cancelado, o horário foi ocupado, pergunta se é encaixe.
  async function reactivate(appointment: Appointment) {
    const confirmed = await confirm({
      title: 'Reativar agendamento',
      message: `Reativar o horário de ${who(appointment)}? Ele volta para a agenda como Agendado.`,
      confirmLabel: 'Reativar',
    });
    if (!confirmed) return;
    try {
      const saved = await confirmOverlap((allowOverlap) =>
        appointmentsApi.updateStatus(appointment.id, 'scheduled', allowOverlap),
      );
      if (!saved) return;
      notify('Agendamento reativado.');
      loadSchedule();
    } catch (err) {
      notify(errorMessage(err, 'Erro ao reativar agendamento.'), 'error');
    }
  }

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

  const loading = loadedDate !== date;
  const active = activeOnly(appointments);
  const canceled = appointments.filter((a) => a.status === 'canceled');
  const expected = active.reduce((sum, a) => sum + Number(a.chargedPrice), 0);

  const openAppointmentForm = (minutes: number | null) => {
    setPickedTime(minutes);
    setForm('appointment');
    window.scrollTo({ top: 0 });
  };

  const formDone = (message: string) => {
    setForm(null);
    notify(message);
    loadSchedule();
  };

  if (form === 'appointment') {
    return (
      <NewAppointmentForm
        date={date}
        treatments={treatments}
        appointments={active}
        timeBlocks={timeBlocks}
        loading={loading}
        initialTime={pickedTime}
        onCreated={() => formDone('Agendamento criado.')}
        onCancel={() => setForm(null)}
      />
    );
  }

  return (
    <div>
      {error && <div className="alert-error">{error}</div>}

      {form === 'block' && (
        <NewTimeBlockForm date={date} onCreated={() => formDone('Horário bloqueado.')} onCancel={() => setForm(null)} />
      )}

      {loading && !error && <Loading label="Carregando atendimentos..." />}

      {!loading && (
        <>
          <div style={styles.summary}>
            <span>
              {active.length === 0 ? 'Nenhum atendimento' : `${active.length} atendimento(s) · ${formatPrice(expected)} previstos`}
            </span>
            {form === null && (
              <button type="button" onClick={() => setForm('block')} style={styles.blockLink}>
                Bloquear horário
              </button>
            )}
          </div>

          <DayTimeline
            key={date}
            date={date}
            appointments={active}
            timeBlocks={timeBlocks}
            onPickTime={openAppointmentForm}
            renderActions={(appointment) =>
              appointment.status === 'scheduled' ? (
                <>
                  <button type="button" onClick={() => complete(appointment)} className="btn btn-primary" style={{ ...styles.action, ...styles.complete }}>
                    Concluir
                  </button>
                  <button type="button" onClick={() => cancel(appointment)} className="btn btn-danger-outline" style={styles.action}>
                    Cancelar
                  </button>
                  <WhatsAppButton appointment={appointment} large />
                </>
              ) : (
                <button type="button" onClick={() => changePayment(appointment)} className="btn btn-outline" style={styles.action}>
                  {appointment.paymentMethod ? 'Alterar pagamento' : 'Informar pagamento'}
                </button>
              )
            }
            renderBlockActions={(block) => (
              <button type="button" onClick={() => removeTimeBlock(block)} className="btn btn-outline" style={styles.action}>
                Desbloquear
              </button>
            )}
          />

          {canceled.length > 0 && (
            <section style={styles.canceled}>
              <h3 style={styles.canceledTitle}>Cancelados</h3>
              {canceled.map((appointment) => (
                <div key={appointment.id} style={styles.canceledItem}>
                  <span style={{ minWidth: 0 }}>
                    {formatTime(appointment.startsAt)} · {appointment.client?.name || 'Cliente'} · {appointment.treatment.name}
                  </span>
                  <button type="button" onClick={() => reactivate(appointment)} className="btn btn-outline" style={styles.reactivate}>
                    Reativar
                  </button>
                </div>
              ))}
            </section>
          )}

          {/* Espaço para o botão fixo não cobrir o fim da lista */}
          <div style={{ height: '7rem' }} />
          <button type="button" onClick={() => openAppointmentForm(null)} className="btn btn-primary" style={styles.newButton}>
            + Agendar
          </button>
        </>
      )}
    </div>
  );
}

const styles = {
  summary: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    marginBottom: '0.5rem',
  },
  blockLink: {
    minHeight: '40px',
    padding: '0 0.75rem',
    border: 'none',
    background: 'none',
    color: 'var(--color-text-secondary)',
    fontFamily: 'var(--font-family)',
    fontSize: '0.83rem',
    textDecoration: 'underline',
    cursor: 'pointer',
  },
  action: {
    flex: 1,
    minHeight: '44px',
    padding: '0 0.5rem',
    fontSize: '0.88rem',
    background: '#FFFFFF',
  },
  complete: {
    background: '#166534',
    borderColor: '#166534',
  },
  canceled: {
    marginTop: '1.75rem',
  },
  canceledTitle: {
    textAlign: 'center' as const,
    fontSize: '0.9rem',
    color: 'var(--badge-canceled-text)',
    marginBottom: '0.5rem',
  },
  canceledItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.5rem 0',
    borderTop: '1px solid var(--color-border)',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
  },
  reactivate: {
    minHeight: '44px',
    padding: '0 0.9rem',
    fontSize: '0.83rem',
    flex: 'none',
  },
  newButton: {
    position: 'fixed' as const,
    right: 'max(0.9rem, calc(50vw - 325px))',
    bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
    height: '52px',
    padding: '0 1.4rem',
    borderRadius: 'var(--radius-full)',
    fontSize: '0.95rem',
    fontWeight: 600,
    boxShadow: '0 6px 18px rgba(0, 0, 0, 0.2)',
    zIndex: 50,
  },
};
