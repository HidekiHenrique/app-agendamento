import type { ReactNode } from 'react';

/** Aviso de "carregando" com o círculo girando. */
export function Loading({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div style={styles.loading}>
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}

/** Caixa tracejada para lista sem resultado; `compact` para dentro de uma seção. */
export function EmptyState({ compact = false, children }: { compact?: boolean; children: ReactNode }) {
  return <div style={{ ...styles.empty, padding: compact ? '1.25rem' : '2.5rem 1.5rem' }}>{children}</div>;
}

const styles = {
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.6rem',
    padding: '1.5rem',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
  },
  empty: {
    textAlign: 'center' as const,
    fontSize: '0.9rem',
    color: 'var(--color-text-muted)',
    background: 'var(--color-surface)',
    border: '1px dashed var(--color-border)',
    borderRadius: 'var(--radius-md)',
  },
};
