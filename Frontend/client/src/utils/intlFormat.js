export function formatNumber(value, language = 'en', options = {}) {
  return new Intl.NumberFormat(language, options).format(value)
}

export function formatCurrency(value, currency, language = 'en', options = {}) {
  if (!currency) throw new TypeError('A currency code is required to format a currency amount.')
  return new Intl.NumberFormat(language, { style: 'currency', currency, ...options }).format(value)
}
