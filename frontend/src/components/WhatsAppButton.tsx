import type { Appointment } from '../api/types';
import { confirmationMessage, whatsappLink } from '../utils/phone';
import { useFeedback } from './Feedback';

/** Abre o WhatsApp da cliente com a mensagem de confirmação já escrita. `large`: na altura dos botões. */
export function WhatsAppButton({ appointment, large = false }: { appointment: Appointment; large?: boolean }) {
  const name = appointment.client?.name ?? '';
  const link = whatsappLink(appointment.client?.phone, confirmationMessage(name, appointment.startsAt));
  const { notify } = useFeedback();
  const shape = { ...styles.whatsappButton, ...(large ? styles.large : {}) };

  // Sem telefone válido: o toque explica o motivo (dica flutuante não aparece no celular).
  if (!link) {
    return (
      <button
        type="button"
        onClick={() => notify(`${name || 'A cliente'} está sem telefone válido: corrija na aba Clientes.`, 'error')}
        aria-label="WhatsApp indisponível: cliente sem telefone válido"
        style={{ ...shape, ...styles.whatsappDisabled }}
      >
        <WhatsAppIcon />
      </button>
    );
  }

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Confirmar horário de ${name} pelo WhatsApp`}
      style={shape}
    >
      <WhatsAppIcon />
    </a>
  );
}

/** Balão de conversa com telefone (ícone simples, sem depender de biblioteca). */
function WhatsAppIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8.6 7.6c.2-.4.5-.4.8-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .5-.1.7l-.5.6c-.1.2-.1.4 0 .6.6 1.1 1.5 2 2.6 2.6.2.1.4.1.6 0l.6-.5c.2-.2.5-.2.7-.1l1.7.7c.3.1.4.3.4.5v.5c0 .3 0 .6-.4.8-.5.3-1.2.5-1.9.4-3-.5-5.6-3.1-6.1-6.1-.1-.7.1-1.4.4-1.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

const styles = {
  whatsappButton: {
    display: 'inline-flex',
    border: 'none',
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    background: '#25D366',
    color: '#FFFFFF',
    textDecoration: 'none',
  },
  large: {
    width: '48px',
    height: '44px',
    borderRadius: 'var(--radius-sm)',
    flex: 'none',
  },
  whatsappDisabled: {
    background: 'var(--color-border)',
    color: 'var(--color-text-light)',
    cursor: 'not-allowed',
  },
};
