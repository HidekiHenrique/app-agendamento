import { useEffect, useState } from 'react';
import { clientsApi } from '../api/resources';
import type { Client } from '../api/types';
import { errorMessage } from '../utils/errors';
import { formatPhone, isValidOptionalPhone, PHONE_MESSAGE } from '../utils/phone';
import { useFeedback } from '../components/Feedback';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, Loading } from '../components/ListStatus';
import { FormCard, FormRow } from '../components/FormCard';
import { useFormSubmit } from '../utils/useFormSubmit';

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
      <PageHeader title="Gestão de Clientes" subtitle="Base de clientes cadastradas e acesso online">
        <button
          onClick={() => setShowForm((v) => !v)}
          className="btn btn-primary"
          style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
        >
          {showForm ? 'Fechar' : '+ Cadastrar Cliente'}
        </button>
      </PageHeader>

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

      {loading && <Loading label="Carregando clientes..." />}

      <div style={styles.list}>
        {!loading && clients.length === 0 && <EmptyState>Nenhuma cliente encontrada.</EmptyState>}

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

  const { saving, error, handleSubmit } = useFormSubmit({
    validate: () => (isValidOptionalPhone(phone) ? null : PHONE_MESSAGE),
    save: async () => {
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
    },
    errorFallback: isEdit ? 'Erro ao salvar alterações.' : 'Erro ao cadastrar cliente.',
  });

  return (
    <FormCard
      title={isEdit ? 'Editar Cliente' : 'Cadastrar Cliente Manualmente'}
      submitLabel={isEdit ? 'Salvar Alterações' : 'Salvar Cadastro'}
      saving={saving}
      error={error}
      inline={isEdit}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <FormRow>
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
      </FormRow>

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
    </FormCard>
  );
}

function ClientItem({ client, onUpdated }: { client: Client; onUpdated: () => void }) {
  const [editingData, setEditingData] = useState(false);
  const [editingCredentials, setEditingCredentials] = useState(false);
  const [email, setEmail] = useState(client.email || '');
  const [password, setPassword] = useState('');
  const { notify } = useFeedback();

  function closeCredentials() {
    setEditingCredentials(false);
    setPassword('');
    setError('');
  }

  const {
    saving,
    error,
    setError,
    handleSubmit: handleSaveCredentials,
  } = useFormSubmit({
    validate: () =>
      password.length < MIN_PASSWORD_LENGTH ? `A senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.` : null,
    save: async () => {
      await clientsApi.setCredentials(client.id, { email: email.trim(), password });
      notify(`Acesso online ativado para ${client.name}.`);
      closeCredentials();
      onUpdated();
    },
    errorFallback: 'Erro ao vincular credenciais.',
  });

  return (
    <div className="card" style={styles.clientCard}>
      <div style={styles.clientCardTop}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h4 style={styles.clientName}>{client.name}</h4>
            {client.hasLogin ? (
              <span className="badge badge-completed" style={{ fontSize: '0.7rem' }}>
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
  searchWrapper: {
    marginBottom: '1.25rem',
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
};
