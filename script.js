const API_KEY = '0523bf2c243675022528c2712e3b10ba';

const currencies = ['RUB', 'USD', 'EUR', 'GBP'];

const banks = {
  ABC: { buy: 0.01,  sell: -0.005 },
  NEW: { buy: 0.02,  sell: -0.01  },
  AME: { buy: 0.015, sell: -0.015 },
  RED: { buy: 0.005, sell: -0.005 },
};

let state = {
  from:       'RUB',
  to:         'USD',
  bank:       'NEW',
  lastEdited: 'from',
  rate:       null,
};

const leftInput  = document.getElementById('leftInput');
const rightInput = document.getElementById('rightInput');
const leftHint   = document.getElementById('leftHint');
const rightHint  = document.getElementById('rightHint');
const buyRateEl  = document.getElementById('buyRate');
const sellRateEl = document.getElementById('sellRate');
const errorMsg   = document.getElementById('errorMsg');

function saveRate(from, to, rate) {
  localStorage.setItem(`rate_${from}_${to}`, String(rate));
}

function getSavedRate(from, to) {
  const val = localStorage.getItem(`rate_${from}_${to}`);
  return val ? parseFloat(val) : null;
}

async function fetchRate(from, to) {
  if (from === to) return 1;

  try {
    const res  = await fetch(`https://api.exchangerate.host/live?access_key=${API_KEY}&currencies=${from},${to}`);
    const data = await res.json();
    if (data?.quotes) {
      const rate = data.quotes[`USD${to}`] / data.quotes[`USD${from}`];
      if (isFinite(rate) && rate > 0) {
        saveRate(from, to, rate);
        return rate;
      }
    }
  } catch (_) {}

  try {
    const res  = await fetch(`https://open.er-api.com/v6/latest/${from}`);
    const data = await res.json();
    if (data?.rates?.[to]) {
      saveRate(from, to, data.rates[to]);
      return data.rates[to];
    }
  } catch (_) {}

  const cached = getSavedRate(from, to);
  if (cached) return cached;

  return null;
}

function showError(show) {
  errorMsg.style.display = show ? 'block' : 'none';
}

function fmt(num) {
  if (!num || !isFinite(num)) return '—';
  return parseFloat(num.toFixed(4)).toString();
}

async function calculate() {
  showError(false);

  if (!navigator.onLine) {
    const cached = getSavedRate(state.from, state.to);
    if (cached) {
      state.rate = cached;
      showError(true);
    } else {
      showError(true);
      return;
    }
  } else {
    const rate = await fetchRate(state.from, state.to);
    if (rate) {
      state.rate = rate;
    } else if (!state.rate) {
      showError(true);
      return;
    }
  }

  const rate = state.from === state.to ? 1 : state.rate;
  if (!rate) return;

  const b        = banks[state.bank];
  const buyRate  = rate * (1 + b.buy);
  const sellRate = rate * (1 + b.sell);

  if (state.lastEdited === 'from') {
    const amount = parseFloat(leftInput.value) || 0;
    rightInput.value = fmt(amount * rate);
  } else {
    const amount = parseFloat(rightInput.value) || 0;
    leftInput.value = fmt(amount / rate);
  }

  leftHint.textContent   = `1 ${state.from} = ${fmt(rate)} ${state.to}`;
  rightHint.textContent  = `1 ${state.to} = ${fmt(1 / rate)} ${state.from}`;
  buyRateEl.textContent  = fmt(buyRate);
  sellRateEl.textContent = fmt(sellRate);
}

function sanitize(val) {
  val = val.replace(',', '.');
  val = val.replace(/[^0-9.]/g, '');
  const parts = val.split('.');
  if (parts.length > 2) val = parts[0] + '.' + parts.slice(1).join('');
  if (parseFloat(val) > 10000) val = '10000';
  return val;
}

function setupTabs(containerId, onClick) {
  document.getElementById(containerId).addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (!btn) return;
    document.querySelectorAll(`#${containerId} .tab`).forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    onClick(btn.dataset.currency || btn.dataset.bank);
  });
}

leftInput.addEventListener('input', (e) => {
  e.target.value = sanitize(e.target.value);
  state.lastEdited = 'from';
  calculate();
});

rightInput.addEventListener('input', (e) => {
  e.target.value = sanitize(e.target.value);
  state.lastEdited = 'to';
  calculate();
});

window.addEventListener('online',  () => { showError(false); calculate(); });
window.addEventListener('offline', () => { calculate(); });

setupTabs('leftTabs',  (c) => { state.from = c; state.lastEdited = 'from'; calculate(); });
setupTabs('rightTabs', (c) => { state.to   = c; state.lastEdited = 'from'; calculate(); });
setupTabs('bankTabs',  (b) => { state.bank = b; calculate(); });

calculate();