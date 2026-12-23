/**
 * Plain-language text dictionary.
 * Structured so Hindi (hi) and Marathi (mr) can be added easily later.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', ready: true },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी (Coming soon)', ready: false },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी (Coming soon)', ready: false },
];

export const STRINGS = {
  en: {
    appName: 'MyMoney',
    appTagline: 'Simple money helper for students',

    // Navigation
    navHome: 'Home',
    navSpend: 'Spend',
    navWhatIf: 'What if?',
    navMore: 'More',
    addSpending: 'Add spending',

    // Welcome
    welcomeHeadline: 'Know where your money goes.',
    welcomeSub:
      "Enter the money you receive and what you spend. We'll help you understand how much is left and what you can do with it.",
    getStarted: 'Get started',
    tryDemo: 'Try with sample data',
    privacyShort: 'No account needed. Your data stays on this phone or computer.',

    // Onboarding Step 1
    step1Title: 'How much money do you get?',
    step1Sub: 'From parents, scholarship, part-time work, or anywhere else.',
    frequencyQuestion: 'How often do you get this money?',
    freqWeekly: 'Every week',
    freqWeeklySub: 'Like every Monday',
    freqMonthly: 'Every month',
    freqMonthlySub: 'Like start of the month',
    freqSometimes: 'Sometimes',
    freqSometimesSub: 'Not on a fixed day',
    freqOnce: 'Just once',
    freqOnceSub: 'A one-time amount',

    // Onboarding Step 2
    step2Title: 'How much money do you have right now?',
    step2Sub: 'Add the money in your bank account, UPI-linked account, and cash in your pocket.',
    totalOnly: 'One total amount',
    splitBankCash: 'Bank / UPI + Cash',
    bankUpiLabel: 'Bank / UPI money',
    cashLabel: 'Cash in hand',

    // Onboarding Step 3
    step3Title: 'What do you usually spend money on?',
    step3Sub: 'Tap anything to add what you spent. You can skip and add more later.',

    // Dashboard
    heresYourMoney: "Here's your money.",
    moneyYouHaveLeft: 'Money you have left',
    whereDidItGo: 'Where did your money go?',
    essentialNeeds: 'Essential needs',
    personalSpending: 'Personal spending',
    moneyLastTitle: 'How long can your money last?',
    comingUp: 'Coming up',

    // What-If
    whatIfSpendMore: 'What if I spend more?',
    thinkingOfBuying: 'Thinking of buying something?',
    howMuchWantSpend: 'How much do you want to spend?',
    whatIfSpendLess: 'What if I spend less?',
    simulationBadge: 'Just a guess — does not change your real money.',

    // Report
    monthlyReportTitle: 'Your month with money.',

    // Upcoming
    upcomingQuestion: 'Do you have any payments coming up?',

    // Demo
    demoBannerText: 'You are viewing sample student data. Your real data is safe.',
    resetDemo: 'Reset sample',
    exitDemo: 'Use my data',
  },
};

export function t(key, lang = 'en') {
  const pack = STRINGS[lang] || STRINGS.en;
  return pack[key] ?? STRINGS.en[key] ?? key;
}
