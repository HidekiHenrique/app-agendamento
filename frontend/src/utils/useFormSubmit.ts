import { useState } from 'react';
import type { FormEvent } from 'react';
import { errorMessage } from './errors';
import { validateForm } from './formValidation';

/**
 * Envio de formulário: valida os campos, chama `save` e cuida do "salvando"
 * e da mensagem de erro.
 *
 *   const { saving, error, handleSubmit } = useFormSubmit({
 *     validate: () => (senha !== outra ? 'As senhas não coincidem.' : null),
 *     save: async () => { await api.create(...); onCreated(); },
 *     errorFallback: 'Erro ao salvar.',
 *   });
 *   <form onSubmit={handleSubmit} noValidate>
 */
export function useFormSubmit({
  validate,
  save,
  errorFallback,
}: {
  /** Regras além das declaradas nos campos; devolve a mensagem de erro ou null. */
  validate?: () => string | null;
  save: () => Promise<void>;
  /** Mensagem se `save` falhar sem uma mensagem própria. */
  errorFallback: string;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const invalid = validateForm(e.currentTarget) ?? validate?.() ?? null;
    setError(invalid ?? '');
    if (invalid) return;

    setSaving(true);
    try {
      await save();
    } catch (err) {
      setError(errorMessage(err, errorFallback));
    } finally {
      setSaving(false);
    }
  }

  return { saving, error, setError, handleSubmit };
}
