/**
 * Validação dos formulários com as mensagens do app, no lugar dos balões do
 * navegador ("Preencha este campo"). Os campos continuam declarando as regras
 * (required, min, max, step, type="email"); o <form> recebe noValidate e o
 * handleSubmit chama esta função antes de enviar:
 *
 *   const invalid = validateForm(e.currentTarget);
 *   if (invalid) return setError(invalid);
 */

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Nome do campo para a mensagem: rótulo do .input-group, senão o placeholder. */
function fieldName(field: Field): string {
  const label = field.closest('.input-group')?.querySelector('.input-label')?.textContent;
  const name = label || field.getAttribute('aria-label') || field.getAttribute('placeholder') || 'este campo';
  // "E-mail (opcional)" → "E-mail"
  return name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/[:*]/g, '').trim();
}

function messageFor(field: Field): string {
  const { validity } = field;
  const name = fieldName(field);

  if (validity.valueMissing) {
    return field instanceof HTMLSelectElement ? `Escolha uma opção em "${name}".` : `Preencha o campo "${name}".`;
  }
  if (validity.typeMismatch && field.type === 'email') return 'Informe um e-mail válido.';
  if (validity.badInput) return `"${name}" precisa ser um número.`;
  if (validity.rangeUnderflow) return `"${name}" deve ser no mínimo ${(field as HTMLInputElement).min}.`;
  if (validity.rangeOverflow) return `"${name}" deve ser no máximo ${(field as HTMLInputElement).max}.`;
  if (validity.stepMismatch) {
    return (field as HTMLInputElement).step === '0.01'
      ? `"${name}" aceita no máximo 2 casas decimais.`
      : `"${name}" tem um valor inválido.`;
  }
  if (validity.tooShort) return `"${name}" deve ter pelo menos ${(field as HTMLInputElement).minLength} caracteres.`;
  if (validity.tooLong) return `"${name}" deve ter no máximo ${(field as HTMLInputElement).maxLength} caracteres.`;
  return `Confira o campo "${name}".`;
}

/** Devolve a mensagem do primeiro campo inválido (e põe o foco nele), ou null. */
export function validateForm(form: HTMLFormElement): string | null {
  for (const element of Array.from(form.elements)) {
    const field = element as Field;
    if (typeof field.checkValidity !== 'function' || field.validity.valid) continue;
    field.focus();
    return messageFor(field);
  }
  return null;
}
