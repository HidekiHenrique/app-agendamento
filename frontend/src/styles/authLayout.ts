/** Estilos compartilhados pelas telas de login e cadastro. */
export const authLayout = {
  pageWrapper: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1.5rem 1rem',
    background: 'radial-gradient(circle at top, #FAF5F5 0%, #FFFFFF 100%)',
  },
  card: (maxWidth: string) => ({
    width: '100%',
    maxWidth,
    background: '#FFFFFF',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    padding: '2.2rem 2rem',
    boxShadow: 'var(--shadow-card)',
  }),
  footer: {
    textAlign: 'center' as const,
    marginTop: '1.25rem',
    paddingTop: '1rem',
    borderTop: '1px solid var(--color-border-subtle)',
  },
  footerText: {
    color: 'var(--color-text-muted)',
    fontSize: '0.85rem',
  },
  linkButton: {
    background: 'none',
    border: 'none',
    color: 'var(--color-primary)',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontFamily: 'var(--font-family)',
    textDecoration: 'underline',
    padding: '0 0.2rem',
  },
};
