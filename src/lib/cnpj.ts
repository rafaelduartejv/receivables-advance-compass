export function cnpjDigits(cnpj: string): string {
  return cnpj.replace(/\D/g, '');
}

export function validateCnpj(cnpj: string): boolean {
  const digits = cnpjDigits(cnpj);
  if (digits.length !== 14) return false;

  // Elimina CNPJs inválidos com todos os dígitos iguais
  if (/^(\d)\1{13}$/.test(digits)) return false;

  let sum = 0;
  let weight = 5;

  // Primeiro dígito verificador
  for (let i = 0; i < 12; i++) {
    sum += parseInt(digits[i], 10) * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  const dv1 = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (parseInt(digits[12], 10) !== dv1) return false;

  sum = 0;
  weight = 6;

  // Segundo dígito verificador
  for (let i = 0; i < 13; i++) {
    sum += parseInt(digits[i], 10) * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  const dv2 = sum % 11 < 2 ? 0 : 11 - (sum % 11);

  return parseInt(digits[13], 10) === dv2;
}

export function formatCnpj(cnpj: string): string {
  const d = cnpjDigits(cnpj);
  if (d.length !== 14) return cnpj;
  return `${d.substring(0, 2)}.${d.substring(2, 5)}.${d.substring(5, 8)}/${d.substring(8, 12)}-${d.substring(12, 14)}`;
}
