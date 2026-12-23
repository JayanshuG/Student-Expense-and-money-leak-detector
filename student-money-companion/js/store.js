/**
 * Reliable localStorage persistence with strict separation between
 * real user data and sample demo data.
 */

import { todayISO } from './money.js';
import { buildDemoState } from './demo-data.js';

const USER_KEY = 'mymoney_user_v1';
const DEMO_KEY = 'mymoney_demo_v1';
const MODE_KEY = 'mymoney_mode_v1';

export function createEmptyState(today = todayISO()) {
  return {
    version: 1,
    onboardingComplete: false,
    language: 'en',
    startingMoney: {
      amountPaise: 0,
      mode: 'total',
      bankUpiPaise: 0,
      cashPaise: 0,
      asOfDate: today,
      skipped: false,
    },
    incomeEntries: [],
    expenses: [],
    upcomingPayments: [],
    customCategories: [],
    preferences: {
      lowBalanceThresholdPaise: 50000,
    },
  };
}

function sanitizeState(raw) {
  const empty = createEmptyState();
  if (!raw || typeof raw !== 'object') return empty;
  return {
    version: 1,
    onboardingComplete: Boolean(raw.onboardingComplete),
    language: typeof raw.language === 'string' ? raw.language : 'en',
    startingMoney: {
      amountPaise: Number.isFinite(raw.startingMoney?.amountPaise) ? raw.startingMoney.amountPaise : 0,
      mode: raw.startingMoney?.mode === 'split' ? 'split' : 'total',
      bankUpiPaise: Number.isFinite(raw.startingMoney?.bankUpiPaise) ? raw.startingMoney.bankUpiPaise : 0,
      cashPaise: Number.isFinite(raw.startingMoney?.cashPaise) ? raw.startingMoney.cashPaise : 0,
      asOfDate: typeof raw.startingMoney?.asOfDate === 'string' ? raw.startingMoney.asOfDate : empty.startingMoney.asOfDate,
      skipped: Boolean(raw.startingMoney?.skipped),
    },
    incomeEntries: Array.isArray(raw.incomeEntries) ? raw.incomeEntries : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    upcomingPayments: Array.isArray(raw.upcomingPayments) ? raw.upcomingPayments : [],
    customCategories: Array.isArray(raw.customCategories) ? raw.customCategories : [],
    preferences: {
      lowBalanceThresholdPaise: Number.isFinite(raw.preferences?.lowBalanceThresholdPaise)
        ? raw.preferences.lowBalanceThresholdPaise
        : 50000,
    },
  };
}

export function isDemoMode() {
  try {
    return localStorage.getItem(MODE_KEY) === 'demo';
  } catch {
    return false;
  }
}

export function loadState(demo = isDemoMode()) {
  try {
    const key = demo ? DEMO_KEY : USER_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (demo) {
        const freshDemo = buildDemoState();
        saveState(freshDemo, true);
        return freshDemo;
      }
      return createEmptyState();
    }
    return sanitizeState(JSON.parse(raw));
  } catch {
    return demo ? buildDemoState() : createEmptyState();
  }
}

export function saveState(state, demo = isDemoMode()) {
  try {
    const key = demo ? DEMO_KEY : USER_KEY;
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function enterDemoMode() {
  try {
    localStorage.setItem(MODE_KEY, 'demo');
    const existing = localStorage.getItem(DEMO_KEY);
    if (!existing) {
      const fresh = buildDemoState();
      saveState(fresh, true);
      return fresh;
    }
    return loadState(true);
  } catch {
    return buildDemoState();
  }
}

export function resetDemoData() {
  const fresh = buildDemoState();
  saveState(fresh, true);
  return fresh;
}

export function exitDemoMode() {
  try {
    localStorage.setItem(MODE_KEY, 'user');
  } catch {
    // ignore storage errors
  }
  return loadState(false);
}

export function resetUserData() {
  const fresh = createEmptyState();
  saveState(fresh, false);
  return fresh;
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function exportStateAsJSON(state, demo = false) {
  const payload = JSON.stringify({ app: 'MyMoney', isDemo: demo, exportedAt: new Date().toISOString(), data: state }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mymoney-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
