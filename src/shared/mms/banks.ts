/**
 * Banks in Pakistan for the card KYC "Bank Name" dropdown.
 *
 * The source system's bank master is not in the uploaded frontend, and the State Bank of Pakistan list
 * pages could not be read. These names are taken as published from the
 * "List of banks in Pakistan" page (https://en.wikipedia.org/wiki/List_of_banks_in_Pakistan):
 * scheduled public-sector, private, Islamic and foreign banks, plus the non-scheduled banks it lists.
 * Islamic banking windows of banks already listed are not repeated. This is NOT an SBP-verified or
 * complete list (for example, microfinance banks are not included) and must be replaced by the bank master.
 */
export const PAKISTAN_BANKS: string[] = [
  // Public sector banks
  'National Bank of Pakistan (NBP)',
  'Bank of Punjab (BOP)',
  'Sindh Bank',
  'Bank of Khyber (BOK)',
  'First Women Bank',
  'Zarai Taraqiati Bank Limited (ZTBL)',
  'Industrial Development Bank of Pakistan',
  // Private banks
  'Allied Bank Limited (ABL)',
  'Askari Bank (Fauji Group)',
  'Bank Alfalah Limited (BAFL)',
  'Bank Al-Habib Limited (BAHL)',
  'Habib Bank Limited (HBL)',
  'Habib Metropolitan Bank Limited',
  'JS Bank Limited (JSBL)',
  'MCB Bank Limited (MCB)',
  'Soneri Bank',
  'Standard Chartered Pakistan (SC Pakistan)',
  'United Bank Limited (UBL)',
  'Habib Bank AG Zurich',
  'Silkbank',
  // Islamic banks (full banks only)
  'Meezan Bank Limited',
  'Dubai Islamic Bank',
  'Al Baraka Bank (Pakistan) Limited',
  'Bank Makramah Limited (BML)',
  'BankIslami Pakistan Limited',
  'Faysal Bank (Islamic)',
  // Foreign banks
  'Deutsche Bank AG',
  'Citibank, N.A.',
  'Industrial and Commercial Bank of China Limited',
  'Bank of China',
  'The Hong Kong and Shanghai Bank',
  'The Bank of Tokyo-Mitsubishi UFJ',
  'Samba Bank (Pakistan) Limited',
  // Public sector non-scheduled
  'Bank of Azad Jammu and Kashmir',
]
