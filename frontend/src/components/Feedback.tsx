import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { errorMessage } from '../utils/errors';

/**
 * Janela de confirmação e avisos do app, no lugar do confirm() e do alert()
 * do navegador.
 *
 *   const { confirm, notify } = useFeedback();
 *   await confirm({ title: 'Cancelar agendamento', message: '...', confirmLabel: 'Sim, cancelar',
 *                   busyLabel: 'Cancelando...', action: () => api.cancel(id) });
 *   notify('Serviço salvo.');            // aviso de sucesso
 *   notify('Algo deu errado.', 'error'); // aviso de erro
 */

export interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Texto do botão enquanto a ação roda (ex: "Cancelando..."). */
  busyLabel?: string;
  /** Opções em botões; a pessoa precisa escolher uma para confirmar. */
  choice?: {
    label: string;
    options: { value: string; label: string }[];
    initial?: string;
    requiredMessage: string;
  };
  /**
   * Executada ao confirmar, com a opção escolhida (vazia se não houver
   * `choice`); a janela espera terminar e mostra o erro, se houver.
   */
  action?: (choice: string) => Promise<unknown>;
  /** Mensagem de erro se a ação falhar sem uma mensagem própria. */
  errorFallback?: string;
}

type NoticeTone = 'success' | 'error';

interface Notice {
  id: number;
  message: string;
  tone: NoticeTone;
}

interface FeedbackContextValue {
  /** Abre a janela; resolve true se a pessoa confirmou (e a ação deu certo). */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  notify: (message: string, tone?: NoticeTone) => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const NOTICE_DURATION_MS: Record<NoticeTone, number> = { success: 4000, error: 7000 };

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<(ConfirmOptions & { id: number; resolve: (ok: boolean) => void }) | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const nextId = useRef(0);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...options, id: ++nextId.current, resolve })),
    [],
  );

  const dismiss = useCallback((id: number) => setNotices((list) => list.filter((n) => n.id !== id)), []);

  const notify = useCallback(
    (message: string, tone: NoticeTone = 'success') => {
      const id = ++nextId.current;
      setNotices((list) => [...list, { id, message, tone }]);
      setTimeout(() => dismiss(id), NOTICE_DURATION_MS[tone]);
    },
    [dismiss],
  );

  return (
    <FeedbackContext.Provider value={{ confirm, notify }}>
      {children}

      {dialog && (
        // key: uma janela aberta logo após outra começa do zero
        <ConfirmDialog
          key={dialog.id}
          options={dialog}
          onClose={(ok) => {
            dialog.resolve(ok);
            setDialog(null);
          }}
        />
      )}

      <div className="notice-stack" aria-live="polite">
        {notices.map((notice) => (
          <div
            key={notice.id}
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={`notice ${notice.tone === 'error' ? 'alert-error' : 'alert-success'}`}
          >
            <span>{notice.message}</span>
            <button type="button" className="notice-close" onClick={() => dismiss(notice.id)} aria-label="Fechar aviso">
              ✕
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) {
    throw new Error('useFeedback precisa estar dentro de <FeedbackProvider>.');
  }
  return context;
}

function ConfirmDialog({ options, onClose }: { options: ConfirmOptions; onClose: (ok: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [choice, setChoice] = useState(options.choice?.initial ?? '');
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Foco no "Voltar" (a opção segura), Esc fecha e a página atrás não rola.
  useEffect(() => {
    cancelRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  async function handleConfirm() {
    if (options.choice && !choice) {
      setError(options.choice.requiredMessage);
      return;
    }
    if (!options.action) {
      onClose(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await options.action(choice);
      onClose(true);
    } catch (err) {
      setError(errorMessage(err, options.errorFallback ?? 'Não foi possível concluir. Tente novamente.'));
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={() => !busy && onClose(false)}>
      <div
        className="card modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-dialog-title" className="modal-title">
          {options.title}
        </h3>
        <p className="modal-message">{options.message}</p>

        {options.choice && (
          <fieldset className="choice-group" disabled={busy}>
            <legend className="input-label">{options.choice.label}</legend>
            {options.choice.options.map((option) => (
              <label key={option.value} className="choice-option">
                <input
                  type="radio"
                  name="confirm-dialog-choice"
                  value={option.value}
                  checked={choice === option.value}
                  onChange={() => {
                    setChoice(option.value);
                    setError('');
                  }}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
        )}

        {error && <div className="alert-error">{error}</div>}

        <div className="modal-actions">
          <button ref={cancelRef} type="button" onClick={() => onClose(false)} disabled={busy} className="btn btn-secondary">
            {options.cancelLabel ?? 'Voltar'}
          </button>
          <button type="button" onClick={handleConfirm} disabled={busy} className="btn btn-primary">
            {busy ? (
              <>
                <span className="spinner spinner-on-primary" />
                <span>{options.busyLabel ?? 'Aguarde...'}</span>
              </>
            ) : (
              options.confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
