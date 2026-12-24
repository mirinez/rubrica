export const normalize = (value: string) => value.toUpperCase().replace(/[\s.-]/g, '');

const PERSON_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const COMPANY_LETTERS = 'JABCDEFGHI';

/** Official formula: double the digits in odd positions, then add up every digit. */
function companyCheckDigit(digits: string): number {
  let sum = 0;
  [...digits].forEach((digit, index) => {
    const value = Number(digit) * (index % 2 === 0 ? 2 : 1);
    sum += Math.floor(value / 10) + (value % 10);
  });
  return (10 - (sum % 10)) % 10;
}

/** Spanish tax IDs, both for people (12345678Z) and companies (A58818501). */
export function isValidTaxId(value: string): boolean {
  const id = normalize(value);
  if (/^\d{8}[A-Z]$/.test(id)) return PERSON_LETTERS[Number(id.slice(0, 8)) % 23] === id[8];
  if (!/^[A-HJNP-SUVW]\d{7}[0-9A-J]$/.test(id)) return false;
  const digit = companyCheckDigit(id.slice(1, 8));
  return id[8] === String(digit) || id[8] === COMPANY_LETTERS[digit];
}

export const makeTaxId = (letter: string, digits: string) =>
  `${letter}${digits}${companyCheckDigit(digits)}`;

/** Remainder of a number too long for JavaScript, one character at a time. Letters count from A = 10. */
const mod97 = (text: string) =>
  [...text].reduce((remainder, char) => {
    const value = /\d/.test(char) ? char : String(char.charCodeAt(0) - 55);
    return Number(`${remainder}${value}`) % 97;
  }, 0);

export function isValidIban(value: string): boolean {
  const iban = normalize(value);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  if (iban.startsWith('ES') && iban.length !== 24) return false;
  return mod97(iban.slice(4) + iban.slice(0, 4)) === 1;
}

export function makeIban(account: string): string {
  const checkDigits = String(98 - mod97(`${account}ES00`)).padStart(2, '0');
  return `ES${checkDigits}${account}`;
}

export const formatIban = (value: string) => normalize(value).replace(/(.{4})(?=.)/g, '$1 ');
