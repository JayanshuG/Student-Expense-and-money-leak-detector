/**
 * Realistic sample student data for Demo Mode.
 * Dates are generated relative to today so charts, runway, and reports always feel alive!
 */

import { addDaysISO, getMonthKey, shiftMonthKey, todayISO, pad2 } from './money.js';

export function buildDemoState(today = todayISO()) {
  const thisMonth = getMonthKey(today);
  const prevMonth = shiftMonthKey(thisMonth, -1);
  const day = Number(today.slice(8, 10));

  const clampDay = (mk, d) => {
    const [y, m] = mk.split('-').map(Number);
    const max = new Date(y, m, 0).getDate();
    return `${mk}-${pad2(Math.min(Math.max(1, d), max))}`;
  };

  return {
    version: 1,
    onboardingComplete: true,
    language: 'en',
    startingMoney: {
      amountPaise: 800000, // ₹8,000
      mode: 'split',
      bankUpiPaise: 650000,
      cashPaise: 150000,
      asOfDate: `${thisMonth}-01`,
      skipped: false,
    },
    incomeEntries: [
      {
        id: 'demo_inc_1',
        label: 'Monthly money from parents',
        amountPaise: 800000,
        frequency: 'monthly',
        dayOfMonth: 1,
        date: `${thisMonth}-01`,
        alreadyInStartingBalance: true,
        isReceived: true,
      },
      {
        id: 'demo_inc_2',
        label: 'Scholarship part-payment',
        amountPaise: 150000,
        frequency: 'sometimes',
        date: addDaysISO(today, 9),
        alreadyInStartingBalance: false,
        isReceived: false,
      },
      {
        id: 'demo_inc_prev',
        label: 'Monthly money from parents',
        amountPaise: 800000,
        frequency: 'monthly',
        dayOfMonth: 1,
        date: `${prevMonth}-01`,
        alreadyInStartingBalance: true,
        isReceived: true,
      },
    ],
    expenses: [
      // Current month realistic spending (total ₹3,500 -> ₹4,500 left!)
      {
        id: 'demo_e_1',
        categoryId: 'food',
        amountPaise: 110000,
        note: 'Mess & lunch tiffin',
        date: clampDay(thisMonth, Math.max(1, day - 12)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_2',
        categoryId: 'groceries',
        amountPaise: 42000,
        note: 'Fruits, milk & snacks',
        date: clampDay(thisMonth, Math.max(1, day - 9)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_3',
        categoryId: 'travel',
        amountPaise: 58000,
        note: 'Bus pass & auto rides',
        date: clampDay(thisMonth, Math.max(1, day - 8)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_4',
        categoryId: 'books',
        amountPaise: 26000,
        note: 'Notebooks & printouts',
        date: clampDay(thisMonth, Math.max(1, day - 6)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_5',
        categoryId: 'eating_out',
        amountPaise: 48000,
        note: 'Dosa & momos with friends',
        date: clampDay(thisMonth, Math.max(1, day - 4)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_6',
        categoryId: 'tea_snacks',
        amountPaise: 18000,
        note: 'Evening chai & samosa',
        date: clampDay(thisMonth, Math.max(1, day - 3)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_7',
        categoryId: 'movies',
        amountPaise: 28000,
        note: 'Weekend movie ticket',
        date: clampDay(thisMonth, Math.max(1, day - 2)),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_8',
        categoryId: 'food',
        amountPaise: 12000,
        note: 'Canteen lunch',
        date: addDaysISO(today, -1),
        entryType: 'transaction',
      },
      {
        id: 'demo_e_9',
        categoryId: 'tea_snacks',
        amountPaise: 8000,
        note: 'Tea & biscuits',
        date: today,
        entryType: 'transaction',
      },

      // Previous month spending (already reflected before Dec 1 starting money snapshot!)
      {
        id: 'demo_p_1',
        categoryId: 'food',
        amountPaise: 125000,
        note: 'Mess & lunch tiffin',
        date: clampDay(prevMonth, Math.min(8, day)),
        entryType: 'transaction',
        alreadySubtractedFromStart: true,
      },
      {
        id: 'demo_p_2',
        categoryId: 'travel',
        amountPaise: 73000,
        note: 'Bus pass & train ticket',
        date: clampDay(prevMonth, Math.min(10, day)),
        entryType: 'transaction',
        alreadySubtractedFromStart: true,
      },
      {
        id: 'demo_p_3',
        categoryId: 'eating_out',
        amountPaise: 22000,
        note: 'Cafe snack',
        date: clampDay(prevMonth, Math.min(12, day)),
        entryType: 'transaction',
        alreadySubtractedFromStart: true,
      },
      {
        id: 'demo_p_4',
        categoryId: 'shopping',
        amountPaise: 65000,
        note: 'T-shirt & socks',
        date: clampDay(prevMonth, Math.min(14, day)),
        entryType: 'transaction',
        alreadySubtractedFromStart: true,
      },
      {
        id: 'demo_p_5',
        categoryId: 'recharge',
        amountPaise: 29900,
        note: 'Mobile recharge',
        date: clampDay(prevMonth, 20),
        entryType: 'transaction',
        alreadySubtractedFromStart: true,
      },
    ],
    upcomingPayments: [
      {
        id: 'demo_up_1',
        title: 'College exam fee',
        amountPaise: 100000,
        dueDate: addDaysISO(today, 5),
        categoryId: 'college_fees',
        isPaid: false,
      },
      {
        id: 'demo_up_2',
        title: 'Phone recharge',
        amountPaise: 29900,
        dueDate: addDaysISO(today, 12),
        categoryId: 'recharge',
        isPaid: false,
      },
    ],
    customCategories: [],
    preferences: {
      lowBalanceThresholdPaise: 50000,
    },
  };
}
