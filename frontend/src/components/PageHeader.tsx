import type { ReactNode } from 'react';

/**
 * Título e subtítulo no topo de uma tela; `children` é a ação ao lado ou
 * abaixo (botão, seletor). Centralizado no painel da administradora e
 * alinhado à esquerda nas telas da cliente.
 */
export function PageHeader({
  title,
  subtitle,
  align = 'center',
  children,
}: {
  title: string;
  subtitle: string;
  align?: 'center' | 'left';
  children?: ReactNode;
}) {
  return (
    <div style={{ ...styles.header, ...(align === 'center' ? styles.center : styles.left) }}>
      <div>
        <h2 style={styles.title}>{title}</h2>
        <p style={styles.subtitle}>{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

const styles = {
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    marginBottom: '1.25rem',
    paddingBottom: '0.75rem',
    borderBottom: '1px solid var(--color-border-subtle)',
  },
  center: {
    flexDirection: 'column' as const,
    textAlign: 'center' as const,
  },
  left: {
    justifyContent: 'space-between',
    flexWrap: 'wrap' as const,
  },
  title: {
    fontSize: '1.35rem',
    fontWeight: 500,
    margin: 0,
  },
  subtitle: {
    color: 'var(--color-text-muted)',
    fontSize: '0.85rem',
    margin: '0.2rem 0 0',
  },
};
