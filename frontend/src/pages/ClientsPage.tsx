import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { clientsApi } from '../api/resources';
import type { Client } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatPhone, isValidOptionalPhone, PHONE_MESSAGE } from '../utils/phone';
import { useFeedback } from '../components/Feedback';
import { validateForm } from '../utils/formValidation';

const MIN_PASSWORD_LENGTH = 8;
const SEARCH_DEBOUNCE_MS = 300;

/** Base de clientes (visão da administradora). */
export function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const { notify } = useFeedback();

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    const timer = setTimeout(load, search ? SEARCH_DEBOUNCE_MS : 0);
    return () => clearTimeout(timer);
  }, [search]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setClients(await clientsApi.list(search.trim() || undefined));
    } catch (err) {
      setError(errorMessage(err, 'Erro ao listar clientes.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div style={styles.topHeader}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0 }}>Gestão de Clientes</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
            Base de clientes cadastradas e acesso online
          </p>
        </div>

        <button
          onClick={() => setShowForm((v) => !v)}
          className="btn btn-primary"
          style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
        >
          {showForm ? 'Fechar' : '+ Cadastrar Cliente'}
        </button>
      </div>

      {showForm && (
        <ClientForm
          onSaved={() => {
            setShowForm(false);
            notify('Cliente cadastrada.');
            load();
          }}
          onCancel={() => setShowForm(false)}
        />
      )}

      <div style={styles.searchWrapper}>
        <input
          type="text"
          placeholder="🔍 Buscar cliente por nome..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field"
          style={{ background: '#FFFFFF' }}
        />
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading && (
        <div style={styles.loadingBox}>
          <span className="spinner" />
          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Carregando clientes...</span>
        </div>
      )}

      <div style={styles.list}>
        {!loading && clients.length === 0 && (
          <div style={styles.emptyBox}>
            <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
              Nenhuma cliente encontrada.
            </p>
          </div>
        )}

        {clients.map((client) => (
          <ClientItem key={client.id} client={client} onUpdated={load} />
        ))}
      </div>
    </div>
  );
}

/** Cadastro (sem `client`) ou edição (com `client`) dos dados da cliente. */
function ClientForm({
  client,
  onSaved,
  onCancel,
}: {
  client?: Client;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const isEdit = Boolean(client);
  const [name, setName] = useState(client?.name ?? '');
  const [phone, setPhone] = useState(formatPhone(client?.phone));
  const [email, setEmail] = useState(client?.email ?? '');
  const [notes, setNotes] = useState(client?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    const invalid = validateForm(e.currentTarget as HTMLFormElement);
    if (invalid) {
      setError(invalid);
      return;
    }

    if (!isValidOptionalPhone(phone)) {
      setError(PHONE_MESSAGE);
      return;
    }

    setSaving(true);
    try {
      if (client) {
        // Na edição, campo apagado vai como null para limpar no banco.
        await clientsApi.update(client.id, {
          name: name.trim(),
          phone: phone.trim() || null,
          email: email.trim() || null,
          notes: notes.trim() || null,
        });
      } else {
        await clientsApi.create({
          name: name.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          notes: notes.trim() || undefined,
        });
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err, isEdit ? 'Erro ao salvar alterações.' : 'Erro ao cadastrar cliente.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card" style={isEdit ? styles.editBox : styles.formBox}>
      <div style={styles.formBoxHeader}>
        <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-primary)' }}>
          {isEdit ? 'Editar Cliente' : 'Cadastrar Cliente Manualmente'}
        </h4>
        <button type="button" onClick={onCancel} style={styles.closeButton}>✕</button>
      </div>

      <div style={styles.formRow}>
        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">Nome Completo</label>
          <input
            placeholder="Nome da cliente"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
            className="input-field"
          />
        </div>

        <div className="input-group" style={{ flex: '1 1 140px', margin: 0 }}>
          <label className="input-label">WhatsApp (com DDD)</label>
          <input
            type="tel"
            placeholder="(11) 98765-4321"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={30}
            className="input-field"
          />
        </div>

        <div className="input-group" style={{ flex: '2 1 200px', margin: 0 }}>
          <label className="input-label">
            E-mail {client?.hasLogin ? '(usado no login)' : '(opcional)'}
          </label>
          <input
            type="email"
            placeholder="cliente@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required={client?.hasLogin}
            maxLength={200}
            className="input-field"
          />
        </div>
      </div>

      <div className="input-group" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
        <label className="input-label">Observações Internas (opcional)</label>
        <input
          placeholder="Ex: Prefere atendimento à tarde, pele sensível, etc."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          className="input-field"
        />
      </div>

      {error && <div className="alert-error" style={{ margin: '0.75rem 0 0' }}>{error}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <button type="button" onClick={onCancel} className="btn btn-secondary">Cancelar</button>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Salvando...' : isEdit ? 'Salvar Alterações' : 'Salvar Cadastro'}
        </button>
      </div>
    </form>
  );
}

function ClientItem({ client, onUpdated }: { client: Client; onUpdated: () => void }) {
  const [editingData, setEditingData] = useState(false);
  const [editingCredentials, setEditingCredentials] = useState(false);
  const [email, setEmail] = useState(client.email || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { notify } = useFeedback();

  function closeCredentials() {
    setEditingCredentials(false);
    setPassword('');
    setError('');
  }

  async function handleSaveCredentials(e: FormEvent) {
    e.preventDefault();
    setError('');

    const invalid = validateForm(e.currentTarget as HTMLFormElement);
    if (invalid) {
      setError(invalid);
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`A senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }

    setSaving(true);
    try {
      await clientsApi.setCredentials(client.id, { email: email.trim(), password });
      notify(`Acesso online ativado para ${client.name}.`);
      closeCredentials();
      onUpdated();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao vincular credenciais.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card" style={styles.clientCard}>
      <div style={styles.clientCardTop}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h4 style={styles.clientName}>{client.name}</h4>
            {client.hasLogin ? (
              <span className="badge badge-scheduled" style={{ fontSize: '0.7rem' }}>
                ✓ Login Ativo
              </span>
            ) : (
              <span className="badge badge-canceled" style={{ fontSize: '0.7rem' }}>
                Sem Login Online
              </span>
            )}
          </div>
          <div style={styles.clientMeta}>
            {client.phone && <span>WhatsApp: {formatPhone(client.phone)} · </span>}
            {client.email ? <span>{client.email}</span> : <em style={{ color: 'var(--color-text-light)' }}>Sem e-mail</em>}
          </div>
          {client.notes && <p style={styles.clientNotes}>Obs: {client.notes}</p>}
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' as const }}>
          <button
            onClick={() => {
              setEditingCredentials(false);
              setEditingData((v) => !v);
            }}
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
          >
            ✏️ Editar
          </button>
          <button
            onClick={() => {
              setEditingData(false);
              setEmail(client.email || '');
              setEditingCredentials((v) => !v);
            }}
            className="btn btn-outline"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
          >
            {client.hasLogin ? 'Alterar Acesso' : '🔑 Ativar Login da Cliente'}
          </button>
        </div>
      </div>

      {editingData && (
        <ClientForm
          client={client}
          onSaved={() => {
            setEditingData(false);
            notify('Alterações salvas.');
            onUpdated();
          }}
          onCancel={() => setEditingData(false)}
        />
      )}

      {editingCredentials && (
        <form onSubmit={handleSaveCredentials} noValidate style={styles.credentialsBox}>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-primary)' }}>
            Definir e-mail e senha de acesso para {client.name}:
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' as const, marginTop: '0.5rem' }}>
            <input
              type="email"
              placeholder="E-mail da cliente"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="input-field"
              style={{ flex: '1 1 180px', padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
            />
            <input
              type="password"
              placeholder={`Senha inicial (mín. ${MIN_PASSWORD_LENGTH} caracteres)`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
              className="input-field"
              style={{ flex: '1 1 180px', padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
            />
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button type="submit" disabled={saving} className="btn btn-primary" style={{ padding: '0.45rem 0.8rem', fontSize: '0.8rem' }}>
                {saving ? 'Salvando...' : 'Salvar e Ativar'}
              </button>
              <button
                type="button"
                onClick={closeCredentials}
                className="btn btn-secondary"
                style={{ padding: '0.45rem 0.7rem', fontSize: '0.8rem' }}
              >
                Cancelar
              </button>
            </div>
          </div>
          {error && <div className="alert-error" style={{ margin: '0.6rem 0 0' }}>{error}</div>}
        </form>
      )}
    </div>
  );
}

const styles = {
  topHeader: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    textAlign: 'center' as const,
    marginBottom: '1rem',
    borderBottom: '1px solid var(--color-border-subtle)',
    paddingBottom: '0.75rem',
    gap: '0.75rem',
  },
  searchWrapper: {
    marginBottom: '1.25rem',
  },
  formBox: {
    marginBottom: '1.5rem',
    background: '#FFFFFF',
    border: '1.5px solid var(--color-primary-border)',
  },
  editBox: {
    marginTop: '0.85rem',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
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
  clientCard: {
    padding: '1rem 1.25rem',
  },
  clientCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '1rem',
    flexWrap: 'wrap' as const,
  },
  clientName: {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--color-text-main)',
    margin: 0,
  },
  clientMeta: {
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    marginTop: '0.25rem',
  },
  clientNotes: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    fontStyle: 'italic' as const,
    margin: '0.35rem 0 0',
  },
  credentialsBox: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '0.85rem',
    marginTop: '0.85rem',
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
