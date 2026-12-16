import type { FormEventHandler, ReactNode } from 'react';

/** Moldura dos formulários do painel: título, ✕, campos, erro e botões. */
export function FormCard({
  title,
  submitLabel,
  saving,
  error,
  inline = false,
  onSubmit,
  onCancel,
  children,
}: {
  title: string;
  submitLabel: string;
  saving: boolean;
  error: string;
  /** Dentro de outro cartão (edição de um item da lista). */
  inline?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} noValidate className="card" style={inline ? styles.inline : styles.box}>
      <div style={styles.header}>
        <h4 style={styles.title}>{title}</h4>
        <button type="button" onClick={onCancel} style={styles.closeButton} aria-label="Fechar formulário">
          ✕
        </button>
      </div>

      {children}

      {error && <div className="alert-error" style={{ margin: '0.75rem 0 0' }}>{error}</div>}

      <div style={styles.actions}>
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Salvando...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** Linha de campos lado a lado, que quebra no celular. */
export function FormRow({ children }: { children: ReactNode }) {
  return <div style={styles.row}>{children}</div>;
}

const styles = {
  box: {
    marginBottom: '1.5rem',
    background: '#FFFFFF',
    border: '1.5px solid var(--color-primary-border)',
  },
  inline: {
    marginTop: '0.85rem',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  title: {
    margin: 0,
    fontSize: '0.95rem',
    color: 'var(--color-primary)',
  },
  closeButton: {
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    fontSize: '0.9rem',
  },
  row: {
    display: 'flex',
    gap: '0.75rem',
    flexWrap: 'wrap' as const,
  },
  actions: {
    display: 'flex',
    gap: '0.5rem',
    justifyContent: 'flex-end',
    marginTop: '1rem',
  },
};
