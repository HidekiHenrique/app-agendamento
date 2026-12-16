import type { PaymentMethod } from '../api/types';

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  cash: 'Dinheiro',
};

export const PAYMENT_OPTIONS = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((value) => ({
  value,
  label: PAYMENT_LABEL[value],
}));

/** null = concluído antes de o app registrar a forma de pagamento. */
export const paymentLabel = (method: PaymentMethod | null) => (method ? PAYMENT_LABEL[method] : 'Não informado');
