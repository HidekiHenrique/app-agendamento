import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { treatmentsApi } from '../api/resources';
import type { Treatment } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatPrice } from '../utils/format';
import { useFeedback } from '../components/Feedback';
import { validateForm } from '../utils/formValidation';

/** Catálogo de serviços/procedimentos (visão da administradora). */
export function TreatmentsPage() {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const { notify } = useFeedback();

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setTreatments(await treatmentsApi.list());
    } catch (err) {
      setError(errorMessage(err, 'Erro ao carregar procedimentos.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div style={styles.topHeader}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Procedimentos & Serviços</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
            Gerencie o catálogo de serviços, duração e valores
          </p>
        </div>

        <button
          onClick={() => setShowForm((v) => !v)}
          className="btn btn-primary"
          style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
        >
          {showForm ? 'Fechar' : '+ Novo Procedimento'}
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {showForm && (
        <NewTreatmentForm
          onCreated={() => {
            setShowForm(false);
            notify('Serviço cadastrado.');
            load();
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      {loading && (
        <div style={styles.loadingBox}>
          <span className="spinner" />
          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Carregando procedimentos...</span>
        </div>
      )}

      <div style={styles.list}>
        {!loading && treatments.length === 0 && (
          <div style={styles.emptyBox}>
            <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
              Nenhum serviço cadastrado ainda.
            </p>
          </div>
        )}

        {treatments.map((treatment) => (
          <TreatmentItem key={treatment.id} treatment={treatment} onUpdated={load} />
        ))}
      </div>
    </div>
  );
}

function NewTreatmentForm({ onCreated, onCancel }: { onCreated: () => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [durationMin, setDurationMin] = useState('30');
  const [price, setPrice] = useState('');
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
    setSaving(true);
    try {
      await treatmentsApi.create({
        name: name.trim(),
        durationMin: Number(durationMin),
        price: Number(price),
      });
      onCreated();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao criar serviço.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card" style={styles.formBox}>
      <div style={styles.formBoxHeader}>
        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-primary)' }}>
          Cadastrar Novo Procedimento
        </h4>
        <button type="button" onClick={onCancel} style={styles.closeButton}>✕</button>
      </div>

      <div style={styles.formRow}>
        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">Nome do Serviço / Procedimento</label>
          <input
            placeholder="Ex: Depilação Completa, Massagem Relaxante"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
            className="input-field"
          />
        </div>

        <div className="input-group" style={{ flex: '1 1 110px', margin: 0 }}>
          <label className="input-label">Duração (min)</label>
          <input
            type="number"
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            required
            min={5}
            max={600}
            className="input-field"
          />
        </div>

        <div className="input-group" style={{ flex: '1 1 110px', margin: 0 }}>
          <label className="input-label">Valor (R$)</label>
          <input
            type="number"
            placeholder="0.00"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            min={0}
            step="0.01"
            className="input-field"
          />
        </div>
      </div>

      {error && <div className="alert-error" style={{ margin: '0.75rem 0 0' }}>{error}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <button type="button" onClick={onCancel} className="btn btn-secondary">Cancelar</button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Salvando...' : 'Salvar Procedimento'}
        </button>
      </div>
    </form>
  );
}

function TreatmentItem({ treatment, onUpdated }: { treatment: Treatment; onUpdated: () => void }) {
  const [editing, setEditing] = useState(false);
  const [durationMin, setDurationMin] = useState(String(treatment.durationMin));
  const [price, setPrice] = useState(String(treatment.price));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { confirm, notify } = useFeedback();

  async function save() {
    setError('');
    setSaving(true);
    try {
      await treatmentsApi.update(treatment.id, {
        durationMin: Number(durationMin),
        price: Number(price),
      });
      setEditing(false);
      notify('Alterações salvas.');
      onUpdated();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao salvar alterações.'));
    } finally {
      setSaving(false);
    }
  }

  async function deactivate() {
    const ok = await confirm({
      title: 'Desativar serviço',
      message: `Desativar "${treatment.name}"? Ele deixa de aparecer para novos agendamentos; os já marcados continuam.`,
      confirmLabel: 'Desativar',
      busyLabel: 'Desativando...',
      action: () => treatmentsApi.deactivate(treatment.id),
      errorFallback: 'Erro ao desativar serviço.',
    });
    if (ok) {
      notify('Serviço desativado.');
      onUpdated();
    }
  }

  if (!editing) {
    return (
      <div className="card" style={styles.itemCard}>
        <div>
          <h4 style={styles.treatmentTitle}>{treatment.name}</h4>
          <span style={styles.treatmentMeta}>
            {treatment.durationMin} min · <strong style={{ color: 'var(--color-primary)' }}>{formatPrice(treatment.price)}</strong>
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setEditing(true)} className="btn btn-secondary" style={styles.actionButton}>
            Editar
          </button>
          <button onClick={deactivate} className="btn btn-danger-outline" style={styles.actionButton}>
            Desativar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ ...styles.itemCard, border: '1.5px solid var(--color-primary-border)' }}>
      <div style={{ flex: 1 }}>
        <h4 style={styles.treatmentTitle}>{treatment.name}</h4>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginTop: '0.4rem', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
            Duração:
            <input
              type="number"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              className="input-field"
              style={{ width: '70px', padding: '0.35rem 0.5rem', display: 'inline-block', marginLeft: '0.3rem' }}
            /> min
          </label>

          <label style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
            Valor: R$
            <input
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="input-field"
              style={{ width: '85px', padding: '0.35rem 0.5rem', display: 'inline-block', marginLeft: '0.3rem' }}
            />
          </label>
        </div>
        {error && <div className="alert-error" style={{ margin: '0.6rem 0 0' }}>{error}</div>}
      </div>

      <div style={{ display: 'flex', gap: '0.4rem', alignSelf: 'flex-start' }}>
        <button onClick={save} disabled={saving} className="btn btn-primary" style={styles.actionButton}>
          {saving ? '...' : 'Salvar'}
        </button>
        <button onClick={() => setEditing(false)} className="btn btn-secondary" style={styles.actionButton}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

const styles = {
  topHeader: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    textAlign: 'center' as const,
    marginBottom: '1.5rem',
    borderBottom: '1px solid var(--color-border-subtle)',
    paddingBottom: '0.75rem',
    gap: '0.75rem',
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
  list: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.75rem',
  },
  itemCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1rem 1.25rem',
    flexWrap: 'wrap' as const,
    gap: '0.75rem',
  },
  treatmentTitle: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
    margin: 0,
  },
  treatmentMeta: {
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    marginTop: '0.2rem',
    display: 'inline-block',
  },
  actionButton: {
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
