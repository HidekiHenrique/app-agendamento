import { useEffect, useState } from 'react';
import { clientsApi } from '../api/resources';
import type { Client } from '../api/types';
import { formatPhone } from '../utils/phone';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_SEARCH_LENGTH = 2;

/**
 * Campo de cliente com busca por nome: a administradora digita parte do nome
 * e escolhe na lista. Busca no backend (máx. 20 resultados), então não
 * depende de carregar todas as clientes na tela.
 */
export function ClientPicker({
  selected,
  onSelect,
  autoFocus = true,
  centered = false,
}: {
  selected: Client | null;
  onSelect: (client: Client | null) => void;
  /** No formulário de agendamento o foco já vai para a busca. */
  autoFocus?: boolean;
  centered?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Client[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const term = search.trim();
  const canSearch = term.length >= MIN_SEARCH_LENGTH;

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    if (!canSearch) {
      setResults([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const found = await clientsApi.list(term);
        if (active) setResults(found);
      } catch {
        if (active) setError('Erro ao buscar clientes.');
      } finally {
        if (active) setLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, canSearch]);

  if (selected) {
    return (
      <div style={{ ...styles.selectedBox, ...(centered ? { justifyContent: 'center' } : {}) }}>
        <div>
          <strong>{selected.name}</strong>
          {selected.phone && (
            <span style={{ color: 'var(--color-text-muted)' }}> · {formatPhone(selected.phone)}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            onSelect(null);
            setSearch('');
          }}
          style={styles.linkButton}
        >
          Trocar
        </button>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative' }}>
      <input
        type="text"
        placeholder="🔍 Digite o nome da cliente..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input-field"
        style={centered ? { textAlign: 'center' } : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
      />

      {canSearch && (
        <div style={styles.dropdown}>
          {loading && <div style={styles.hint}>Buscando...</div>}
          {!loading && error && <div style={{ ...styles.hint, color: '#c0392b' }}>{error}</div>}
          {!loading && !error && results.length === 0 && (
            <div style={styles.hint}>Nenhuma cliente encontrada. Cadastre na aba Clientes.</div>
          )}
          {!loading &&
            results.map((client) => (
              <button
                key={client.id}
                type="button"
                onClick={() => onSelect(client)}
                style={styles.option}
              >
                <span style={{ fontWeight: 500 }}>{client.name}</span>
                {client.phone && (
                  <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                    {formatPhone(client.phone)}
                  </span>
                )}
              </button>
            ))}
        </div>
      )}
      {!canSearch && term.length > 0 && (
        <div style={{ ...styles.hint, padding: '0.3rem 0 0' }}>Digite pelo menos {MIN_SEARCH_LENGTH} letras.</div>
      )}
    </div>
  );
}

const styles = {
  selectedBox: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.55rem 0.75rem',
    background: 'var(--color-primary-subtle)',
    border: '1px solid var(--color-primary-border)',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.9rem',
  },
  linkButton: {
    background: 'none',
    border: 'none',
    color: 'var(--color-primary)',
    cursor: 'pointer',
    fontFamily: 'var(--font-family)',
    fontSize: '0.8rem',
    fontWeight: 600,
    textDecoration: 'underline',
  },
  dropdown: {
    position: 'absolute' as const,
    top: 'calc(100% + 4px)',
    left: 0,
    right: 0,
    zIndex: 10,
    maxHeight: '240px',
    overflowY: 'auto' as const,
    background: '#FFFFFF',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    boxShadow: '0 6px 18px rgba(0, 0, 0, 0.08)',
  },
  option: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '0.5rem',
    width: '100%',
    padding: '0.55rem 0.75rem',
    background: 'none',
    border: 'none',
    borderBottom: '1px solid var(--color-border-subtle)',
    cursor: 'pointer',
    textAlign: 'left' as const,
    fontSize: '0.88rem',
    color: 'var(--color-text-main)',
  },
  hint: {
    padding: '0.6rem 0.75rem',
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
  },
};
