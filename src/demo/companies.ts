import { makeIban, makeTaxId } from '@/domain/tax';

// Made-up companies. Their tax IDs and IBANs are mostly zeros, but they pass validation.

export const sampleIban = (n: number) => makeIban(`0000000000${String(n).padStart(10, '0')}`);

const supplier = (name: string, n: number) => ({
  name,
  taxId: makeTaxId('B', String(n).padStart(7, '0')),
  iban: sampleIban(n),
});

export const SUPPLIERS = {
  vidal: supplier('Vidal Transport', 11),
  lumen: supplier('Lumen Cloud', 12),
  olmo: supplier('Olmo Catering', 13),
  marea: supplier('Marea Studio', 14),
  sol: supplier('Sol Cleaning', 15),
  atlas: supplier('Atlas Insurance', 16),
  granvia: supplier('Gran Via Rentals', 17),
  vera: supplier('Vera Office', 18),
  rayo: supplier('Rayo Couriers', 19),
  ruiz: supplier('Ruiz Stationery', 20),
};

export const COMPANIES = [
  { name: 'Talleres Jony&Loi', taxId: makeTaxId('A', '0000001') },
  { name: 'Estudio Norte', taxId: makeTaxId('B', '0000002') },
] as const;
