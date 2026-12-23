/**
 * Pure, decimal-safe (integer paise) financial calculation engine.
 * Zero DOM dependencies. Zero side effects. Never mutates input state.
 */

import { getCategoryById } from './categories.js';

export const PAISE_PER_RUPEE = 100;
const MAX_AMOUNT_PAISE = 100000000 * PAISE_PER_RUPEE; // ₹10 crore sanity cap

/* ---------- Amount Parsing & Formatting ---------- */

export function toPaise(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees)) return 0;
  return Math.round(rupees * PAISE_PER_RUPEE);
}

export function fromPaise(paise) {
  if (typeof paise !== 'number' || !Number.isFinite(paise)) return 0;
  return paise / PAISE_PER_RUPEE;
}

/**
 * Safely parse user-entered rupee string into integer paise.
 * Accepts "500", "₹1,200.50", "0", " 250 ".
 * Rejects negative values (unless allowNegative), NaN, invalid letters, > 2 decimals rounded cleanly.
 */
export function parseAmountInput(raw, { allowZero = true, allowNegative = false } = {}) {
  if (raw === null || raw === undefined) {
    return { ok: false, paise: 0, error: 'Please enter an amount.' };
  }
  const cleaned = String(raw).replace(/[₹,\s]/g, '');
  if (cleaned === '') {
    return { ok: false, paise: 0, error: 'Please enter an amount.' };
  }
  // Strict decimal pattern: optional minus, digits, optional decimal part
  if (!/^-?\d+(\.\d{0,2})?$/.test(cleaned)) {
    return {
      ok: false,
      paise: 0,
      error: 'Please type numbers only (like 200 or 150.50).',
    };
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value)) {
    return { ok: false, paise: 0, error: 'That number is not valid.' };
  }
  if (!allowNegative && value < 0) {
    return {
      ok: false,
      paise: 0,
      error: 'Please enter a number that is 0 or more.',
    };
  }
  const paise = Math.round(value * PAISE_PER_RUPEE);
  if (!allowZero && paise === 0) {
    return { ok: false, paise: 0, error: 'Please enter an amount more than ₹0.' };
  }
  if (Math.abs(paise) > MAX_AMOUNT_PAISE) {
    return { ok: false, paise: 0, error: 'That amount looks too large. Please check it.' };
  }
  return { ok: true, paise, error: '' };
}

const inrFormatter0 = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const inrFormatter2 = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export function formatINR(paise, { showSign = false, forceDecimals = false } = {}) {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const abs = Math.abs(safe);
  const hasDecimals = forceDecimals || abs % 100 !== 0;
  const formatted = (hasDecimals ? inrFormatter2 : inrFormatter0).format(abs / 100);
  if (safe < 0) return `-${formatted}`;
  if (showSign && safe > 0) return `+${formatted}`;
  return formatted;
}

export function formatPlainNumber(paise) {
  if (!paise) return '';
  const val = paise / 100;
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

/* ---------- Date Helpers (Local Timezone Safe) ---------- */

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function todayISO(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

export function parseISODate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return null;
  }
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export function addDaysISO(iso, days) {
  const dt = parseISODate(iso) || new Date();
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}

export function diffDaysISO(fromIso, toIso) {
  const a = parseISODate(fromIso);
  const b = parseISODate(toIso);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function getMonthKey(iso) {
  if (typeof iso === 'string' && /^\d{4}-\d{2}/.test(iso)) {
    return iso.slice(0, 7);
  }
  return todayISO().slice(0, 7);
}

export function shiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`;
}

export function getMonthRange(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  return {
    start: `${y}-${pad2(m)}-01`,
    end: `${y}-${pad2(m)}-${pad2(daysInMonth)}`,
    daysInMonth,
    year: y,
    month: m,
  };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function getMonthLabel(monthKey, short = false) {
  const [y, m] = monthKey.split('-').map(Number);
  const name = (short ? SHORT_MONTHS : MONTH_NAMES)[(m || 1) - 1] || '';
  return `${name} ${y}`;
}

export function getWeekKey(iso) {
  const dt = parseISODate(iso) || new Date();
  // Monday as start of week
  const day = dt.getDay();
  const diffToMon = (day === 0 ? -6 : 1) - day;
  const mon = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + diffToMon);
  return `W-${todayISO(mon)}`;
}

export function getWeekRange(weekKey) {
  const start = weekKey.replace(/^W-/, '');
  return { start, end: addDaysISO(start, 6) };
}

export function getShortDateLabel(iso, today = todayISO()) {
  const diff = diffDaysISO(today, iso);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  const dt = parseISODate(iso);
  if (!dt) return iso;
  return `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
}

export function getDueLabel(dueDate, isPaid, today = todayISO()) {
  if (isPaid) return { text: 'Paid', tone: 'good', days: 0 };
  const days = diffDaysISO(today, dueDate);
  if (days < 0) {
    const abs = Math.abs(days);
    return {
      text: `${abs} ${abs === 1 ? 'day' : 'days'} overdue`,
      tone: 'bad',
      days,
    };
  }
  if (days === 0) return { text: 'Due today', tone: 'warn', days: 0 };
  if (days === 1) return { text: 'Due tomorrow', tone: 'warn', days: 1 };
  if (days <= 5) return { text: `Due in ${days} days`, tone: 'warn', days };
  return { text: `Due in ${days} days`, tone: 'neutral', days };
}

/* ---------- Expense Overlap & Effective Calculation ---------- */

/**
 * Determine if an expense falls inside a summary's period.
 */
export function isExpenseInSummaryPeriod(expense, summary) {
  if (summary.summaryPeriod === 'month') {
    const key = summary.periodKey || getMonthKey(summary.date);
    return getMonthKey(expense.date) === key;
  }
  if (summary.summaryPeriod === 'week') {
    const key = summary.periodKey || getWeekKey(summary.date);
    return getWeekKey(expense.date) === key;
  }
  return getMonthKey(expense.date) === getMonthKey(summary.date);
}

/**
 * Returns annotated expenses where transactions explicitly covered by a summary
 * are flagged `_coveredBySummaryId` and excluded from totals to prevent double-counting.
 */
export function annotateExpenses(expenses = []) {
  const coveredMap = new Map();
  for (const exp of expenses) {
    if (exp.entryType === 'summary' && Array.isArray(exp.coveredIds)) {
      for (const cid of exp.coveredIds) {
        coveredMap.set(cid, exp.id);
      }
    }
  }
  return expenses.map((exp) => ({
    ...exp,
    _isCovered: exp.entryType !== 'summary' && coveredMap.has(exp.id),
    _coveredBySummaryId: coveredMap.get(exp.id) || null,
  }));
}

/**
 * Find potential overlaps between a candidate category summary and existing
 * individual transactions in the same category and period.
 */
export function findMatchingTransactions(expenses, categoryId, summaryPeriod, date, excludeId = null) {
  const fakeSummary = {
    summaryPeriod,
    date,
    periodKey: summaryPeriod === 'week' ? getWeekKey(date) : getMonthKey(date),
  };
  return expenses.filter(
    (e) =>
      e.id !== excludeId &&
      e.entryType !== 'summary' &&
      e.categoryId === categoryId &&
      isExpenseInSummaryPeriod(e, fakeSummary)
  );
}

/**
 * Check if an expense is likely an accidental duplicate of an existing one.
 */
export function findDuplicateExpense(expenses, candidate, excludeId = null) {
  return (
    expenses.find(
      (e) =>
        e.id !== excludeId &&
        e.categoryId === candidate.categoryId &&
        e.amountPaise === candidate.amountPaise &&
        e.date === candidate.date &&
        e.entryType === candidate.entryType &&
        (e.note || '').trim().toLowerCase() === (candidate.note || '').trim().toLowerCase()
    ) || null
  );
}

export function getEffectiveExpenses(expenses = []) {
  return annotateExpenses(expenses).filter((e) => !e._isCovered);
}

/* ---------- Core Remaining Money Calculator ---------- */

export function calculateBalance(state, today = todayISO()) {
  const startingMoney = state.startingMoney || {
    amountPaise: 0,
    mode: 'total',
    bankUpiPaise: 0,
    cashPaise: 0,
    asOfDate: today,
    skipped: true,
  };

  let startingPaise = 0;
  if (!startingMoney.skipped) {
    if (startingMoney.mode === 'split') {
      startingPaise = (startingMoney.bankUpiPaise || 0) + (startingMoney.cashPaise || 0);
    } else {
      startingPaise = startingMoney.amountPaise || 0;
    }
  }

  const incomeEntries = Array.isArray(state.incomeEntries) ? state.incomeEntries : [];
  const receivedExtraIncomeEntries = [];
  const expectedIncomeEntries = [];
  let receivedExtraIncomePaise = 0;
  let expectedIncomePaise = 0;
  let includedInStartIncomePaise = 0;

  for (const inc of incomeEntries) {
    const amt = Math.max(0, inc.amountPaise || 0);
    if (inc.alreadyInStartingBalance) {
      includedInStartIncomePaise += amt;
      continue;
    }
    const isFuture = inc.date && inc.date > today;
    if (isFuture || inc.isReceived === false) {
      expectedIncomeEntries.push(inc);
      expectedIncomePaise += amt;
    } else {
      receivedExtraIncomeEntries.push(inc);
      receivedExtraIncomePaise += amt;
    }
  }

  const effectiveAll = getEffectiveExpenses(state.expenses || []);
  const countedExpenses = effectiveAll.filter(
    (e) => !e.alreadySubtractedFromStart && (!e.date || e.date <= today)
  );
  const spentPaise = countedExpenses.reduce((sum, e) => sum + Math.max(0, e.amountPaise || 0), 0);

  const totalAvailablePaise = startingPaise + receivedExtraIncomePaise;
  const moneyLeftPaise = totalAvailablePaise - spentPaise;

  const hasAnyMoney = totalAvailablePaise > 0 || spentPaise > 0;
  const spentPercent =
    totalAvailablePaise > 0
      ? Math.min(100, Math.round((spentPaise / totalAvailablePaise) * 100))
      : spentPaise > 0
      ? 100
      : 0;
  const leftPercent =
    totalAvailablePaise > 0 && moneyLeftPaise > 0
      ? Math.max(0, 100 - spentPercent)
      : 0;

  let status = 'good';
  let statusLabel = 'Doing fine';
  if (moneyLeftPaise < 0) {
    status = 'bad';
    statusLabel = 'Over your money';
  } else if (!hasAnyMoney) {
    status = 'info';
    statusLabel = 'Ready to start';
  } else if (moneyLeftPaise === 0 && spentPaise > 0) {
    status = 'warn';
    statusLabel = 'All money used';
  } else if (
    totalAvailablePaise > 0 &&
    (moneyLeftPaise / totalAvailablePaise <= 0.2 || moneyLeftPaise < 50000)
  ) {
    status = 'warn';
    statusLabel = 'Running low';
  }

  // Plain-language explanation sentence
  let explanation = '';
  if (moneyLeftPaise < 0) {
    explanation = `You have spent ${formatINR(Math.abs(moneyLeftPaise))} more than the money you recorded receiving.`;
  } else if (!hasAnyMoney) {
    explanation = 'Add the money you have right now or what you spend to see your balance.';
  } else if (receivedExtraIncomePaise > 0) {
    explanation = `You started with ${formatINR(startingPaise)}, got ${formatINR(receivedExtraIncomePaise)} more, and spent ${formatINR(spentPaise)}. You have ${formatINR(moneyLeftPaise)} left.`;
  } else {
    explanation = `You had ${formatINR(startingPaise)}. You spent ${formatINR(spentPaise)}. You have ${formatINR(moneyLeftPaise)} left.`;
  }

  // Category split for active balance expenses
  const breakdown = calculateCategoryBreakdown(countedExpenses, state.customCategories || []);

  return {
    startingPaise,
    startingSkipped: !!startingMoney.skipped,
    receivedExtraIncomePaise,
    receivedExtraIncomeEntries,
    includedInStartIncomePaise,
    expectedIncomePaise,
    expectedIncomeEntries: expectedIncomeEntries.sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    totalAvailablePaise,
    spentPaise,
    moneyLeftPaise,
    spentPercent,
    leftPercent,
    status,
    statusLabel,
    explanation,
    countedExpenses,
    breakdown,
  };
}

/**
 * Effective tag for an expense: uses explicit per-expense override (`spendingTag`)
 * when set by the student, otherwise falls back to the category's default group.
 * Returns 'essential' | 'personal' (where 'personal' = Lifestyle).
 */
export function getExpenseTag(exp, customCategories = []) {
  if (exp?.spendingTag === 'essential' || exp?.spendingTag === 'personal') {
    return exp.spendingTag;
  }
  return getCategoryById(exp?.categoryId, customCategories).group === 'essential'
    ? 'essential'
    : 'personal';
}

export function calculateCategoryBreakdown(effectiveExpenses = [], customCategories = []) {
  const byCategory = new Map();
  let essentialPaise = 0;
  let personalPaise = 0;

  for (const exp of effectiveExpenses) {
    const cat = getCategoryById(exp.categoryId, customCategories);
    const tag = getExpenseTag(exp, customCategories);
    const amt = Math.max(0, exp.amountPaise || 0);
    if (tag === 'essential') {
      essentialPaise += amt;
    } else {
      personalPaise += amt;
    }
    const key = `${cat.id}__${tag}`;
    const prev = byCategory.get(key) || { category: { ...cat, group: tag }, amountPaise: 0, count: 0 };
    prev.amountPaise += amt;
    prev.count += 1;
    byCategory.set(key, prev);
  }

  const totalPaise = essentialPaise + personalPaise;
  const essentialPct = totalPaise > 0 ? Math.round((essentialPaise / totalPaise) * 100) : 0;
  const personalPct = totalPaise > 0 ? 100 - essentialPct : 0;

  const categories = Array.from(byCategory.values())
    .map((item) => ({
      ...item,
      pctOfTotal: totalPaise > 0 ? Math.round((item.amountPaise / totalPaise) * 100) : 0,
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  return {
    totalPaise,
    essentialPaise,
    personalPaise,
    essentialPct,
    personalPct,
    essentialCategories: categories.filter((c) => c.category.group === 'essential'),
    personalCategories: categories.filter((c) => c.category.group !== 'essential'),
    allCategories: categories,
  };
}

/**
 * Money Leak vs Budget Stress Detector (20% of budget rule).
 * - Lifestyle (personal) > 20% of budget => Money leak (pinpoints categories & individual spends).
 * - Essential > 20% of budget => Budget stress, NOT a money leak.
 * Uses integer math (`amount * 5 > budget`) to avoid floating-point errors.
 */
export function calculateMoneyLeaks(breakdown, countedExpenses = [], budgetPaise = 0, customCategories = []) {
  const safeBudget = Math.max(0, Math.round(budgetPaise || 0));
  const basisPaise = safeBudget > 0 ? safeBudget : breakdown.totalPaise;
  const usesSpentFallback = safeBudget === 0 && breakdown.totalPaise > 0;
  const thresholdPaise = Math.round(basisPaise * 0.2);

  const essentialPaise = breakdown.essentialPaise || 0;
  const lifestylePaise = breakdown.personalPaise || 0;

  const essentialPctOfBudget = basisPaise > 0 ? Math.round((essentialPaise / basisPaise) * 100) : 0;
  const lifestylePctOfBudget = basisPaise > 0 ? Math.round((lifestylePaise / basisPaise) * 100) : 0;

  const isLifestyleLeak = basisPaise > 0 && lifestylePaise * 5 > basisPaise;
  const isEssentialStress = basisPaise > 0 && essentialPaise * 5 > basisPaise;
  const lifestyleOverPaise = isLifestyleLeak ? lifestylePaise - thresholdPaise : 0;

  // Individual spends sorted largest first so students can spot exact leaks immediately
  const essentialItems = [];
  const lifestyleItems = [];
  for (const exp of countedExpenses) {
    const tag = getExpenseTag(exp, customCategories);
    const enriched = { ...exp, _tag: tag };
    if (tag === 'essential') essentialItems.push(enriched);
    else lifestyleItems.push(enriched);
  }
  essentialItems.sort((a, b) => (b.amountPaise || 0) - (a.amountPaise || 0));
  lifestyleItems.sort((a, b) => (b.amountPaise || 0) - (a.amountPaise || 0));

  // Individual lifestyle categories above 20% or top leak contributors
  const lifestyleCategories = (breakdown.personalCategories || []).map((c) => ({
    ...c,
    pctOfBudget: basisPaise > 0 ? Math.round((c.amountPaise / basisPaise) * 100) : 0,
    isOver20: basisPaise > 0 && c.amountPaise * 5 > basisPaise,
  }));

  const essentialCategories = (breakdown.essentialCategories || []).map((c) => ({
    ...c,
    pctOfBudget: basisPaise > 0 ? Math.round((c.amountPaise / basisPaise) * 100) : 0,
    isOver20: basisPaise > 0 && c.amountPaise * 5 > basisPaise,
  }));

  return {
    budgetPaise: basisPaise,
    usesSpentFallback,
    thresholdPaise,
    essentialPaise,
    lifestylePaise,
    essentialPctOfBudget,
    lifestylePctOfBudget,
    isLifestyleLeak,
    isEssentialStress,
    lifestyleOverPaise,
    essentialItems,
    lifestyleItems,
    topLeakCategories: lifestyleCategories.slice(0, 4),
    lifestyleCategories,
    essentialCategories,
  };
}

/* ---------- Upcoming Payments Calculator ---------- */

export function calculateUpcoming(upcomingPayments = [], moneyLeftPaise = 0, today = todayISO()) {
  const unpaid = upcomingPayments
    .filter((p) => !p.isPaid)
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const paid = upcomingPayments
    .filter((p) => p.isPaid)
    .sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || ''));

  const totalUpcomingPaise = unpaid.reduce((s, p) => s + Math.max(0, p.amountPaise || 0), 0);
  const afterUpcomingPaise = moneyLeftPaise - totalUpcomingPaise;
  const shortfallPaise = afterUpcomingPaise < 0 ? Math.abs(afterUpcomingPaise) : 0;

  let message = '';
  let tone = 'good';
  if (unpaid.length === 0) {
    message = 'No upcoming payments added right now.';
    tone = 'info';
  } else if (afterUpcomingPaise < 0) {
    message = `You may not have enough money for your upcoming payments. Short by ${formatINR(shortfallPaise)}.`;
    tone = 'bad';
  } else if (afterUpcomingPaise === 0) {
    message = 'After these payments, you may have ₹0 left.';
    tone = 'warn';
  } else if (moneyLeftPaise > 0 && afterUpcomingPaise / moneyLeftPaise <= 0.2) {
    message = `After these payments, you may have ${formatINR(afterUpcomingPaise)} left (very tight).`;
    tone = 'warn';
  } else {
    message = `After these payments, you may have ${formatINR(afterUpcomingPaise)} left.`;
    tone = 'good';
  }

  return {
    unpaid,
    paid,
    totalUpcomingPaise,
    afterUpcomingPaise,
    shortfallPaise,
    message,
    tone,
  };
}

/* ---------- What-If Purchase Simulator (Pure, Never Mutates) ---------- */

/**
 * Pure purchase impact analyzer.
 * Backward compatible with (currentLeftPaise, purchasePaise, upcomingTotalPaise),
 * and supports optional 4th `context` argument for monthly spending %, Essential vs Lifestyle
 * flagging, recurring frequency impact, and runway days delta.
 */
export function calculateWhatIfPurchase(currentLeftPaise, purchasePaise, upcomingTotalPaise = 0, context = null) {
  const safePurchase = Math.max(0, Math.round(purchasePaise || 0));
  const afterPaise = currentLeftPaise - safePurchase;
  const afterWithUpcomingPaise = afterPaise - Math.max(0, upcomingTotalPaise || 0);

  const frequency = context?.frequency || 'once'; // 'once' | 'weekly' | 'monthly'
  const category = context?.categoryId
    ? getCategoryById(context.categoryId, context.customCategories || [])
    : null;
  const group = context?.group || category?.group || 'personal';
  const isEssential = group === 'essential';

  // Effective monthly and yearly cost depending on frequency
  const monthlyImpactPaise =
    frequency === 'weekly'
      ? Math.round(safePurchase * 52 / 12)
      : safePurchase; // both 'once' (this month) and 'monthly' hit this month by safePurchase
  const yearlyImpactPaise =
    frequency === 'weekly'
      ? safePurchase * 52
      : frequency === 'monthly'
      ? safePurchase * 12
      : safePurchase;

  const baseEss = context?.breakdown?.essentialPaise || 0;
  const basePer = context?.breakdown?.personalPaise || 0;
  const baseTotal = baseEss + basePer;
  const newEss = isEssential ? baseEss + monthlyImpactPaise : baseEss;
  const newPer = isEssential ? basePer : basePer + monthlyImpactPaise;
  const newTotal = newEss + newPer;

  const essPctBefore = baseTotal > 0 ? Math.round((baseEss / baseTotal) * 100) : 0;
  const perPctBefore = baseTotal > 0 ? 100 - essPctBefore : 0;
  const essPctAfter = newTotal > 0 ? Math.round((newEss / newTotal) * 100) : 0;
  const perPctAfter = newTotal > 0 ? 100 - essPctAfter : 0;
  const monthlyIncreasePct = baseTotal > 0 ? Math.round((monthlyImpactPaise / baseTotal) * 100) : null;

  // Runway impact (days before vs after)
  const avgDailyPaise = context?.avgDailyPaise || 0;
  const runwayBeforeDays =
    context?.runwayDays !== undefined && context?.runwayDays !== null
      ? context.runwayDays
      : avgDailyPaise > 0 && currentLeftPaise >= 0
      ? Math.floor(currentLeftPaise / avgDailyPaise)
      : null;

  let runwayAfterDays = null;
  let runwayDeltaDays = null;
  if (avgDailyPaise > 0) {
    const newDaily =
      frequency === 'weekly'
        ? avgDailyPaise + Math.round(safePurchase / 7)
        : frequency === 'monthly'
        ? avgDailyPaise + Math.round(safePurchase / 30)
        : avgDailyPaise;
    runwayAfterDays = afterPaise <= 0 ? 0 : Math.floor(afterPaise / Math.max(1, newDaily));
    if (runwayBeforeDays !== null) {
      runwayDeltaDays = runwayAfterDays - runwayBeforeDays;
    }
  }

  if (safePurchase === 0) {
    return {
      beforePaise: currentLeftPaise,
      purchasePaise: 0,
      afterPaise: currentLeftPaise,
      afterWithUpcomingPaise: currentLeftPaise - Math.max(0, upcomingTotalPaise || 0),
      shortfallPaise: 0,
      severity: 'idle',
      message: 'Type an amount above to see how this affects your money, monthly spending, and how long it lasts.',
      upcomingNote: '',
      group,
      isEssential,
      categoryName: category?.name || (isEssential ? 'Essential need' : 'Lifestyle spending'),
      frequency,
      monthlyImpactPaise: 0,
      yearlyImpactPaise: 0,
      monthlySpentBeforePaise: baseTotal,
      monthlySpentAfterPaise: baseTotal,
      monthlyIncreasePct: 0,
      essPctBefore,
      perPctBefore,
      essPctAfter: essPctBefore,
      perPctAfter: perPctBefore,
      essPaiseAfter: baseEss,
      perPaiseAfter: basePer,
      runwayBeforeDays,
      runwayAfterDays: runwayBeforeDays,
      runwayDeltaDays: 0,
      flagTone: 'info',
      flagTitle: isEssential ? 'Essential need' : 'Lifestyle spending',
      flagMessage: isEssential
        ? 'Essential needs help with daily life and studies.'
        : 'Lifestyle spending is optional — nice to have when there is room.',
      balanceTip: '',
    };
  }

  let severity = 'good';
  let message = `After this purchase, you'll have ${formatINR(afterPaise)} left.`;
  let shortfallPaise = 0;

  if (afterPaise < 0) {
    severity = 'bad';
    shortfallPaise = Math.abs(afterPaise);
    message = `You don't currently have enough money for this purchase. You would be short by ${formatINR(shortfallPaise)}.`;
  } else if (afterPaise === 0) {
    severity = 'warn';
    message = 'This purchase would use all the money you have left right now.';
  } else if ((currentLeftPaise > 0 && afterPaise / currentLeftPaise <= 0.25) || afterPaise < 50000) {
    severity = 'warn';
    message = `After this purchase, you'll have ${formatINR(afterPaise)} left. This may leave you with very little money for the rest of the month.`;
  }

  let upcomingNote = '';
  if (upcomingTotalPaise > 0 && afterPaise >= 0) {
    if (afterWithUpcomingPaise < 0) {
      upcomingNote = `Heads up: You also have ${formatINR(upcomingTotalPaise)} in upcoming payments. After this purchase, you would be short by ${formatINR(Math.abs(afterWithUpcomingPaise))} for them.`;
    } else {
      upcomingNote = `After your ${formatINR(upcomingTotalPaise)} in upcoming payments too, you would have ${formatINR(afterWithUpcomingPaise)} left.`;
    }
  }

  // Essential vs Lifestyle smart flag (informative & non-shaming)
  let flagTone = isEssential ? 'essential' : 'personal';
  let flagTitle = isEssential ? 'Essential need' : 'Lifestyle spending';
  let flagMessage = '';

  if (isEssential) {
    if (afterPaise < 0 || afterWithUpcomingPaise < 0) {
      flagTone = 'warn';
      flagTitle = 'Essential need — tight on money';
      flagMessage = 'This is something you need, so see if you can pause some lifestyle spending or plan ahead for upcoming payments.';
    } else if (severity === 'warn') {
      flagTone = 'warn';
      flagTitle = 'Essential need — low buffer left';
      flagMessage = `Necessary for daily life or studies, though it leaves ${formatINR(afterPaise)} left right now.`;
    } else {
      flagTone = 'good';
      flagTitle = 'Essential need — fits your money';
      flagMessage = `This goes toward necessities, and your essential share stays at ${essPctAfter}% of spending.`;
    }
  } else {
    // Lifestyle / Personal spending
    if (afterPaise < 0) {
      flagTone = 'bad';
      flagTitle = 'Flag: Lifestyle over balance';
      flagMessage = `This optional spend is ${formatINR(shortfallPaise)} more than you currently have left.`;
    } else if (upcomingTotalPaise > 0 && afterWithUpcomingPaise < 0) {
      flagTone = 'bad';
      flagTitle = 'Flag: Lifestyle may block upcoming bills';
      flagMessage = `You have ${formatINR(upcomingTotalPaise)} in upcoming essential bills. This lifestyle spend could leave you short by ${formatINR(Math.abs(afterWithUpcomingPaise))} for them.`;
    } else if (newTotal > 0 && perPctAfter > 50) {
      flagTone = 'warn';
      flagTitle = 'Flag: High lifestyle share';
      flagMessage = `After this, lifestyle spending would be ${perPctAfter}% of your total spending (more than half).`;
    } else if (frequency !== 'once' && currentLeftPaise > 0 && monthlyImpactPaise / currentLeftPaise >= 0.25) {
      flagTone = 'warn';
      flagTitle = 'Flag: Big recurring lifestyle spend';
      flagMessage = `At ${formatINR(monthlyImpactPaise)}/month (${formatINR(yearlyImpactPaise)}/year), this takes a large part of your budget every month.`;
    } else if (newTotal > 0 && perPctAfter >= 40) {
      flagTone = 'warn';
      flagTitle = 'Heads up: Lifestyle rising';
      flagMessage = `After this, lifestyle spending would reach ${perPctAfter}% of your spending. Essential needs would be ${essPctAfter}%.`;
    } else {
      flagTone = 'good';
      flagTitle = 'Lifestyle spending — looks balanced';
      flagMessage = `Your essential needs stay protected (${essPctAfter}%) and lifestyle stays at ${perPctAfter}% of spending.`;
    }
  }

  // Concrete balance tip using student's own personal categories when available
  let balanceTip = '';
  const personalCats = (context?.breakdown?.personalCategories || []).filter((c) => c.amountPaise > 0);
  if (!isEssential && (flagTone === 'warn' || flagTone === 'bad') && personalCats.length > 0) {
    const topP = personalCats[0];
    const suggest = Math.min(topP.amountPaise, Math.round(safePurchase * 0.5 / 5000) * 5000 || 5000);
    balanceTip = `Tip to stay balanced: cutting ${formatINR(suggest)} from ${topP.category.name.toLowerCase()} would help make room for this.`;
  } else if (isEssential && afterPaise < 0 && personalCats.length > 0) {
    balanceTip = `Tip: pausing ${personalCats[0].category.name.toLowerCase()} (${formatINR(personalCats[0].amountPaise)}) could help cover part of this essential cost.`;
  }

  return {
    beforePaise: currentLeftPaise,
    purchasePaise: safePurchase,
    afterPaise,
    afterWithUpcomingPaise,
    shortfallPaise,
    severity,
    message,
    upcomingNote,
    group,
    isEssential,
    categoryName: category?.name || (isEssential ? 'Essential need' : 'Lifestyle spending'),
    frequency,
    monthlyImpactPaise,
    yearlyImpactPaise,
    monthlySpentBeforePaise: baseTotal,
    monthlySpentAfterPaise: newTotal,
    monthlyIncreasePct,
    essPctBefore,
    perPctBefore,
    essPctAfter,
    perPctAfter,
    essPaiseAfter: newEss,
    perPaiseAfter: newPer,
    runwayBeforeDays,
    runwayAfterDays,
    runwayDeltaDays,
    flagTone,
    flagTitle,
    flagMessage,
    balanceTip,
  };
}

/* ---------- What-If Spend Less Simulator (Pure, Never Mutates) ---------- */

export function calculateWhatIfSavings(categoriesList = [], reductionsByCatId = {}, context = null) {
  let monthlySavingsPaise = 0;
  let newEssPaise = 0;
  let newPerPaise = 0;
  let totalCurrentPaise = 0;

  const rows = categoriesList.map((item) => {
    const rawCut = reductionsByCatId[item.category.id] || 0;
    const cutPaise = Math.min(Math.max(0, Math.round(rawCut)), item.amountPaise);
    const newAmt = item.amountPaise - cutPaise;
    monthlySavingsPaise += cutPaise;
    totalCurrentPaise += item.amountPaise;
    if (item.category.group === 'essential') newEssPaise += newAmt;
    else newPerPaise += newAmt;
    return {
      category: item.category,
      currentPaise: item.amountPaise,
      cutPaise,
      newPaise: newAmt,
      yearlySavingsPaise: cutPaise * 12,
    };
  });

  const newTotalPaise = newEssPaise + newPerPaise;
  const essPctAfter = newTotalPaise > 0 ? Math.round((newEssPaise / newTotalPaise) * 100) : 0;
  const perPctAfter = newTotalPaise > 0 ? 100 - essPctAfter : 0;

  // Calculate how many extra days the money lasts with the lower spending pace
  let extraDays = 0;
  let newRunwayDays = null;
  const currentLeft = context?.moneyLeftPaise ?? 0;
  const avgDaily = context?.avgDailyPaise ?? 0;
  if (avgDaily > 0 && currentLeft > 0) {
    const currentDays = Math.floor(currentLeft / avgDaily);
    const dailyReduction = Math.round(monthlySavingsPaise / 30);
    const newDaily = Math.max(100, avgDaily - dailyReduction); // floor ₹1/day
    newRunwayDays = Math.min(365, Math.floor(currentLeft / newDaily));
    extraDays = Math.max(0, newRunwayDays - currentDays);
  }

  return {
    rows,
    monthlySavingsPaise,
    yearlySavingsPaise: monthlySavingsPaise * 12,
    totalCurrentPaise,
    newTotalPaise,
    essPctAfter,
    perPctAfter,
    extraDays,
    newRunwayDays,
  };
}

/* ---------- What-If Extra Income Simulator (Pure, Never Mutates) ---------- */

export function calculateWhatIfIncome(currentLeftPaise, bonusPaise, avgDailyPaise = 0, upcomingTotalPaise = 0) {
  const safeBonus = Math.max(0, Math.round(bonusPaise || 0));
  const afterPaise = currentLeftPaise + safeBonus;
  const afterBillsPaise = afterPaise - Math.max(0, upcomingTotalPaise || 0);
  const daysBefore = avgDailyPaise > 0 && currentLeftPaise > 0 ? Math.floor(currentLeftPaise / avgDailyPaise) : 0;
  const daysAfter = avgDailyPaise > 0 && afterPaise > 0 ? Math.floor(afterPaise / avgDailyPaise) : 0;
  const extraDays = safeBonus > 0 && avgDailyPaise > 0 ? Math.max(0, daysAfter - daysBefore) : 0;
  const coversShortfall = currentLeftPaise - upcomingTotalPaise < 0 && afterBillsPaise >= 0;

  return {
    beforePaise: currentLeftPaise,
    bonusPaise: safeBonus,
    afterPaise,
    afterBillsPaise,
    daysBefore,
    daysAfter,
    extraDays,
    coversShortfall,
  };
}

/* ---------- How Long Will My Money Last (Smart Day-by-Day Runway Estimator) ---------- */

/**
 * Simulate money day-by-day accounting for daily spending pace, scheduled
 * unpaid upcoming payments on their exact due dates, and optional expected income.
 */
function simulateRunwayDays(startPaise, dailyPacePaise, unpaidBills = [], expectedIncome = [], today = todayISO(), maxDays = 365) {
  if (startPaise <= 0) return { days: 0, ranOutByBill: null, lastDate: today };
  if (dailyPacePaise <= 0 && unpaidBills.length === 0) return { days: maxDays, ranOutByBill: null, lastDate: addDaysISO(today, maxDays) };

  const billsByDay = new Map();
  for (const bill of unpaidBills) {
    const rawOffset = bill.dueDate ? diffDaysISO(today, bill.dueDate) : 1;
    const dayIdx = Math.max(1, rawOffset); // overdue/due-today hit on day 1
    const prev = billsByDay.get(dayIdx) || { amount: 0, titles: [] };
    prev.amount += Math.max(0, bill.amountPaise || 0);
    if (bill.title) prev.titles.push(bill.title);
    billsByDay.set(dayIdx, prev);
  }

  const incomeByDay = new Map();
  for (const inc of expectedIncome) {
    const rawOffset = inc.date ? diffDaysISO(today, inc.date) : 1;
    const dayIdx = Math.max(1, rawOffset);
    incomeByDay.set(dayIdx, (incomeByDay.get(dayIdx) || 0) + Math.max(0, inc.amountPaise || 0));
  }

  let cash = startPaise;
  for (let d = 1; d <= maxDays; d++) {
    if (incomeByDay.has(d)) cash += incomeByDay.get(d);
    if (billsByDay.has(d)) {
      const hit = billsByDay.get(d);
      cash -= hit.amount;
      if (cash < 0) {
        return { days: d - 1, ranOutByBill: hit.titles[0] || 'upcoming payment', lastDate: addDaysISO(today, Math.max(0, d - 1)) };
      }
    }
    cash -= dailyPacePaise;
    if (cash < 0) {
      return { days: d - 1, ranOutByBill: null, lastDate: addDaysISO(today, Math.max(0, d - 1)) };
    }
  }
  return { days: maxDays, ranOutByBill: null, lastDate: addDaysISO(today, maxDays), capped: true };
}

export function calculateRunway(state, balance, today = todayISO()) {
  const moneyLeftPaise = balance.moneyLeftPaise;
  const upcoming = calculateUpcoming(state.upcomingPayments || [], moneyLeftPaise, today);
  const customCategories = state.customCategories || [];

  if (moneyLeftPaise < 0) {
    return {
      status: 'negative',
      days: null,
      daysWithBills: null,
      daysWithExpectedIncome: null,
      daysAfterUpcoming: null,
      essentialOnlyDays: null,
      avgDailyPaise: 0,
      essentialDailyPaise: 0,
      personalDailyPaise: 0,
      headline: `Short by ${formatINR(Math.abs(moneyLeftPaise))}`,
      message: `You have spent ${formatINR(Math.abs(moneyLeftPaise))} more than the money you recorded receiving.`,
      upcomingNote: upcoming.unpaid.length > 0 ? upcoming.message : '',
      expectedIncomeNote: formatExpectedIncomeNote(balance.expectedIncomeEntries, today),
      scenarios: null,
      isEstimate: true,
    };
  }

  if (moneyLeftPaise === 0) {
    return {
      status: 'zero',
      days: 0,
      daysWithBills: 0,
      daysWithExpectedIncome: 0,
      daysAfterUpcoming: 0,
      essentialOnlyDays: 0,
      avgDailyPaise: 0,
      essentialDailyPaise: 0,
      personalDailyPaise: 0,
      headline: 'No money left right now',
      message: 'You have ₹0 left from the money you recorded.',
      upcomingNote: upcoming.unpaid.length > 0 ? upcoming.message : '',
      expectedIncomeNote: formatExpectedIncomeNote(balance.expectedIncomeEntries, today),
      scenarios: null,
      isEstimate: true,
    };
  }

  // Look at effective expenses in last 30 days up to today
  const windowStart = addDaysISO(today, -29);
  const recentExpenses = getEffectiveExpenses(state.expenses || []).filter(
    (e) => e.date && e.date >= windowStart && e.date <= today && (e.amountPaise || 0) > 0
  );

  // Exclude one-time huge expenses if regular expenses also exist so estimate isn't skewed
  const regularRecent = recentExpenses.filter((e) => !e.isOneTime);
  const usedExpenses = regularRecent.length > 0 ? regularRecent : recentExpenses;
  const skippedOneTimeCount = recentExpenses.length - usedExpenses.length;

  const totalRecentPaise = usedExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);

  if (usedExpenses.length === 0 || totalRecentPaise === 0) {
    return {
      status: 'no_data',
      days: null,
      daysWithBills: null,
      daysWithExpectedIncome: null,
      daysAfterUpcoming: null,
      essentialOnlyDays: null,
      avgDailyPaise: 0,
      essentialDailyPaise: 0,
      personalDailyPaise: 0,
      headline: 'Need more info',
      message: 'We need a little more spending history to estimate this accurately.',
      upcomingNote: upcoming.unpaid.length > 0 ? upcoming.message : '',
      expectedIncomeNote: formatExpectedIncomeNote(balance.expectedIncomeEntries, today),
      scenarios: null,
      isEstimate: true,
    };
  }

  // Split regular spending into Essential vs Lifestyle pace
  let essRecentPaise = 0;
  let perRecentPaise = 0;
  for (const exp of usedExpenses) {
    const cat = getCategoryById(exp.categoryId, customCategories);
    if (cat.group === 'essential') essRecentPaise += exp.amountPaise || 0;
    else perRecentPaise += exp.amountPaise || 0;
  }

  const earliestDate = usedExpenses.reduce(
    (min, e) => (e.date < min ? e.date : min),
    usedExpenses[0].date
  );
  const observedDays = Math.max(1, diffDaysISO(earliestDate, today) + 1);
  const avgDailyPaise = Math.round(totalRecentPaise / observedDays);
  const essentialDailyPaise = Math.round(essRecentPaise / observedDays);
  const personalDailyPaise = Math.round(perRecentPaise / observedDays);

  if (avgDailyPaise <= 0) {
    return {
      status: 'no_data',
      days: null,
      daysWithBills: null,
      daysWithExpectedIncome: null,
      daysAfterUpcoming: null,
      essentialOnlyDays: null,
      avgDailyPaise: 0,
      essentialDailyPaise: 0,
      personalDailyPaise: 0,
      headline: 'Need more info',
      message: 'We need a little more spending history to estimate this accurately.',
      upcomingNote: upcoming.unpaid.length > 0 ? upcoming.message : '',
      expectedIncomeNote: formatExpectedIncomeNote(balance.expectedIncomeEntries, today),
      scenarios: null,
      isEstimate: true,
    };
  }

  // Base flat pace (exact integer floor keeps Scenario D: ₹3,000 / ₹100 = 30 days)
  const days = Math.floor(moneyLeftPaise / avgDailyPaise);
  const lastDate = addDaysISO(today, days);
  const lastDateLabel = getShortDateLabel(lastDate, today);

  // Day-by-day calendar simulation WITH upcoming bills on their due dates
  const simWithBills = simulateRunwayDays(moneyLeftPaise, avgDailyPaise, upcoming.unpaid, [], today);
  const daysWithBills = upcoming.unpaid.length > 0 ? simWithBills.days : days;
  const billsLastDateLabel = getShortDateLabel(simWithBills.lastDate, today);

  // Day-by-day WITH upcoming bills AND future expected income
  const simWithIncome = simulateRunwayDays(
    moneyLeftPaise,
    avgDailyPaise,
    upcoming.unpaid,
    balance.expectedIncomeEntries || [],
    today
  );
  const daysWithExpectedIncome =
    (balance.expectedIncomeEntries || []).length > 0 ? simWithIncome.days : daysWithBills;

  const daysAfterUpcoming =
    upcoming.totalUpcomingPaise > 0
      ? upcoming.afterUpcomingPaise <= 0
        ? 0
        : Math.floor(upcoming.afterUpcomingPaise / avgDailyPaise)
      : days;

  // Essential-only stretch estimate
  const essentialOnlyDays =
    essentialDailyPaise > 0 && personalDailyPaise > 0
      ? Math.min(365, Math.floor(moneyLeftPaise / essentialDailyPaise))
      : null;

  // 3-scenario pace range (-20% slower, current, +20% faster)
  const slowerDaily = Math.max(100, Math.round(avgDailyPaise * 0.8));
  const fasterDaily = Math.max(100, Math.round(avgDailyPaise * 1.2));
  const scenarios = {
    spendLessDays: simulateRunwayDays(moneyLeftPaise, slowerDaily, upcoming.unpaid, [], today).days,
    currentDays: daysWithBills,
    spendMoreDays: simulateRunwayDays(moneyLeftPaise, fasterDaily, upcoming.unpaid, [], today).days,
    lessDailyPaise: slowerDaily,
    moreDailyPaise: fasterDaily,
  };

  // Confidence level based on observed days
  const isLowHistory = observedDays < 3;
  const confidence = observedDays >= 10 ? 'Good estimate' : observedDays >= 3 ? 'Fair estimate' : 'Early estimate';

  let message = `At your current spending pace (about ${formatINR(avgDailyPaise)}/day), your money could last around ${days} ${days === 1 ? 'day' : 'days'} (until around ${lastDateLabel}).`;
  if (isLowHistory) {
    message += ' This is an early estimate — it gets more accurate as you add more days of spending.';
  }
  if (skippedOneTimeCount > 0) {
    message += ` We left out ${skippedOneTimeCount} one-time expense${skippedOneTimeCount === 1 ? '' : 's'} so your daily pace stays realistic.`;
  }

  let upcomingNote = '';
  if (upcoming.totalUpcomingPaise > 0) {
    if (upcoming.afterUpcomingPaise < 0) {
      upcomingNote = `After your ${formatINR(upcoming.totalUpcomingPaise)} upcoming payments, you would be short by ${formatINR(upcoming.shortfallPaise)}.`;
    } else if (simWithBills.ranOutByBill) {
      upcomingNote = `Including your ${formatINR(upcoming.totalUpcomingPaise)} upcoming payments, your money may run short around ${billsLastDateLabel} (${simWithBills.ranOutByBill}).`;
    } else {
      upcomingNote = `Including your ${formatINR(upcoming.totalUpcomingPaise)} upcoming payments on their due dates, your money could last around ${daysWithBills} ${daysWithBills === 1 ? 'day' : 'days'} (until around ${billsLastDateLabel}).`;
    }
  }

  const stretchNote =
    essentialOnlyDays && essentialOnlyDays > days
      ? `If you spend only on essential needs (${formatINR(essentialDailyPaise)}/day), your money could last around ${essentialOnlyDays} days instead of ${days}.`
      : '';

  const incomeBoostNote =
    (balance.expectedIncomeEntries || []).length > 0 && daysWithExpectedIncome > daysWithBills
      ? `If your expected future income arrives on time, it could stretch to around ${daysWithExpectedIncome} days.`
      : '';

  return {
    status: daysWithBills <= 7 ? 'warn' : 'ok',
    days,
    daysWithBills,
    daysWithExpectedIncome,
    daysAfterUpcoming,
    essentialOnlyDays,
    lastDateLabel,
    billsLastDateLabel,
    avgDailyPaise,
    essentialDailyPaise,
    personalDailyPaise,
    observedDays,
    isLowHistory,
    confidence,
    headline: `Around ${days} ${days === 1 ? 'day' : 'days'}`,
    message,
    upcomingNote,
    stretchNote,
    incomeBoostNote,
    expectedIncomeNote: formatExpectedIncomeNote(balance.expectedIncomeEntries, today),
    scenarios,
    isEstimate: true,
  };
}

function formatExpectedIncomeNote(expectedEntries = [], today = todayISO()) {
  if (!expectedEntries || expectedEntries.length === 0) return '';
  const next = expectedEntries[0];
  const when = next.date ? getShortDateLabel(next.date, today).toLowerCase() : 'later';
  const total = expectedEntries.reduce((s, e) => s + (e.amountPaise || 0), 0);
  if (expectedEntries.length === 1) {
    return `You also expect ${formatINR(next.amountPaise)} (${next.label || 'income'}) ${when === 'today' ? 'today' : 'on ' + getShortDateLabel(next.date, today)}. That is not counted in today's money yet.`;
  }
  return `You also expect ${formatINR(total)} across ${expectedEntries.length} future payments (next on ${getShortDateLabel(next.date, today)}). That is not counted yet.`;
}

/* ---------- Monthly Report (Equivalent-Period Comparison) ---------- */

export function calculateMonthlyReport(state, monthKey, today = todayISO()) {
  const { start, end, daysInMonth } = getMonthRange(monthKey);
  const currentMonthKey = getMonthKey(today);
  const isCurrentMonth = monthKey === currentMonthKey;

  const todayDt = parseISODate(today) || new Date();
  const cutoffDay = isCurrentMonth ? Math.min(todayDt.getDate(), daysInMonth) : daysInMonth;
  const effectiveEnd = `${monthKey}-${pad2(cutoffDay)}`;

  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevRange = getMonthRange(prevMonthKey);
  const prevCutoffDay = Math.min(cutoffDay, prevRange.daysInMonth);
  const prevEnd = `${prevMonthKey}-${pad2(prevCutoffDay)}`;

  const effectiveAll = getEffectiveExpenses(state.expenses || []);
  const monthExpenses = effectiveAll.filter((e) => e.date >= start && e.date <= end);
  const monthExpensesEquiv = effectiveAll.filter((e) => e.date >= start && e.date <= effectiveEnd);
  const prevExpensesEquiv = effectiveAll.filter((e) => e.date >= prevRange.start && e.date <= prevEnd);

  const monthIncome = (state.incomeEntries || []).filter(
    (i) => i.date >= start && i.date <= end && (i.isReceived !== false || i.date <= today)
  );
  const totalReceivedPaise = monthIncome.reduce((s, i) => s + (i.amountPaise || 0), 0);

  const breakdown = calculateCategoryBreakdown(monthExpenses, state.customCategories || []);
  const equivBreakdown = calculateCategoryBreakdown(monthExpensesEquiv, state.customCategories || []);
  const prevBreakdown = calculateCategoryBreakdown(prevExpensesEquiv, state.customCategories || []);

  // SINGLE SOURCE OF TRUTH: For the current month, sync directly with calculateBalance()
  // so editing money on Home immediately carries forward into the Monthly Report!
  const liveBalance = isCurrentMonth ? calculateBalance(state, today) : null;
  const moneyReceivedForReport = isCurrentMonth
    ? liveBalance.totalAvailablePaise
    : totalReceivedPaise;
  const usedStartingFallback = isCurrentMonth && liveBalance.totalAvailablePaise > totalReceivedPaise;

  const totalSpentForReport = isCurrentMonth ? liveBalance.spentPaise : breakdown.totalPaise;
  const moneyKeptPaise = isCurrentMonth
    ? liveBalance.moneyLeftPaise
    : moneyReceivedForReport - breakdown.totalPaise;
  const biggestCategory = breakdown.allCategories[0] || null;

  // Comparison sentences (neutral, everyday language)
  const insights = [];
  const hasPrevData = prevExpensesEquiv.length > 0;
  const periodNote = isCurrentMonth
    ? `Comparing ${getMonthLabel(monthKey, true).split(' ')[0]} 1–${cutoffDay} with ${getMonthLabel(prevMonthKey, true).split(' ')[0]} 1–${prevCutoffDay}.`
    : `Comparing full ${getMonthLabel(monthKey)} with ${getMonthLabel(prevMonthKey)}.`;

  if (hasPrevData) {
    const spentDiff = equivBreakdown.totalPaise - prevBreakdown.totalPaise;
    if (spentDiff > 0) {
      insights.push({
        icon: 'trendUp',
        text: `You spent ${formatINR(spentDiff)} more than in the same period of ${getMonthLabel(prevMonthKey, true)}.`,
      });
    } else if (spentDiff < 0) {
      insights.push({
        icon: 'trendDown',
        text: `You kept ${formatINR(Math.abs(spentDiff))} more compared to the same period of ${getMonthLabel(prevMonthKey, true)}.`,
      });
    } else {
      insights.push({
        icon: 'check',
        text: `Your spending is the same as the same period of ${getMonthLabel(prevMonthKey, true)}.`,
      });
    }

    // Category-level diffs
    const allCatIds = new Set([
      ...equivBreakdown.allCategories.map((c) => c.category.id),
      ...prevBreakdown.allCategories.map((c) => c.category.id),
    ]);
    const diffs = [];
    for (const cid of allCatIds) {
      const cur = equivBreakdown.allCategories.find((c) => c.category.id === cid);
      const prv = prevBreakdown.allCategories.find((c) => c.category.id === cid);
      const diff = (cur?.amountPaise || 0) - (prv?.amountPaise || 0);
      if (Math.abs(diff) >= 5000) {
        // ₹50+ meaningful difference
        diffs.push({
          name: (cur || prv).category.name,
          diff,
        });
      }
    }
    diffs.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
    for (const d of diffs.slice(0, 3)) {
      if (d.diff > 0) {
        insights.push({
          icon: 'info',
          text: `You spent ${formatINR(d.diff)} more on ${d.name.toLowerCase()} than last month.`,
        });
      } else {
        insights.push({
          icon: 'check',
          text: `Your ${d.name.toLowerCase()} spending decreased by ${formatINR(Math.abs(d.diff))}.`,
        });
      }
    }
  } else if (monthExpenses.length > 0) {
    insights.push({
      icon: 'info',
      text: `Once you track spending in ${getMonthLabel(prevMonthKey, true)} or next month, you'll see easy month-by-month comparisons here.`,
    });
  }

  // Gentle savings opportunities (personal spending categories)
  const opportunities = breakdown.personalCategories
    .filter((c) => c.amountPaise >= 20000)
    .slice(0, 2)
    .map((c) => {
      const suggestedCut = Math.round(c.amountPaise * 0.2 / 5000) * 5000 || 5000;
      return {
        category: c.category,
        currentPaise: c.amountPaise,
        suggestedCutPaise: suggestedCut,
        yearlyPaise: suggestedCut * 12,
      };
    });

  return {
    monthKey,
    monthLabel: getMonthLabel(monthKey),
    prevMonthKey,
    prevMonthLabel: getMonthLabel(prevMonthKey),
    isCurrentMonth,
    periodNote,
    hasPrevData,
    totalReceivedPaise: moneyReceivedForReport,
    usedStartingFallback,
    totalSpentPaise: totalSpentForReport,
    moneyKeptPaise,
    essentialPaise: breakdown.essentialPaise,
    personalPaise: breakdown.personalPaise,
    essentialPct: breakdown.essentialPct,
    personalPct: breakdown.personalPct,
    biggestCategory,
    allCategories: breakdown.allCategories,
    breakdown,
    monthExpenses,
    insights,
    opportunities,
    expenseCount: monthExpenses.length,
  };
}

/**
 * Generate list of available month keys for the report switcher.
 */
export function getAvailableMonths(state, today = todayISO()) {
  const keys = new Set([getMonthKey(today), shiftMonthKey(getMonthKey(today), -1)]);
  for (const e of state.expenses || []) {
    if (e.date) keys.add(getMonthKey(e.date));
  }
  for (const i of state.incomeEntries || []) {
    if (i.date) keys.add(getMonthKey(i.date));
  }
  return Array.from(keys).sort().reverse();
}
