/**
 * ═══════════════════════════════════════════════════════════════
 *  FXConvert — script.js
 *  Author : Senior Full-Stack Engineer
 *  API    : Frankfurter (https://api.frankfurter.app) — free, no key required
 *  Stack  : Vanilla JS (ES2020+), Fetch API, Async/Await
 * ═══════════════════════════════════════════════════════════════
 */

/* ─── API CONFIG ─────────────────────────────────────────────── */
const API_BASE = 'https://api.frankfurter.app';

/* ─── CURRENCY METADATA (symbol + full name + flag emoji) ────────
   Fully self-contained — no API call needed to populate dropdowns.
   Frankfurter supports these ~32 currencies (ECB basket + extras). */
const CURRENCY_META = {
  AUD: { symbol: 'A$',  name: 'Australian Dollar',    flag: '🇦🇺' },
  BGN: { symbol: 'лв',  name: 'Bulgarian Lev',         flag: '🇧🇬' },
  BRL: { symbol: 'R$',  name: 'Brazilian Real',        flag: '🇧🇷' },
  CAD: { symbol: 'C$',  name: 'Canadian Dollar',       flag: '🇨🇦' },
  CHF: { symbol: 'Fr',  name: 'Swiss Franc',           flag: '🇨🇭' },
  CNY: { symbol: '¥',   name: 'Chinese Yuan',          flag: '🇨🇳' },
  CZK: { symbol: 'Kč',  name: 'Czech Koruna',          flag: '🇨🇿' },
  DKK: { symbol: 'kr',  name: 'Danish Krone',          flag: '🇩🇰' },
  EUR: { symbol: '€',   name: 'Euro',                  flag: '🇪🇺' },
  GBP: { symbol: '£',   name: 'British Pound',         flag: '🇬🇧' },
  HKD: { symbol: 'HK$', name: 'Hong Kong Dollar',      flag: '🇭🇰' },
  HUF: { symbol: 'Ft',  name: 'Hungarian Forint',      flag: '🇭🇺' },
  IDR: { symbol: 'Rp',  name: 'Indonesian Rupiah',     flag: '🇮🇩' },
  ILS: { symbol: '₪',   name: 'Israeli New Shekel',    flag: '🇮🇱' },
  INR: { symbol: '₹',   name: 'Indian Rupee',          flag: '🇮🇳' },
  ISK: { symbol: 'kr',  name: 'Icelandic Króna',       flag: '🇮🇸' },
  JPY: { symbol: '¥',   name: 'Japanese Yen',          flag: '🇯🇵' },
  KRW: { symbol: '₩',   name: 'South Korean Won',      flag: '🇰🇷' },
  MXN: { symbol: 'MX$', name: 'Mexican Peso',          flag: '🇲🇽' },
  MYR: { symbol: 'RM',  name: 'Malaysian Ringgit',     flag: '🇲🇾' },
  NOK: { symbol: 'kr',  name: 'Norwegian Krone',        flag: '🇳🇴' },
  NZD: { symbol: 'NZ$', name: 'New Zealand Dollar',    flag: '🇳🇿' },
  PHP: { symbol: '₱',   name: 'Philippine Peso',       flag: '🇵🇭' },
  PLN: { symbol: 'zł',  name: 'Polish Złoty',          flag: '🇵🇱' },
  RON: { symbol: 'lei', name: 'Romanian Leu',          flag: '🇷🇴' },
  SEK: { symbol: 'kr',  name: 'Swedish Krona',         flag: '🇸🇪' },
  SGD: { symbol: 'S$',  name: 'Singapore Dollar',      flag: '🇸🇬' },
  THB: { symbol: '฿',   name: 'Thai Baht',             flag: '🇹🇭' },
  TRY: { symbol: '₺',   name: 'Turkish Lira',          flag: '🇹🇷' },
  USD: { symbol: '$',   name: 'US Dollar',             flag: '🇺🇸' },
  ZAR: { symbol: 'R',   name: 'South African Rand',    flag: '🇿🇦' },
};

/* ─── DOM REFERENCES ─────────────────────────────────────────── */
const amountInput     = document.getElementById('amount-input');
const fromSelect      = document.getElementById('from-currency');
const toSelect        = document.getElementById('to-currency');
const convertBtn      = document.getElementById('convert-btn');
const swapBtn         = document.getElementById('swap-btn');
const btnText         = document.getElementById('btn-text');
const btnSpinner      = document.getElementById('btn-spinner');
const amountError     = document.getElementById('amount-error');
const currSymbol      = document.getElementById('currency-symbol');
const resultSection   = document.getElementById('result-section');
const loadingState    = document.getElementById('loading-state');
const errorState      = document.getElementById('error-state');
const errorMessage    = document.getElementById('error-message');
const resultDisplay   = document.getElementById('result-display');
const resultSrcAmt    = document.getElementById('result-source-amount');
const resultConverted = document.getElementById('result-converted');
const resultRateFwd   = document.getElementById('result-rate-forward');
const resultRateInv   = document.getElementById('result-rate-inverse');
const resultTimestamp = document.getElementById('result-timestamp');
const quickBtns       = document.querySelectorAll('.quick-pair-btn');

/* ─── STATE ───────────────────────────────────────────────────── */
let availableCurrencies = []; // fetched from API
let isFetching = false;       // guard: prevent double-clicks

/* ═══════════════════════════════════════════════════════════════
   SECTION 1 — INITIALISATION
   ═══════════════════════════════════════════════════════════════ */

/**
 * Bootstrap: populate dropdowns from local data, then auto-convert.
 * Runs once on DOMContentLoaded.
 * Currency list is bundled locally — no extra API call needed.
 */
async function init() {
  // Build availableCurrencies from local CURRENCY_META (instant, no network)
  buildCurrencyList();
  populateDropdowns();
  setDefaults('USD', 'INR');
  updateCurrencySymbol();

  try {
    await convertCurrency(); // fetch live rate on load
  } catch (err) {
    console.error('[FXConvert] init conversion failed:', err);
    showError('Could not load live rates. Check your internet connection.');
  }

  amountInput.focus();
  amountInput.select();
}

/**
 * Build availableCurrencies array from the local CURRENCY_META dictionary.
 * Sorted alphabetically by currency code.
 */
function buildCurrencyList() {
  availableCurrencies = Object.entries(CURRENCY_META)
    .map(([code, meta]) => ({ code, symbol: meta.symbol, name: meta.name, flag: meta.flag }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * Dynamically populate both dropdowns from availableCurrencies.
 * Format: "🇺🇸 USD - US Dollar"
 */
function populateDropdowns() {
  fromSelect.innerHTML = '';
  toSelect.innerHTML   = '';

  availableCurrencies.forEach(({ code, name, flag }) => {
    const label = `${flag}  ${code}  -  ${name}`;

    const opt1 = document.createElement('option');
    opt1.value = code;
    opt1.textContent = label;

    const opt2 = document.createElement('option');
    opt2.value = code;
    opt2.textContent = label;

    fromSelect.appendChild(opt1);
    toSelect.appendChild(opt2);
  });
}

/**
 * Set the default selected currencies.
 * @param {string} from - Source currency code (e.g. "USD")
 * @param {string} to   - Target currency code (e.g. "INR")
 */
function setDefaults(from, to) {
  fromSelect.value = from;
  toSelect.value   = to;
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 2 — CONVERSION LOGIC
   ═══════════════════════════════════════════════════════════════ */

/**
 * Main conversion handler.
 * Validates input → fetches live rate → displays result.
 */
async function convertCurrency() {
  // Prevent concurrent fetches
  if (isFetching) return;

  // ── Validate input ──────────────────────────────────────────
  const amount = parseFloat(amountInput.value);
  if (!validateAmount(amount)) return;

  const fromCurrency = fromSelect.value;
  const toCurrency   = toSelect.value;

  // Same-currency shortcut (no API needed)
  if (fromCurrency === toCurrency) {
    displayResult({
      fromAmount:    amount,
      fromCurrency,
      toCurrency,
      convertedAmount: amount,
      rate:          1,
      timestamp:     new Date().toUTCString(),
    });
    return;
  }

  // ── Start loading UI ────────────────────────────────────────
  setLoadingState(true);

  try {
    const rateData = await fetchExchangeRate(fromCurrency, toCurrency, amount);
    displayResult(rateData);
  } catch (err) {
    console.error('[FXConvert] conversion error:', err);
    showError(err.message || 'Unable to fetch exchange rates. Please try again.');
  } finally {
    setLoadingState(false);
  }
}

/**
 * Fetch the latest exchange rate from Frankfurter API.
 * Endpoint: GET /latest?amount={amount}&from={from}&to={to}
 * Returns an enriched result object ready for displayResult().
 *
 * @param {string} from   - Source currency code
 * @param {string} to     - Target currency code
 * @param {number} amount - Amount to convert
 * @returns {Object} Conversion result data
 */
async function fetchExchangeRate(from, to, amount) {
  const url = `${API_BASE}/latest?amount=${encodeURIComponent(amount)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

  const response = await fetch(url);

  // Handle non-2xx responses
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`API error ${response.status}: ${errText || response.statusText}`);
  }

  const data = await response.json();

  // Validate response shape
  if (!data.rates || typeof data.rates[to] === 'undefined') {
    throw new Error('Unexpected API response. Currency pair may not be supported.');
  }

  const convertedAmount = data.rates[to];
  const rate            = convertedAmount / amount;  // rate per 1 unit of FROM

  return {
    fromAmount: amount,
    fromCurrency: from,
    toCurrency: to,
    convertedAmount,
    rate,
    timestamp: data.date ? `${data.date}, 00:00 UTC` : new Date().toUTCString(),
  };
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 3 — VALIDATION
   ═══════════════════════════════════════════════════════════════ */

/**
 * Validate the amount input. Shows / hides Bootstrap error state.
 * @param {number} amount - Parsed float value
 * @returns {boolean} true if valid
 */
function validateAmount(amount) {
  const isValid = !isNaN(amount) && isFinite(amount) && amount > 0;

  if (!isValid) {
    amountInput.classList.add('is-invalid');
    amountError.classList.remove('d-none');
  } else {
    amountInput.classList.remove('is-invalid');
    amountError.classList.add('d-none');
  }

  return isValid;
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 4 — UI STATE HELPERS
   ═══════════════════════════════════════════════════════════════ */

/**
 * Toggle loading state: disable button, show spinner and loading indicator.
 * @param {boolean} loading
 */
function setLoadingState(loading) {
  isFetching = loading;

  // Button
  convertBtn.disabled = loading;
  btnText.classList.toggle('d-none', loading);
  btnSpinner.classList.toggle('d-none', !loading);

  // Result area
  hideAllResultStates();
  if (loading) {
    loadingState.classList.remove('d-none');
  }
}

/** Hide every panel inside the result section. */
function hideAllResultStates() {
  loadingState.classList.add('d-none');
  errorState.classList.add('d-none');
  resultDisplay.classList.add('d-none');
}

/**
 * Display a conversion result in the result panel.
 * @param {Object} param0 - Result data from fetchExchangeRate()
 */
function displayResult({ fromAmount, fromCurrency, toCurrency, convertedAmount, rate, timestamp }) {
  hideAllResultStates();

  const fromMeta    = CURRENCY_META[fromCurrency] || { symbol: fromCurrency };
  const toMeta      = CURRENCY_META[toCurrency]   || { symbol: toCurrency };
  const inverseRate = rate !== 0 ? 1 / rate : 0;

  // "1,000.00 USD ="
  resultSrcAmt.textContent    = `${formatNumber(fromAmount)} ${fromCurrency}`;

  // "924.50 INR" (big display)
  resultConverted.textContent = `${formatNumber(convertedAmount)} ${toCurrency}`;

  // "1 USD = 83.47 INR"
  resultRateFwd.textContent   = `1 ${fromCurrency} = ${formatRate(rate)} ${toCurrency}`;

  // "1 INR = 0.01198 USD"
  resultRateInv.textContent   = `1 ${toCurrency} = ${formatRate(inverseRate)} ${fromCurrency}`;

  // "Last updated: …"
  resultTimestamp.textContent = timestamp;

  resultDisplay.classList.remove('d-none');
}

/**
 * Show the error panel with a custom message.
 * @param {string} message - Error text to display
 */
function showError(message) {
  hideAllResultStates();
  errorMessage.textContent = ` ${message}`;
  errorState.classList.remove('d-none');
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 5 — SWAP & QUICK PAIRS
   ═══════════════════════════════════════════════════════════════ */

/**
 * Swap the FROM and TO currencies, then re-convert.
 */
function swapCurrencies() {
  const tmp      = fromSelect.value;
  fromSelect.value = toSelect.value;
  toSelect.value   = tmp;
  updateCurrencySymbol();
  // Reconvert only if a valid result is already shown
  if (!resultDisplay.classList.contains('d-none')) {
    convertCurrency();
  }
}

/**
 * Handle a quick-pair button click.
 * @param {HTMLButtonElement} btn
 */
function applyQuickPair(btn) {
  const from = btn.dataset.from;
  const to   = btn.dataset.to;
  fromSelect.value = from;
  toSelect.value   = to;
  updateCurrencySymbol();
  convertCurrency();
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 6 — SYMBOL SYNC
   ═══════════════════════════════════════════════════════════════ */

/**
 * Update the currency symbol prefix badge to match the FROM currency.
 */
function updateCurrencySymbol() {
  const code = fromSelect.value;
  const meta = CURRENCY_META[code];
  currSymbol.textContent = meta ? meta.symbol : code;
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 7 — FORMATTING UTILITIES
   ═══════════════════════════════════════════════════════════════ */

/**
 * Format a number for display with up to 6 significant decimal places.
 * Uses the browser's Intl.NumberFormat for locale-aware commas.
 * @param {number} value
 * @returns {string}
 */
function formatNumber(value) {
  if (isNaN(value)) return '—';
  // For very large or very small numbers, use exponential; else locale string
  if (Math.abs(value) < 0.0001 && value !== 0) {
    return value.toExponential(4);
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}

/**
 * Format an exchange rate with enough precision to be useful.
 * @param {number} rate
 * @returns {string}
 */
function formatRate(rate) {
  if (isNaN(rate)) return '—';
  if (rate === 0)   return '0';
  if (Math.abs(rate) >= 100) return rate.toFixed(2);
  if (Math.abs(rate) >= 1)   return rate.toFixed(4);
  return rate.toFixed(6);
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 8 — EVENT LISTENERS
   ═══════════════════════════════════════════════════════════════ */

// Convert button click
convertBtn.addEventListener('click', () => convertCurrency());

// Swap button click
swapBtn.addEventListener('click', () => swapCurrencies());

// FROM select change → update symbol prefix
fromSelect.addEventListener('change', () => updateCurrencySymbol());

// Quick pair buttons
quickBtns.forEach((btn) => {
  btn.addEventListener('click', () => applyQuickPair(btn));
});

// Allow Enter key to trigger conversion from amount field
amountInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') convertCurrency();
});

// Clear validation error as user types
amountInput.addEventListener('input', () => {
  if (amountInput.classList.contains('is-invalid')) {
    amountInput.classList.remove('is-invalid');
    amountError.classList.add('d-none');
  }
});

/* ═══════════════════════════════════════════════════════════════
   SECTION 9 — KICK OFF
   ═══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', init);

/*
 * ──────────────────────────────────────────────────────────────
 *  HOW TO RUN LOCALLY
 * ──────────────────────────────────────────────────────────────
 *  Option A — VS Code Live Server (recommended)
 *    1. Open the project folder in VS Code
 *    2. Install the "Live Server" extension
 *    3. Right-click index.html → "Open with Live Server"
 *
 *  Option B — Python simple server
 *    1. Open terminal in the project folder
 *    2. Run: python -m http.server 8080
 *    3. Visit: http://localhost:8080
 *
 *  Option C — Node.js serve package
 *    1. npm install -g serve
 *    2. serve .
 *    3. Visit the URL shown in your terminal
 *
 *  API DETAILS
 * ──────────────────────────────────────────────────────────────
 *  Provider : Frankfurter (https://www.frankfurter.app/)
 *  Auth     : None required — completely free & open
 *  Endpoint : https://api.frankfurter.app/latest?amount=1000&from=USD&to=INR
 *  Rate     : No strict rate limit for reasonable use
 *  Data     : Updated daily from the European Central Bank
 * ──────────────────────────────────────────────────────────────
 */