import { useEffect, useState } from 'react';
import { appointmentsApi, treatmentsApi } from '../api/resources';
import type { Treatment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatCalendarDate, formatPrice, todayISO } from '../utils/format';
import logoSvg from '../assets/logo.svg';

/** Agendamento feito pela própria cliente. */
export function BookAppointmentPage({ onBooked }: { onBooked: () => void }) {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [selectedTreatment, setSelectedTreatment] = useState<Treatment | null>(null);
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingTreatments, setLoadingTreatments] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState(false);

  useEffect(() => {
    treatmentsApi
      .list()
      .then((list) => {
        setTreatments(list);
        setSelectedTreatment(list[0] ?? null);
      })
      .catch((err) => setError(errorMessage(err, 'Erro ao carregar serviços.')))
      .finally(() => setLoadingTreatments(false));
  }, []);

  useEffect(() => {
    setSelectedTime('');
    if (!selectedTreatment || !date) {
      setSlots([]);
      return;
    }

    setLoadingSlots(true);
    appointmentsApi
      .getAvailableSlots(selectedTreatment.id, date)
      .then((res) => setSlots(res.slots))
      .catch((err) => setError(errorMessage(err, 'Erro ao buscar horários.')))
      .finally(() => setLoadingSlots(false));
  }, [selectedTreatment, date]);

  async function handleConfirm() {
    if (!selectedTreatment || !date || !selectedTime) {
      setError('Por favor, selecione um serviço, uma data e um horário.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await appointmentsApi.createMine({
        treatmentId: selectedTreatment.id,
        startsAt: `${date}T${selectedTime}:00`,
        notes: notes.trim() || undefined,
      });
      setBooked(true);
    } catch (err) {
      setError(errorMessage(err, 'Erro ao confirmar agendamento.'));
    } finally {
      setSaving(false);
    }
  }

  if (booked && selectedTreatment) {
    return (
      <div style={styles.successWrapper}>
        <div className="card" style={styles.successCard}>
          <div style={styles.successIconWrapper}>
            <img src={logoSvg} alt="Espaço Selma Sanches" style={{ width: '40px', height: '40px' }} />
          </div>
          <h2 style={{ color: 'var(--color-primary)', fontSize: '1.4rem', marginBottom: '0.4rem' }}>
            Agendamento Confirmado!
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Seu atendimento foi reservado com carinho no <strong>Espaço Selma Sanches</strong>.
          </p>

          <div style={styles.detailsBox}>
            <div style={styles.detailRow}>
              <span style={{ color: 'var(--color-text-muted)' }}>Procedimento:</span>
              <strong>{selectedTreatment.name}</strong>
            </div>
            <div style={styles.detailRow}>
              <span style={{ color: 'var(--color-text-muted)' }}>Data:</span>
              <strong>{formatCalendarDate(date, { dateStyle: 'long' })}</strong>
            </div>
            <div style={styles.detailRow}>
              <span style={{ color: 'var(--color-text-muted)' }}>Horário:</span>
              <strong style={{ color: 'var(--color-primary)', fontSize: '1.05rem' }}>{selectedTime}</strong>
            </div>
            <div style={styles.detailRow}>
              <span style={{ color: 'var(--color-text-muted)' }}>Duração / Valor:</span>
              <span>{selectedTreatment.durationMin} min · {formatPrice(selectedTreatment.price)}</span>
            </div>
          </div>

          <button onClick={onBooked} className="btn btn-primary" style={{ width: '100%' }}>
            Ver Meus Agendamentos
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={styles.pageHeader}>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Novo Agendamento</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
          Escolha o procedimento e o melhor horário para seu atendimento
        </p>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {/* 1. Escolha do Serviço */}
      <section style={styles.section}>
        <div style={styles.stepHeader}>
          <span style={styles.stepNumber}>1</span>
          <span style={styles.stepTitle}>Selecione o Procedimento</span>
        </div>

        {loadingTreatments ? (
          <div style={styles.loadingBox}>
            <span className="spinner" />
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Carregando procedimentos...</span>
          </div>
        ) : (
          <div style={styles.servicesGrid}>
            {treatments.map((treatment) => {
              const selected = selectedTreatment?.id === treatment.id;
              return (
                <div key={treatment.id} onClick={() => setSelectedTreatment(treatment)} style={styles.serviceCard(selected)}>
                  <div style={styles.serviceCardHeader}>
                    <span style={styles.serviceName(selected)}>{treatment.name}</span>
                    {selected && <span style={styles.checkBadge}>✓</span>}
                  </div>
                  <div style={styles.serviceDetails}>
                    <span style={styles.serviceDuration}>{treatment.durationMin} min</span>
                    <span style={styles.servicePrice(selected)}>{formatPrice(treatment.price)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Escolha da Data */}
      <section style={styles.section}>
        <div style={styles.stepHeader}>
          <span style={styles.stepNumber}>2</span>
          <span style={styles.stepTitle}>Escolha a Data</span>
        </div>
        <div style={{ maxWidth: '240px' }}>
          <input
            type="date"
            min={todayISO()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field"
            style={{ fontWeight: 500 }}
          />
        </div>
      </section>

      {/* 3. Grade de Horários */}
      <section style={styles.section}>
        <div style={styles.stepHeader}>
          <span style={styles.stepNumber}>3</span>
          <span style={styles.stepTitle}>Horários Disponíveis</span>
        </div>

        {loadingSlots && (
          <div style={styles.loadingBox}>
            <span className="spinner" />
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Verificando horários livres...</span>
          </div>
        )}

        {!loadingSlots && slots.length === 0 && (
          <div style={styles.emptyBox}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
              Nenhum horário livre encontrado para este dia. Por favor, escolha outra data.
            </p>
          </div>
        )}

        {!loadingSlots && slots.length > 0 && (
          <div style={styles.timeChipsGrid}>
            {slots.map((slot) => (
              <button key={slot} type="button" onClick={() => setSelectedTime(slot)} style={styles.timeChip(selectedTime === slot)}>
                {slot}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 4. Observações */}
      <section style={styles.section}>
        <div style={styles.stepHeader}>
          <span style={styles.stepNumber}>4</span>
          <span style={styles.stepTitle}>Observações (opcional)</span>
        </div>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          placeholder="Alguma preferência, aviso ou detalhe para a profissional?"
          className="input-field"
          style={{ resize: 'vertical' }}
        />
      </section>

      {/* Confirmação */}
      <div style={styles.confirmContainer}>
        {selectedTreatment && selectedTime && (
          <div style={styles.summaryBar}>
            <span>Resumo: <strong>{selectedTreatment.name}</strong> às <strong>{selectedTime}</strong></span>
            <span style={{ color: 'var(--color-primary)', fontWeight: 600 }}>{formatPrice(selectedTreatment.price)}</span>
          </div>
        )}
        <button
          onClick={handleConfirm}
          disabled={saving || !selectedTime || !selectedTreatment}
          className="btn btn-primary"
          style={{ width: '100%', padding: '0.85rem', fontSize: '1rem' }}
        >
          {saving ? (
            <>
              <span className="spinner" style={{ width: '16px', height: '16px', borderTopColor: '#fff' }} />
              <span>Confirmando seu agendamento...</span>
            </>
          ) : (
            'Confirmar Agendamento'
          )}
        </button>
      </div>
    </div>
  );
}

const styles = {
  pageHeader: {
    marginBottom: '1.5rem',
    borderBottom: '1px solid var(--color-border-subtle)',
    paddingBottom: '0.75rem',
  },
  section: {
    marginBottom: '1.75rem',
  },
  stepHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    marginBottom: '0.75rem',
  },
  stepNumber: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary-subtle)',
    color: 'var(--color-primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.8rem',
    fontWeight: 600,
    border: '1px solid var(--color-primary-border)',
  },
  stepTitle: {
    fontSize: '0.95rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
  },
  servicesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    gap: '0.75rem',
  },
  serviceCard: (selected: boolean) => ({
    background: selected ? 'var(--color-primary-subtle)' : '#FFFFFF',
    border: selected ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)',
    padding: '0.9rem',
    cursor: 'pointer',
    transition: 'var(--transition)',
    display: 'flex',
    flexDirection: 'column' as const,
    justifyContent: 'space-between',
    boxShadow: selected ? 'var(--shadow-primary)' : 'var(--shadow-sm)',
  }),
  serviceCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '0.4rem',
    marginBottom: '0.5rem',
  },
  serviceName: (selected: boolean) => ({
    fontSize: '0.9rem',
    fontWeight: 600,
    color: selected ? 'var(--color-primary)' : 'var(--color-text-main)',
    lineHeight: 1.3,
  }),
  checkBadge: {
    fontSize: '0.75rem',
    background: 'var(--color-primary)',
    color: '#fff',
    borderRadius: '50%',
    width: '18px',
    height: '18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  serviceDetails: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.8rem',
  },
  serviceDuration: {
    color: 'var(--color-text-muted)',
    fontSize: '0.75rem',
  },
  servicePrice: (selected: boolean) => ({
    fontWeight: 600,
    color: selected ? 'var(--color-primary)' : 'var(--color-text-secondary)',
  }),
  timeChipsGrid: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '0.5rem',
  },
  timeChip: (selected: boolean) => ({
    border: selected ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
    background: selected ? 'var(--color-primary)' : 'var(--color-surface)',
    color: selected ? '#FFFFFF' : 'var(--color-text-main)',
    fontWeight: selected ? 600 : 500,
    fontSize: '0.85rem',
    padding: '0.5rem 0.85rem',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    transition: 'var(--transition)',
    fontFamily: 'var(--font-family)',
    boxShadow: selected ? 'var(--shadow-primary)' : 'none',
  }),
  loadingBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '1rem',
    background: 'var(--color-surface)',
    borderRadius: 'var(--radius-sm)',
  },
  emptyBox: {
    padding: '1.25rem',
    textAlign: 'center' as const,
    background: 'var(--color-surface)',
    borderRadius: 'var(--radius-sm)',
    border: '1px dashed var(--color-border)',
  },
  confirmContainer: {
    marginTop: '2rem',
    paddingTop: '1.25rem',
    borderTop: '1px solid var(--color-border)',
  },
  summaryBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.85rem',
    marginBottom: '0.75rem',
    padding: '0.6rem 0.85rem',
    background: 'var(--color-surface)',
    borderRadius: 'var(--radius-sm)',
  },
  successWrapper: {
    display: 'flex',
    justifyContent: 'center',
    padding: '1.5rem 0',
  },
  successCard: {
    width: '100%',
    maxWidth: '440px',
    textAlign: 'center' as const,
    padding: '2.2rem 1.75rem',
  },
  successIconWrapper: {
    width: '72px',
    height: '72px',
    borderRadius: '50%',
    background: 'var(--color-primary-subtle)',
    border: '1px solid var(--color-primary-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 1.25rem',
  },
  detailsBox: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '1rem',
    marginBottom: '1.5rem',
    textAlign: 'left' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.5rem',
  },
  detailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
  },
};
