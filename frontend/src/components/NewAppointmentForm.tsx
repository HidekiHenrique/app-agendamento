import { useState } from 'react';
import { appointmentsApi } from '../api/resources';
import type { Appointment, Client, TimeBlock, Treatment } from '../api/types';
import { formatPriceShort, todayISO } from '../utils/format';
import { CLOSING_TIME, formatMinutes, listSlots, minutesOf, overlaps, parseMinutes } from '../utils/timeline';
import { useFormSubmit } from '../utils/useFormSubmit';
import { useOverlapConfirm } from '../utils/useOverlapConfirm';
import { ClientPicker } from './ClientPicker';
import { Loading } from './ListStatus';

const NOON = 12 * 60;

/** Novo atendimento: cliente, serviço e horário, tudo por toque. */
export function NewAppointmentForm({
  date,
  treatments,
  appointments,
  timeBlocks,
  loading,
  initialTime,
  onCreated,
  onCancel,
}: {
  date: string;
  treatments: Treatment[];
  /** Atendimentos do dia, sem os cancelados. */
  appointments: Appointment[];
  timeBlocks: TimeBlock[];
  /** A agenda do dia ainda está carregando: não dá para dizer o que está livre. */
  loading: boolean;
  /** Horário do vão livre tocado na agenda, em minutos. */
  initialTime: number | null;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [client, setClient] = useState<Client | null>(null);
  const [treatment, setTreatment] = useState<Treatment | null>(null);
  const [time, setTime] = useState(initialTime);
  const [typing, setTyping] = useState(false);
  const confirmOverlap = useOverlapConfirm();

  const busy = appointments.map((appointment) => {
    const start = minutesOf(appointment.startsAt, date);
    return { start, end: start + appointment.durationMin, appointment };
  });
  const duration = treatment?.durationMin ?? 0;
  const { free, overlapping } = listSlots(duration, {
    busy,
    blocked: timeBlocks.map((b) => ({ start: minutesOf(b.startsAt, date), end: minutesOf(b.endsAt, date) })),
    notBefore: date === todayISO() ? minutesOf(new Date().toISOString(), date) : 0,
  });
  const periods = [
    { label: 'Manhã', slots: free.filter((m) => m < NOON) },
    { label: 'Tarde', slots: free.filter((m) => m >= NOON && m < CLOSING_TIME) },
    { label: 'Depois das 18h', slots: free.filter((m) => m >= CLOSING_TIME) },
  ].filter(({ slots }) => slots.length > 0);

  const conflicts =
    treatment && time !== null ? busy.filter((b) => overlaps({ start: time, end: time + duration }, b)) : [];

  const { saving, error, handleSubmit } = useFormSubmit({
    validate: () => {
      if (!client) return 'Busque e selecione a cliente.';
      if (!treatment) return 'Escolha o serviço.';
      if (loading) return 'Aguarde a agenda do dia carregar.';
      return time === null ? 'Escolha o horário.' : null;
    },
    save: async () => {
      const create = (allowOverlap: boolean) =>
        appointmentsApi.create({
          clientId: client!.id,
          treatmentId: treatment!.id,
          startsAt: `${date}T${formatMinutes(time!)}:00`,
          allowOverlap,
        });
      // Encaixe já avisado na tela não pergunta de novo; a janela fica para
      // quando a agenda mudou depois de carregada.
      if (conflicts.length > 0) await create(true);
      else if (!(await confirmOverlap(create))) return;
      onCreated();
    },
    errorFallback: 'Erro ao agendar horário.',
  });

  const timeChip = (minutes: number, isOverlap = false) => (
    <button
      key={minutes}
      type="button"
      aria-pressed={time === minutes}
      onClick={() => setTime(minutes)}
      className={`chip chip-time ${isOverlap ? 'chip-overlap' : ''}`}
    >
      {formatMinutes(minutes)}
    </button>
  );

  const submitLabel =
    treatment && time !== null
      ? `${conflicts.length > 0 ? 'Encaixar' : 'Agendar'} das ${formatMinutes(time)} às ${formatMinutes(time + duration)}`
      : 'Agendar';

  return (
    <form onSubmit={handleSubmit} noValidate style={styles.form}>
      <div style={styles.header}>
        <h3 style={styles.title}>Novo atendimento</h3>
        <button type="button" onClick={onCancel} className="btn btn-secondary" style={styles.closeButton} aria-label="Fechar formulário">
          ✕
        </button>
      </div>

      <section>
        <h4 style={styles.sectionTitle}>Cliente</h4>
        <ClientPicker selected={client} onSelect={setClient} centered />
      </section>

      <section>
        <h4 style={styles.sectionTitle}>Serviço</h4>
        {treatment ? (
          <div style={styles.selected}>
            <span>
              <strong>{treatment.name}</strong>
              <span style={styles.muted}> · {treatment.durationMin} min · {formatPriceShort(treatment.price)}</span>
            </span>
            <button type="button" onClick={() => setTreatment(null)} style={styles.link}>
              Trocar
            </button>
          </div>
        ) : (
          <div className="chip-grid">
            {treatments.map((option) => (
              <button key={option.id} type="button" onClick={() => setTreatment(option)} className="chip">
                {option.name}
                <span style={{ ...styles.muted, display: 'block' }}>{option.durationMin} min</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {treatment && loading && <Loading label="Carregando horários..." />}

      {treatment && !loading && (
        <>
          <section>
            <h4 style={styles.sectionTitle}>Horários livres</h4>
            {periods.length === 0 && <p style={styles.muted}>Nenhum horário livre para esse serviço neste dia.</p>}
            {periods.map(({ label, slots }) => (
              <div key={label} style={styles.period}>
                <p style={styles.muted}>{label}</p>
                <div className="chip-group">{slots.map((minutes) => timeChip(minutes))}</div>
              </div>
            ))}
          </section>

          {overlapping.length > 0 && (
            <section>
              <h4 style={{ ...styles.sectionTitle, marginBottom: 0 }}>Encaixar durante outro atendimento</h4>
              <p style={{ ...styles.muted, marginBottom: '0.5rem' }}>Sobrepõe outra cliente</p>
              <div className="chip-group">{overlapping.map((minutes) => timeChip(minutes, true))}</div>
            </section>
          )}

          <section>
            {typing ? (
              <>
                <h4 style={styles.sectionTitle}>Outro horário</h4>
                <input
                  type="time"
                  value={time === null ? '' : formatMinutes(time)}
                  onChange={(e) => setTime(e.target.value ? parseMinutes(e.target.value) : null)}
                  aria-label="Outro horário"
                  className="input-field"
                  style={styles.timeInput}
                />
              </>
            ) : (
              <button type="button" onClick={() => setTyping(true)} style={styles.link}>
                Digitar outro horário
              </button>
            )}
          </section>
        </>
      )}

      <div style={styles.footer}>
        {error && <div className="alert-error" style={{ margin: 0 }}>{error}</div>}
        {conflicts.length > 0 && (
          <div style={styles.warning}>
            Sobrepõe{' '}
            {conflicts
              .map((c) => `${c.appointment.client?.name || 'Cliente'}, ${c.appointment.treatment.name} (${formatMinutes(c.start)} às ${formatMinutes(c.end)})`)
              .join('; ')}
            .
          </div>
        )}
        <button type="submit" disabled={saving} className="btn btn-primary" style={styles.submit}>
          {saving ? 'Salvando...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

const styles = {
  form: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '1.25rem',
    marginTop: '0.75rem',
    textAlign: 'center' as const,
  },
  header: {
    position: 'relative' as const,
    padding: '0 3rem',
    minHeight: '44px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    margin: 0,
    fontSize: '1.2rem',
    fontWeight: 600,
    color: 'var(--color-primary)',
  },
  closeButton: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    width: '44px',
    height: '44px',
    padding: 0,
  },
  sectionTitle: {
    margin: '0 0 0.5rem',
    fontSize: '0.9rem',
    fontWeight: 600,
  },
  muted: {
    margin: 0,
    fontSize: '0.83rem',
    color: 'var(--color-text-muted)',
  },
  selected: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '0 0.5rem',
    padding: '0.35rem 0.75rem',
    background: 'var(--color-primary-subtle)',
    border: '1px solid var(--color-primary-border)',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.9rem',
  },
  link: {
    minHeight: '36px',
    border: 'none',
    background: 'none',
    color: 'var(--color-primary)',
    fontFamily: 'var(--font-family)',
    fontSize: '0.83rem',
    fontWeight: 600,
    textDecoration: 'underline',
    cursor: 'pointer',
  },
  period: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.4rem',
    marginBottom: '0.75rem',
  },
  timeInput: {
    width: 'auto',
    minWidth: '140px',
    margin: '0 auto',
    textAlign: 'center' as const,
    fontSize: '1rem',
  },
  footer: {
    position: 'sticky' as const,
    bottom: 0,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.5rem',
    padding: '0.75rem 0 calc(0.75rem + env(safe-area-inset-bottom, 0px))',
    background: '#FFFFFF',
    borderTop: '1px solid var(--color-border)',
  },
  warning: {
    padding: '0.5rem 0.75rem',
    background: 'var(--badge-overlap-bg)',
    border: '1px solid var(--badge-overlap-border)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--badge-overlap-text)',
    fontSize: '0.83rem',
  },
  submit: {
    width: '100%',
    minHeight: '50px',
    borderRadius: 'var(--radius-full)',
    fontSize: '0.95rem',
    fontWeight: 600,
  },
};
