import { useState } from 'react';
import { timeBlocksApi } from '../api/resources';
import { useFormSubmit } from '../utils/useFormSubmit';
import { FormCard, FormRow } from './FormCard';

/** Bloqueia um período do dia (almoço, consulta...). */
export function NewTimeBlockForm({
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

  const { saving, error, handleSubmit } = useFormSubmit({
    validate: () => (endTime <= startTime ? 'O horário final deve ser posterior ao horário inicial.' : null),
    save: async () => {
      await timeBlocksApi.create({
        startsAt: `${date}T${startTime}:00`,
        endsAt: `${date}T${endTime}:00`,
        reason: reason.trim() || undefined,
      });
      onCreated();
    },
    errorFallback: 'Erro ao criar bloqueio.',
  });

  return (
    <FormCard
      title="Bloquear Horário / Indisponibilidade"
      submitLabel="Salvar Bloqueio"
      saving={saving}
      error={error}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <FormRow>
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
      </FormRow>
    </FormCard>
  );
}
