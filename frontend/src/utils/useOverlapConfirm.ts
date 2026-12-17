import { ApiError } from '../api/client';
import { useFeedback } from '../components/Feedback';

/**
 * Tenta salvar um horário; se ele sobrepõe outro atendimento, mostra qual é e
 * pergunta se é um encaixe. Devolve false se a pessoa desistir do encaixe.
 * Os outros erros seguem para quem chamou.
 *
 *   const confirmOverlap = useOverlapConfirm();
 *   const saved = await confirmOverlap((allowOverlap) => api.create({ ..., allowOverlap }));
 *   if (saved) onCreated();
 */
export function useOverlapConfirm() {
  const { confirm } = useFeedback();

  return async (save: (allowOverlap: boolean) => Promise<unknown>): Promise<boolean> => {
    try {
      await save(false);
      return true;
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== 'APPOINTMENT_OVERLAP') throw err;
      return confirm({
        title: 'Encaixar atendimento?',
        message: `${err.message} Quer encaixar mesmo assim?`,
        confirmLabel: 'Encaixar',
        busyLabel: 'Encaixando...',
        action: () => save(true),
        errorFallback: 'Erro ao encaixar atendimento.',
      });
    }
  };
}
