import type { FinancialData } from '../components/dashboard/types';

export type SupportedCurrency = 'EUR' | 'GBP' | 'USD' | 'AUD';

export const SUPPORTED_CURRENCIES: SupportedCurrency[] = ['EUR', 'GBP', 'USD', 'AUD'];

export const CURRENCY_SYMBOLS: Record<SupportedCurrency, string> = {
  EUR: '€',
  GBP: '£',
  USD: '$',
  AUD: 'A$'
};

export const CURRENCY_NAMES: Record<SupportedCurrency, string> = {
  EUR: 'Euro',
  GBP: 'British Pound',
  USD: 'US Dollar',
  AUD: 'Australian Dollar'
};

// Format currency for display
export const formatCurrency = (
  amount: number, 
  currency: SupportedCurrency
): string => {
  const symbol = CURRENCY_SYMBOLS[currency];
  
  // Format with appropriate decimal places
  const formattedAmount = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
  
  return `${symbol}${formattedAmount}`;
};

// Parse currency input
export const parseCurrencyInput = (input: string): number => {
  // Remove all non-numeric characters except decimal point
  const cleaned = input.replace(/[^\d.]/g, '');
  
  // Ensure only one decimal point
  const parts = cleaned.split('.');
  if (parts.length > 2) {
    return parseFloat(parts[0] + '.' + parts.slice(1).join(''));
  }
  
  return parseFloat(cleaned) || 0;
};

// Validate financial data
export const validateFinancialData = (data: Partial<FinancialData>): boolean => {
  if (!data.grossTicketSales || data.grossTicketSales <= 0) {
    return false;
  }
  
  if (!data.currency || !SUPPORTED_CURRENCIES.includes(data.currency)) {
    return false;
  }
  
  if (data.additionalIncome !== undefined && data.additionalIncome < 0) {
    return false;
  }
  
  if (!data.showType || !['SUPPORT', 'HEADLINE'].includes(data.showType)) {
    return false;
  }
  
  return true;
};

// Get currency options for select dropdown
export const getCurrencyOptions = () => {
  return SUPPORTED_CURRENCIES.map(currency => ({
    value: currency,
    label: `${CURRENCY_SYMBOLS[currency]} ${CURRENCY_NAMES[currency]}`
  }));
};

// Default financial data
export const getDefaultFinancialData = (): FinancialData => ({
  grossTicketSales: 0,
  additionalIncome: 0,
  totalIncomes: 0,
  showType: 'HEADLINE',
  currency: 'USD' // Default to USD
});
