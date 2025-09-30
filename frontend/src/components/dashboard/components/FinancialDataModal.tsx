import React, { useState } from 'react';
import type { FinancialData } from '../types';
import { 
  formatCurrency, 
  parseCurrencyInput, 
  validateFinancialData, 
  getCurrencyOptions,
  getDefaultFinancialData,
  type SupportedCurrency 
} from '../../../services/currencyService';

interface FinancialDataModalProps {
  isVisible: boolean;
  onConfirm: (financial: FinancialData) => void;
  onCancel: () => void;
  onBack: () => void;
}

export const FinancialDataModal = ({
  isVisible,
  onConfirm,
  onCancel,
  onBack
}: FinancialDataModalProps) => {
  const [financial, setFinancial] = useState<FinancialData>(getDefaultFinancialData());
  const [inputValue, setInputValue] = useState('');
  const [additionalIncomeValue, setAdditionalIncomeValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAmountChange = (value: string) => {
    setInputValue(value);
    const parsedAmount = parseCurrencyInput(value);
    setFinancial(prev => ({ ...prev, grossTicketSales: parsedAmount }));
    setError(null);
  };

  const handleAdditionalIncomeChange = (value: string) => {
    setAdditionalIncomeValue(value);
    const parsedAmount = parseCurrencyInput(value);
    setFinancial(prev => ({ ...prev, additionalIncome: parsedAmount }));
    setError(null);
  };

  const handleCurrencyChange = (currency: SupportedCurrency) => {
    setFinancial(prev => ({ ...prev, currency }));
  };

  const handleShowTypeChange = (showType: 'SUPPORT' | 'HEADLINE') => {
    setFinancial(prev => ({ ...prev, showType }));
  };

  const handleConfirm = () => {
    if (!validateFinancialData(financial)) {
      setError('Please enter a valid ticket sales amount and select a show type.');
      return;
    }

    onConfirm(financial);
  };

  const formatDisplayAmount = () => {
    if (financial.grossTicketSales === 0) return '';
    return formatCurrency(financial.grossTicketSales, financial.currency);
  };

  const formatAdditionalIncomeAmount = () => {
    if (financial.additionalIncome === 0) return '';
    return formatCurrency(financial.additionalIncome, financial.currency);
  };

  const formatTotalAmount = () => {
    const total = financial.grossTicketSales + financial.additionalIncome;
    if (total === 0) return '';
    return formatCurrency(total, financial.currency);
  };

  // Update totalIncomes whenever grossTicketSales or additionalIncome changes
  React.useEffect(() => {
    const total = financial.grossTicketSales + financial.additionalIncome;
    setFinancial(prev => ({ ...prev, totalIncomes: total }));
  }, [financial.grossTicketSales, financial.additionalIncome]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-transparent backdrop-blur-md flex items-start justify-center pt-8 p-4 z-50">
      <div className="bg-white/95 backdrop-blur-sm rounded-lg max-w-md w-full max-h-[80vh] overflow-hidden shadow-2xl border border-white/20 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">
              Financial Information
            </h2>
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Enter the gross ticket sales for your performance
          </p>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="space-y-3 pb-2">
            {/* Currency Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Currency
              </label>
              <div className="grid grid-cols-2 gap-1">
                {getCurrencyOptions().map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleCurrencyChange(option.value)}
                    className={`p-3 text-left rounded-lg border transition-colors ${
                      financial.currency === option.value
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="font-medium">{option.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Amount Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gross Ticket Sales
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">
                  {formatCurrency(0, financial.currency).replace('0.00', '')}
                </span>
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="0.00"
                />
              </div>
              {financial.grossTicketSales > 0 && (
                <div className="mt-2 text-sm text-gray-600">
                  Formatted: {formatDisplayAmount()}
                </div>
              )}
            </div>

            {/* Additional Income Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Additional Income (merch, bar sales, etc.)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">
                  {formatCurrency(0, financial.currency).replace('0.00', '')}
                </span>
                <input
                  type="text"
                  value={additionalIncomeValue}
                  onChange={(e) => handleAdditionalIncomeChange(e.target.value)}
                  className="w-full pl-8 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="0.00"
                />
              </div>
              {financial.additionalIncome > 0 && (
                <div className="mt-2 text-sm text-gray-600">
                  Formatted: {formatAdditionalIncomeAmount()}
                </div>
              )}
            </div>

            {/* Show Type Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Show Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleShowTypeChange('HEADLINE')}
                  className={`p-3 text-left rounded-lg border transition-colors ${
                    financial.showType === 'HEADLINE'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  <div className="font-medium">Headline Show</div>
                  <div className="text-sm text-gray-500">Main performer</div>
                </button>
                <button
                  onClick={() => handleShowTypeChange('SUPPORT')}
                  className={`p-3 text-left rounded-lg border transition-colors ${
                    financial.showType === 'SUPPORT'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  <div className="font-medium">Support Show</div>
                  <div className="text-sm text-gray-500">Opening act</div>
                </button>
              </div>
            </div>

            {/* Error Display */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="text-red-600 text-sm">{error}</div>
              </div>
            )}

            {/* Summary */}
            {(financial.grossTicketSales > 0 || financial.additionalIncome > 0) && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                <div className="text-sm text-green-600 mb-2">Summary</div>
                <div className="space-y-1">
                  {financial.grossTicketSales > 0 && (
                    <div className="text-sm text-green-800">
                      Ticket Sales: {formatDisplayAmount()}
                    </div>
                  )}
                  {financial.additionalIncome > 0 && (
                    <div className="text-sm text-green-800">
                      Additional Income: {formatAdditionalIncomeAmount()}
                    </div>
                  )}
                  <div className="font-medium text-green-800 border-t border-green-300 pt-1">
                    Total: {formatTotalAmount()}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer - Fixed */}
        <div className="p-4 pb-4 border-t border-gray-200 bg-gray-50 flex-shrink-0">
          <div className="flex space-x-3">
            <button
              onClick={onBack}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Back
            </button>
            <button
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!validateFinancialData(financial)}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
