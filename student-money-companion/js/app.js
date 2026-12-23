/**
 * MyMoney — Simple Student Money Helper
 * Entry experience: ENTER MONEY -> ADD SPENDING -> UNDERSTAND WHAT IS LEFT -> SEE WHAT HAPPENS NEXT
 */

import { t, SUPPORTED_LANGUAGES } from './i18n.js';
import { icon } from './icons.js';
import { getAllCategories, getCategoryById, UPCOMING_PRESETS } from './categories.js';
import {
  parseAmountInput,
  formatINR,
  formatPlainNumber,
  todayISO,
  addDaysISO,
  getMonthKey,
  getMonthLabel,
  getWeekKey,
  getShortDateLabel,
  getDueLabel,
  annotateExpenses,
  findMatchingTransactions,
  findDuplicateExpense,
  calculateBalance,
  calculateUpcoming,
  calculateWhatIfPurchase,
  calculateWhatIfSavings,
  calculateWhatIfIncome,
  calculateRunway,
  calculateMonthlyReport,
  calculateMoneyLeaks,
  getExpenseTag,
  getAvailableMonths,
} from './money.js';
import {
  isDemoMode,
  loadState,
  saveState,
  enterDemoMode,
  resetDemoData,
  exitDemoMode,
  resetUserData,
  uid,
  exportStateAsJSON,
} from './store.js';
import { renderDonutChart, renderSplitBar, renderTopCategoriesBarChart, renderWhatIfBar } from './charts.js';

/* ---------- App & Ephemeral UI State ---------- */

let demoMode = isDemoMode();
let state = loadState(demoMode);

const ui = {
  // Top-level route
  route: state.onboardingComplete ? 'home' : 'welcome',
  moreSub: null, // null | 'upcoming' | 'report' | 'income' | 'settings'

  // Onboarding draft (ephemeral until saved)
  obIncomeAmount: '',
  obIncomeFreq: 'monthly', // weekly | monthly | sometimes | once
  obIncomeDayOfMonth: '1',
  obIncomeDayOfWeek: 'Monday',
  obIncomeDate: todayISO(),
  obIncomeLabel: 'Money from parents',
  obExpectedRows: [{ date: addDaysISO(todayISO(), 7), amount: '', label: 'Expected money' }],
  obIncomeError: '',

  obStartMode: 'total', // total | split
  obStartTotal: '',
  obStartBank: '',
  obStartCash: '',
  obIncomeIncludedInStart: true,
  obStartError: '',

  // Home accordions & circular chart drilldown
  openEssential: false,
  openPersonal: false,
  donutSelected: null, // null | 'essential' | 'personal'
  reportDonutSelected: null, // null | 'essential' | 'personal'

  // Spend tab
  spendEntryMode: 'transaction', // transaction | summary
  spendSearch: '',
  spendFilterGroup: 'all', // all | essential | personal

  // What-If (NEVER touches saved state)
  whatIfPurchaseRaw: '',
  whatIfPurchaseError: '',
  whatIfGroup: 'personal', // 'essential' | 'personal'
  whatIfCategoryId: 'shopping',
  whatIfFrequency: 'once', // 'once' | 'weekly' | 'monthly'
  whatIfBonusRaw: '',
  whatIfReductions: {}, // { [categoryId]: paise }

  // Report tab
  reportMonthKey: getMonthKey(todayISO()),

  // Modal state
  modal: null,
  // modal types: 'expense' | 'customCat' | 'income' | 'upcoming' | 'startingMoney' | 'confirmReset' | 'confirmDuplicate' | 'confirmOverlap'
};

let toastTimer = null;
let lastDeleted = null; // { type: 'expense' | 'income' | 'upcoming', item }

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* ---------- Helpers ---------- */

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function persist() {
  saveState(state, demoMode);
}

function showToast(message, undoPayload = null) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  if (toastTimer) clearTimeout(toastTimer);
  lastDeleted = undoPayload;
  root.innerHTML = `
    <div class="toast" role="status">
      <span>${esc(message)}</span>
      ${undoPayload ? `<button type="button" class="toast-undo" data-action="undo-delete">Undo</button>` : ''}
    </div>
  `;
  toastTimer = setTimeout(() => {
    root.innerHTML = '';
    lastDeleted = null;
  }, undoPayload ? 5500 : 2800);
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function go(route, moreSub = null) {
  ui.route = route;
  ui.moreSub = moreSub;
  if (route === 'more' && moreSub === 'report') {
    const avail = getAvailableMonths(state);
    if (!avail.includes(ui.reportMonthKey)) ui.reportMonthKey = getMonthKey(todayISO());
  }
  render();
  scrollTop();
}

function openModal(modal) {
  ui.modal = modal;
  renderModal();
  setTimeout(() => {
    const focusTarget = document.querySelector('#modal-root [data-autofocus], #modal-root input, #modal-root button');
    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
  }, 40);
}

function closeModal() {
  ui.modal = null;
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

function getAllCats() {
  return getAllCategories(state.customCategories || []);
}

/* ---------- Main Shell Renderer ---------- */

function isOnboardingRoute() {
  return ['welcome', 'onboard-1', 'onboard-2', 'onboard-3'].includes(ui.route);
}

function render() {
  const app = document.getElementById('app');
  if (!app) return;

  const onboarding = isOnboardingRoute();
  const demoBanner = demoMode
    ? `
      <div class="demo-banner" role="region" aria-label="Sample data notice">
        <div class="demo-banner-inner">
          <div class="demo-banner-text">${icon('info', 18)} <span>${esc(t('demoBannerText'))}</span></div>
          <div class="demo-banner-actions">
            <button type="button" class="btn btn-sm btn-secondary" data-action="demo-reset">${esc(t('resetDemo'))}</button>
            <button type="button" class="btn btn-sm btn-primary" data-action="demo-exit">${esc(t('exitDemo'))}</button>
          </div>
        </div>
      </div>`
    : '';

  const header = onboarding
    ? ''
    : `
      <header class="top-header">
        <div class="top-header-inner">
          <button type="button" class="brand" data-action="nav" data-route="home" aria-label="MyMoney Home">
            <span class="brand-mark">₹</span>
            <span>${esc(t('appName'))}</span>
          </button>
          <nav class="desktop-nav" aria-label="Main navigation">
            ${navItemDesktop('home', 'home', t('navHome'))}
            ${navItemDesktop('spend', 'wallet', t('navSpend'))}
            ${navItemDesktop('whatif', 'calculator', t('navWhatIf'))}
            ${navItemDesktop('more', 'grid', t('navMore'))}
          </nav>
          <button type="button" class="header-add-btn" data-action="open-add-expense">
            ${icon('plus', 18)}
            <span>Add</span>
          </button>
        </div>
      </header>`;

  let content = '';
  switch (ui.route) {
    case 'welcome':
      content = renderWelcome();
      break;
    case 'onboard-1':
      content = renderOnboardStep1();
      break;
    case 'onboard-2':
      content = renderOnboardStep2();
      break;
    case 'onboard-3':
      content = renderOnboardStep3();
      break;
    case 'home':
      content = renderHome();
      break;
    case 'spend':
      content = renderSpend();
      break;
    case 'whatif':
      content = renderWhatIf();
      break;
    case 'more':
      content = renderMore();
      break;
    default:
      content = renderHome();
  }

  const bottomNav = onboarding
    ? ''
    : `
      <nav class="bottom-nav" aria-label="Mobile navigation">
        ${navItemBottom('home', 'home', t('navHome'))}
        ${navItemBottom('spend', 'wallet', t('navSpend'))}
        ${navItemBottom('whatif', 'calculator', t('navWhatIf'))}
        ${navItemBottom('more', 'grid', t('navMore'))}
      </nav>`;

  app.innerHTML = `
    ${demoBanner}
    ${header}
    <main id="main-content" class="main-container ${onboarding ? 'no-nav' : ''}">
      <div class="page-enter">${content}</div>
    </main>
    ${bottomNav}
  `;

  if (ui.modal) renderModal();
}

function navItemDesktop(route, iconName, label) {
  const active = ui.route === route ? 'active' : '';
  return `<button type="button" class="desktop-nav-btn ${active}" data-action="nav" data-route="${route}" aria-current="${active ? 'page' : 'false'}">${icon(iconName, 18)}<span>${esc(label)}</span></button>`;
}

function navItemBottom(route, iconName, label) {
  const active = ui.route === route ? 'active' : '';
  return `<button type="button" class="bottom-nav-btn ${active}" data-action="nav" data-route="${route}" aria-current="${active ? 'page' : 'false'}">${icon(iconName, 22)}<span>${esc(label)}</span></button>`;
}

/* ---------- Screen: Welcome ---------- */

function renderWelcome() {
  return `
    <section class="welcome-card">
      <div class="welcome-logo">${icon('wallet', 34)}</div>
      <h1 class="welcome-title">${esc(t('welcomeHeadline'))}</h1>
      <p class="welcome-sub">${esc(t('welcomeSub'))}</p>
      <div class="welcome-steps-preview" aria-hidden="true">
        <div class="welcome-pill">${icon('banknote', 20)}<span>Enter money</span></div>
        <div class="welcome-pill">${icon('bag', 20)}<span>Add spending</span></div>
        <div class="welcome-pill">${icon('checkCircle', 20)}<span>See what's left</span></div>
      </div>
      <button type="button" class="btn btn-primary btn-block" data-action="start-onboarding">
        <span>${esc(t('getStarted'))}</span>
        ${icon('arrowRight', 20)}
      </button>
      <button type="button" class="btn btn-soft btn-block mt-2" data-action="enter-demo">
        ${icon('spark', 18)}
        <span>${esc(t('tryDemo'))}</span>
      </button>
      <div class="privacy-note">
        ${icon('shield', 18)}
        <span><strong>Your privacy:</strong> ${esc(t('privacyShort'))} Nothing is sent to any bank or server.</span>
      </div>
    </section>
  `;
}

/* ---------- Onboarding Step 1: How much money do you get? ---------- */

function renderStepProgress(step) {
  return `
    <div class="step-header">
      <div class="step-progress" role="progressbar" aria-valuenow="${step}" aria-valuemin="1" aria-valuemax="3" aria-label="Step ${step} of 3">
        <div class="step-bar ${step >= 1 ? 'done' : ''}"></div>
        <div class="step-bar ${step >= 2 ? 'done' : ''}"></div>
        <div class="step-bar ${step >= 3 ? 'done' : ''}"></div>
      </div>
      <div class="step-label">Step ${step} of 3</div>
    </div>
  `;
}

function renderOnboardStep1() {
  const freq = ui.obIncomeFreq;
  const freqCards = [
    { id: 'weekly', title: t('freqWeekly'), sub: t('freqWeeklySub') },
    { id: 'monthly', title: t('freqMonthly'), sub: t('freqMonthlySub') },
    { id: 'sometimes', title: t('freqSometimes'), sub: t('freqSometimesSub') },
    { id: 'once', title: t('freqOnce'), sub: t('freqOnceSub') },
  ];

  let extra = '';
  if (freq === 'monthly') {
    extra = `
      <div class="field mt-2">
        <label class="label" for="ob-day-month">Which day of the month do you usually get it? (Optional)</label>
        <input id="ob-day-month" class="input" type="number" min="1" max="31" inputmode="numeric" value="${esc(ui.obIncomeDayOfMonth)}" data-bind="obIncomeDayOfMonth" placeholder="e.g. 1 or 5" />
      </div>`;
  } else if (freq === 'weekly') {
    extra = `
      <div class="field mt-2">
        <label class="label" for="ob-day-week">Which day do you usually get it? (Optional)</label>
        <select id="ob-day-week" class="select" data-bind="obIncomeDayOfWeek">
          ${DAYS_OF_WEEK.map((d) => `<option value="${d}" ${ui.obIncomeDayOfWeek === d ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </div>`;
  } else if (freq === 'once') {
    extra = `
      <div class="field mt-2">
        <label class="label" for="ob-once-date">When did you (or will you) get it? (Optional)</label>
        <input id="ob-once-date" class="input" type="date" value="${esc(ui.obIncomeDate)}" data-bind="obIncomeDate" />
      </div>`;
  } else if (freq === 'sometimes') {
    extra = `
      <div class="mt-2">
        <div class="label">Expecting money on a future date? (Optional)</div>
        <div class="stack" style="gap:8px;">
          ${ui.obExpectedRows
            .map(
              (row, i) => `
              <div class="split-input-grid" style="background:var(--bg); padding:10px; border-radius:12px; border:1px solid var(--border);">
                <div>
                  <label class="text-xs fw-700 text-muted" for="ob-exp-amt-${i}">Amount (₹)</label>
                  <input id="ob-exp-amt-${i}" class="input" type="text" inputmode="decimal" placeholder="1000" value="${esc(row.amount)}" data-ob-exp-field="amount" data-idx="${i}" />
                </div>
                <div>
                  <label class="text-xs fw-700 text-muted" for="ob-exp-date-${i}">Expected date</label>
                  <input id="ob-exp-date-${i}" class="input" type="date" value="${esc(row.date)}" data-ob-exp-field="date" data-idx="${i}" />
                </div>
              </div>`
            )
            .join('')}
        </div>
        <button type="button" class="btn-link mt-1" data-action="ob-add-expected">${icon('plus', 16)} Add another date</button>
      </div>`;
  }

  return `
    ${renderStepProgress(1)}
    <section class="onboard-card">
      <h1 class="onboard-title">${esc(t('step1Title'))}</h1>
      <p class="onboard-sub">${esc(t('step1Sub'))}</p>

      <div class="field">
        <label class="label" for="ob-income-amount">Amount in Rupees</label>
        <div class="money-input-wrap ${ui.obIncomeError ? 'invalid' : ''}">
          <span class="rupee-symbol">₹</span>
          <input id="ob-income-amount" class="money-input" type="text" inputmode="decimal" placeholder="8000" value="${esc(ui.obIncomeAmount)}" data-bind="obIncomeAmount" autocomplete="off" />
        </div>
        ${ui.obIncomeError ? `<span class="field-error">${esc(ui.obIncomeError)}</span>` : ''}
        <div class="chip-row">
          ${[1000, 2000, 5000, 8000, 10000].map((v) => `<button type="button" class="chip" data-action="ob-income-quick" data-val="${v}">₹${v.toLocaleString('en-IN')}</button>`).join('')}
        </div>
      </div>

      <div class="field">
        <div class="label">${esc(t('frequencyQuestion'))}</div>
        <div class="option-grid">
          ${freqCards
            .map(
              (c) => `
              <button type="button" class="option-card ${freq === c.id ? 'selected' : ''}" data-action="ob-set-freq" data-freq="${c.id}" aria-pressed="${freq === c.id}">
                <strong>${esc(c.title)}</strong>
                <span>${esc(c.sub)}</span>
              </button>`
            )
            .join('')}
        </div>
      </div>

      ${extra}

      <div class="onboard-footer">
        <button type="button" class="btn btn-ghost" data-action="ob-skip-1">Skip</button>
        <button type="button" class="btn btn-primary" data-action="ob-next-1">
          <span>Next</span>${icon('arrowRight', 18)}
        </button>
      </div>
    </section>
  `;
}

/* ---------- Onboarding Step 2: How much money right now? ---------- */

function renderOnboardStep2() {
  const bankParsed = parseAmountInput(ui.obStartBank || '0');
  const cashParsed = parseAmountInput(ui.obStartCash || '0');
  const splitSumPaise = (bankParsed.ok ? bankParsed.paise : 0) + (cashParsed.ok ? cashParsed.paise : 0);

  const incParsed = parseAmountInput(ui.obIncomeAmount || '');
  const hasIncomeFromStep1 = incParsed.ok && incParsed.paise > 0;

  return `
    ${renderStepProgress(2)}
    <section class="onboard-card">
      <button type="button" class="back-row" data-action="ob-back-2">${icon('arrowLeft', 18)} Back</button>
      <h1 class="onboard-title">${esc(t('step2Title'))}</h1>
      <p class="onboard-sub">${esc(t('step2Sub'))}</p>

      <div class="segmented mb-2" role="tablist" aria-label="Entry mode">
        <button type="button" class="seg-btn ${ui.obStartMode === 'total' ? 'active' : ''}" data-action="ob-start-mode" data-mode="total">${esc(t('totalOnly'))}</button>
        <button type="button" class="seg-btn ${ui.obStartMode === 'split' ? 'active' : ''}" data-action="ob-start-mode" data-mode="split">${esc(t('splitBankCash'))}</button>
      </div>

      ${
        ui.obStartMode === 'total'
          ? `
          <div class="field">
            <label class="label" for="ob-start-total">Total money right now</label>
            <div class="money-input-wrap ${ui.obStartError ? 'invalid' : ''}">
              <span class="rupee-symbol">₹</span>
              <input id="ob-start-total" class="money-input" type="text" inputmode="decimal" placeholder="${hasIncomeFromStep1 ? esc(ui.obIncomeAmount) : '5000'}" value="${esc(ui.obStartTotal)}" data-bind="obStartTotal" autocomplete="off" />
            </div>
            ${
              hasIncomeFromStep1 && !ui.obStartTotal
                ? `<button type="button" class="btn-link mt-1" data-action="ob-copy-income">Same as ${formatINR(incParsed.paise)} I entered</button>`
                : ''
            }
          </div>`
          : `
          <div class="split-input-grid">
            <div class="field">
              <label class="label" for="ob-start-bank">${esc(t('bankUpiLabel'))}</label>
              <div class="money-input-wrap compact">
                <span class="rupee-symbol">₹</span>
                <input id="ob-start-bank" class="money-input" type="text" inputmode="decimal" placeholder="0" value="${esc(ui.obStartBank)}" data-bind="obStartBank" autocomplete="off" />
              </div>
            </div>
            <div class="field">
              <label class="label" for="ob-start-cash">${esc(t('cashLabel'))}</label>
              <div class="money-input-wrap compact">
                <span class="rupee-symbol">₹</span>
                <input id="ob-start-cash" class="money-input" type="text" inputmode="decimal" placeholder="0" value="${esc(ui.obStartCash)}" data-bind="obStartCash" autocomplete="off" />
              </div>
            </div>
          </div>
          <div class="callout info mb-2">
            ${icon('calculator', 18)}
            <div class="callout-body">Total right now: <strong id="ob-split-total" class="tabular">${formatINR(splitSumPaise)}</strong><br/><span class="text-xs">Don't count the same money in both places.</span></div>
          </div>`
      }

      ${ui.obStartError ? `<span class="field-error mb-2">${esc(ui.obStartError)}</span>` : ''}

      ${
        hasIncomeFromStep1
          ? `
          <label class="checkbox-row mt-2">
            <input type="checkbox" ${ui.obIncomeIncludedInStart ? 'checked' : ''} data-bind-check="obIncomeIncludedInStart" />
            <span>
              <strong>My ${formatINR(incParsed.paise)} is already inside the money I have right now.</strong>
              <br/><span class="text-xs text-muted">Keep this checked so we don't count the same money twice.</span>
            </span>
          </label>`
          : ''
      }

      <div class="onboard-footer">
        <button type="button" class="btn btn-ghost" data-action="ob-skip-2">Skip for now</button>
        <button type="button" class="btn btn-primary" data-action="ob-next-2">
          <span>Next</span>${icon('arrowRight', 18)}
        </button>
      </div>
    </section>
  `;
}

/* ---------- Onboarding Step 3: Add spending ---------- */

function renderOnboardStep3() {
  const bal = calculateBalance(state);
  const addedCount = state.expenses.length;

  return `
    ${renderStepProgress(3)}
    <section class="onboard-card">
      <button type="button" class="back-row" data-action="ob-back-3">${icon('arrowLeft', 18)} Back</button>
      <h1 class="onboard-title">${esc(t('step3Title'))}</h1>
      <p class="onboard-sub">${esc(t('step3Sub'))}</p>

      ${
        addedCount > 0
          ? `
          <div class="callout good mb-2">
            ${icon('checkCircle', 18)}
            <div class="callout-body">
              <strong>Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} — ${formatINR(bal.spentPaise)} spent.</strong>
              ${!bal.startingSkipped ? `Money left so far: <strong class="tabular">${formatINR(bal.moneyLeftPaise)}</strong>.` : ''}
            </div>
          </div>`
          : ''
      }

      ${renderCategoryPicker('essential', false)}
      ${renderCategoryPicker('personal', false)}

      <div class="onboard-footer">
        <button type="button" class="btn btn-ghost" data-action="ob-finish">${addedCount > 0 ? 'Done' : 'Skip for now'}</button>
        <button type="button" class="btn btn-primary" data-action="ob-finish">
          <span>See my money</span>${icon('arrowRight', 18)}
        </button>
      </div>
    </section>
  `;
}

function renderCategoryPicker(group, showAddCustom = true) {
  const cats = getAllCats().filter((c) => c.group === group);
  const heading = group === 'essential' ? 'Essential needs' : 'Personal spending';
  return `
    <div class="cat-group-title">${heading}</div>
    <div class="cat-grid">
      ${cats
        .map(
          (cat) => `
          <button type="button" class="cat-card" data-action="pick-category" data-cat="${esc(cat.id)}">
            <span class="cat-icon ${cat.group}">${icon(cat.icon, 20)}</span>
            <span class="cat-name">${esc(cat.name)}</span>
          </button>`
        )
        .join('')}
      ${
        showAddCustom && group === 'personal'
          ? `
          <button type="button" class="cat-card add-custom" data-action="open-custom-cat">
            <span class="cat-icon" style="background:var(--primary-soft); color:var(--primary);">${icon('plus', 20)}</span>
            <span class="cat-name">Add your own</span>
          </button>`
          : ''
      }
    </div>
  `;
}

function renderSyncStrip(bal, showEdit = false) {
  const tone = bal.moneyLeftPaise < 0 ? 'bad' : bal.status === 'warn' ? 'warn' : 'good';
  return `
    <div class="sync-strip" aria-label="Your current live balance">
      <div class="sync-strip-main">
        <span class="text-secondary text-sm">Money left right now:</span>
        <span class="sync-amount ${tone}">${formatINR(bal.moneyLeftPaise)}</span>
        <span class="text-xs text-muted">· Spent ${formatINR(bal.spentPaise)}</span>
      </div>
      ${
        showEdit
          ? `<button type="button" class="btn-link" style="min-height:32px; padding:2px 6px; font-size:0.84rem;" data-action="open-edit-start" data-scope="rightNow">${icon('edit', 14)} Edit</button>`
          : ''
      }
    </div>
  `;
}

/* ---------- Screen: Home Dashboard ---------- */

function renderHome() {
  const today = todayISO();
  const bal = calculateBalance(state, today);
  const runway = calculateRunway(state, bal, today);
  const upcoming = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise, today);
  const leaks = calculateMoneyLeaks(bal.breakdown, bal.countedExpenses, bal.totalAvailablePaise, state.customCategories || []);
  const statusTone = bal.status === 'info' ? 'good' : bal.status;
  const statusIcon =
    bal.status === 'bad' ? 'alert' : bal.status === 'warn' ? 'clock' : bal.status === 'info' ? 'info' : 'checkCircle';

  const annotated = annotateExpenses(state.expenses || []).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const recent = annotated.slice(0, 5);

  const hasStartAndExtra = bal.receivedExtraIncomePaise > 0;

  return `
    <div class="stack">
      <!-- Main Hero Card -->
      <section class="hero-card status-${statusTone}" aria-label="Your remaining money">
        <div class="hero-top">
          <p class="hero-greeting">${esc(t('heresYourMoney'))}</p>
          <span class="status-badge ${bal.status}">
            ${icon(statusIcon, 15)}
            <span>${esc(bal.statusLabel)}</span>
          </span>
        </div>

        <div class="hero-amount ${statusTone === 'good' && bal.status === 'info' ? '' : statusTone}">
          ${formatINR(bal.moneyLeftPaise)}
        </div>
        <div class="hero-label-row">
          <div class="hero-label">${bal.moneyLeftPaise < 0 ? 'Spent more than recorded' : esc(t('moneyYouHaveLeft'))}</div>
          <button type="button" class="hero-edit-btn" data-action="open-edit-start" data-scope="rightNow" aria-label="Edit the amount of money I have">
            ${icon('edit', 15)}
            <span>Edit money</span>
          </button>
        </div>

        <div class="progress-track" role="img" aria-label="${bal.spentPercent}% spent, ${bal.leftPercent}% left">
          <div class="progress-fill ${bal.status === 'info' ? 'primary' : statusTone}" style="width:${bal.moneyLeftPaise < 0 ? 100 : bal.leftPercent}%"></div>
        </div>
        <div class="progress-legend">
          <span>${bal.spentPercent}% spent</span>
          <span>${bal.moneyLeftPaise < 0 ? 'Over balance' : `${bal.leftPercent}% left`}</span>
        </div>

        <p class="hero-sentence">${esc(bal.explanation)}</p>

        <div class="stats-strip">
          <div class="stat-box">
            <div class="stat-label">${hasStartAndExtra ? 'Total money in' : 'Money at start'}</div>
            <div class="stat-value">${formatINR(bal.totalAvailablePaise)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Money spent</div>
            <div class="stat-value">${formatINR(bal.spentPaise)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Money left</div>
            <div class="stat-value ${bal.moneyLeftPaise < 0 ? 'bad' : bal.moneyLeftPaise > 0 ? 'good' : ''}">${formatINR(bal.moneyLeftPaise)}</div>
          </div>
        </div>

        ${
          bal.expectedIncomePaise > 0
            ? `
            <div class="callout info mt-2">
              ${icon('calendar', 18)}
              <div class="callout-body">
                <strong>Coming in later: ${formatINR(bal.expectedIncomePaise)}</strong>
                <br/><span class="text-xs">Next: ${esc(bal.expectedIncomeEntries[0].label || 'Money coming in')} (${getShortDateLabel(bal.expectedIncomeEntries[0].date, today)}). Not added to today's money left yet.</span>
              </div>
            </div>`
            : ''
        }
      </section>

      <!-- Two simple primary actions -->
      <div class="quick-cta-grid">
        <button type="button" class="quick-cta" data-action="open-add-expense">
          <span class="quick-cta-icon blue">${icon('plus', 22)}</span>
          <span><strong>Add spending</strong><span>Tea, lunch, bus...</span></span>
        </button>
        <button type="button" class="quick-cta" data-action="nav" data-route="whatif">
          <span class="quick-cta-icon green">${icon('calculator', 22)}</span>
          <span><strong>Thinking of buying?</strong><span>Check before you spend</span></span>
        </button>
      </div>

      <!-- Runway Card -->
      <section class="card" aria-label="How long your money can last">
        <div class="row-between">
          <div>
            <h2 class="section-title mb-0">${esc(t('moneyLastTitle'))}</h2>
            <div class="row mt-1" style="gap:6px;">
              <span class="tag">${esc(runway.confidence || 'Estimate')}</span>
              ${runway.avgDailyPaise > 0 ? `<span class="text-xs text-muted tabular">~${formatINR(runway.avgDailyPaise)}/day</span>` : ''}
            </div>
          </div>
          <span class="quick-cta-icon ${runway.status === 'negative' ? 'amber' : 'blue'}">${icon('clock', 20)}</span>
        </div>
        <div class="runway-number mt-1 ${runway.status === 'negative' ? 'bad' : runway.status === 'warn' ? 'warn' : ''}">
          ${esc(runway.headline)}
        </div>
        <p class="text-secondary mt-1 mb-0" style="font-size:0.95rem;">${esc(runway.message)}</p>
        ${runway.upcomingNote ? `<p class="text-sm fw-700 mt-1 mb-0" style="color:var(--warn);">${esc(runway.upcomingNote)}</p>` : ''}
        ${
          runway.scenarios
            ? `
            <div class="scenario-grid" aria-label="Spending pace comparison">
              <div class="scenario-box">
                <div class="scenario-label">Spend less</div>
                <div class="scenario-days">${runway.scenarios.spendLessDays}d</div>
                <div class="scenario-sub">${formatINR(runway.scenarios.lessDailyPaise)}/day</div>
              </div>
              <div class="scenario-box current">
                <div class="scenario-label">Your pace</div>
                <div class="scenario-days">${runway.scenarios.currentDays}d</div>
                <div class="scenario-sub">${formatINR(runway.avgDailyPaise)}/day</div>
              </div>
              <div class="scenario-box">
                <div class="scenario-label">Spend more</div>
                <div class="scenario-days">${runway.scenarios.spendMoreDays}d</div>
                <div class="scenario-sub">${formatINR(runway.scenarios.moreDailyPaise)}/day</div>
              </div>
            </div>`
            : ''
        }
        ${
          runway.stretchNote
            ? `<div class="callout good mt-2">${icon('trendDown', 16)}<div class="callout-body text-sm">${esc(runway.stretchNote)}</div></div>`
            : ''
        }
        ${
          runway.incomeBoostNote
            ? `<div class="callout info mt-2">${icon('trendUp', 16)}<div class="callout-body text-sm">${esc(runway.incomeBoostNote)}</div></div>`
            : ''
        }
        ${runway.expectedIncomeNote ? `<p class="text-xs text-muted mt-1 mb-0">${esc(runway.expectedIncomeNote)}</p>` : ''}
      </section>

      <!-- Where did your money go? (Circular chart + Money Leak check + drilldown) -->
      <section class="card" aria-label="Where did your money go">
        <h2 class="section-title">${esc(t('whereDidItGo'))}</h2>
        <p class="section-sub">Tap Essential or Lifestyle on the circle to see every spend inside it.</p>

        ${
          bal.breakdown.totalPaise === 0
            ? `
            <div class="empty-state">
              <div class="empty-state-icon">${icon('bag', 24)}</div>
              <h3>No spending added yet</h3>
              <p>Tap "Add spending" when you buy food, travel, or anything else.</p>
              <button type="button" class="btn btn-soft btn-sm" data-action="open-add-expense">${icon('plus', 16)} Add first spending</button>
            </div>`
            : `
            ${renderDonutChart({
              essentialPaise: bal.breakdown.essentialPaise,
              personalPaise: bal.breakdown.personalPaise,
              activeGroup: ui.donutSelected,
              isLifestyleLeak: leaks.isLifestyleLeak,
              isEssentialStress: leaks.isEssentialStress,
              contextPrefix: 'home',
            })}
            ${renderLeakDrilldown(ui.donutSelected, leaks, today, 'home')}
            ${renderMoneyLeaksPanel(leaks, 'home')}
            <div class="mt-2">
              ${renderSplitAccordion('essential', 'Essential needs', 'Food, travel, college, rent...', bal.breakdown.essentialPaise, bal.breakdown.essentialPct, bal.breakdown.essentialCategories, ui.openEssential)}
              ${renderSplitAccordion('personal', 'Lifestyle spending', 'Chai, eating out, OTT, shopping, fun...', bal.breakdown.personalPaise, bal.breakdown.personalPct, bal.breakdown.personalCategories, ui.openPersonal)}
            </div>
            `
        }
      </section>

      <!-- Upcoming payments preview -->
      <section class="card" aria-label="Upcoming payments">
        <div class="row-between mb-1">
          <h2 class="section-title mb-0">${esc(t('comingUp'))}</h2>
          <button type="button" class="btn-link" data-action="nav-more" data-sub="upcoming">${upcoming.unpaid.length > 0 ? 'See all' : 'Add'} ${icon('chevronRight', 16)}</button>
        </div>
        ${
          upcoming.unpaid.length === 0
            ? `<p class="text-secondary text-sm mb-0">No upcoming payments yet. Add college fees, rent, or recharge so you don't forget them.</p>`
            : `
            <div class="entry-list">
              ${upcoming.unpaid
                .slice(0, 3)
                .map((p) => {
                  const due = getDueLabel(p.dueDate, p.isPaid, today);
                  const cat = getCategoryById(p.categoryId, state.customCategories);
                  return `
                    <div class="entry-row">
                      <span class="cat-icon ${cat.group}">${icon(cat.icon, 18)}</span>
                      <div class="entry-info">
                        <div class="entry-title">${esc(p.title)}</div>
                        <div class="entry-sub"><span class="tag ${due.tone}">${esc(due.text)}</span></div>
                      </div>
                      <div class="entry-right">
                        <span class="entry-amount">${formatINR(p.amountPaise)}</span>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>
            <div class="callout ${upcoming.tone === 'good' ? 'good' : upcoming.tone === 'bad' ? 'bad' : 'warn'} mt-2">
              ${icon(upcoming.tone === 'bad' ? 'alert' : 'info', 18)}
              <div class="callout-body">${esc(upcoming.message)}</div>
            </div>`
        }
      </section>

      <!-- Recent spending -->
      ${
        recent.length > 0
          ? `
          <section class="card">
            <div class="row-between mb-1">
              <h2 class="section-title mb-0">Recent spending</h2>
              <button type="button" class="btn-link" data-action="nav" data-route="spend">See all ${icon('chevronRight', 16)}</button>
            </div>
            <div class="entry-list">
              ${recent.map((e) => renderExpenseRow(e, today)).join('')}
            </div>
          </section>`
          : ''
      }
    </div>
  `;
}

function renderSplitAccordion(group, title, subtitle, amountPaise, pct, items, isOpen) {
  const colorVar = group === 'essential' ? 'var(--essential)' : 'var(--personal)';
  const softVar = group === 'essential' ? 'var(--essential-soft)' : 'var(--personal-soft)';
  const ico = group === 'essential' ? 'basket' : 'star';
  return `
    <div class="split-card">
      <button type="button" class="split-header" data-action="toggle-split" data-group="${group}" aria-expanded="${isOpen}">
        <div class="split-left">
          <span class="cat-icon" style="background:${softVar}; color:${colorVar};">${icon(ico, 20)}</span>
          <div class="split-meta">
            <div class="split-title">${esc(title)}</div>
            <div class="split-sub">${esc(subtitle)}</div>
          </div>
        </div>
        <div class="split-right">
          <div>
            <div class="split-amount">${formatINR(amountPaise)}</div>
            <div class="split-pct">${pct}% of spending</div>
          </div>
          ${icon(isOpen ? 'chevronUp' : 'chevronDown', 18)}
        </div>
      </button>
      ${
        isOpen
          ? `
          <div class="split-body">
            ${
              items.length === 0
                ? `<p class="text-sm text-muted mb-0" style="padding-top:10px;">Nothing added in ${esc(title.toLowerCase())} yet.</p>`
                : items
                    .map(
                      (c) => `
                      <div class="cat-row">
                        <div style="flex:1; min-width:0;">
                          <div class="row" style="gap:8px;">
                            <span style="color:${colorVar}; display:grid; place-items:center;">${icon(c.category.icon, 16)}</span>
                            <strong class="text-sm">${esc(c.category.name)}</strong>
                            <span class="text-xs text-muted">(${c.count})</span>
                          </div>
                          <div class="cat-row-bar"><div class="progress-fill" style="width:${Math.max(4, c.pctOfTotal)}%; background:${colorVar};"></div></div>
                        </div>
                        <div class="tabular fw-800 text-sm">${formatINR(c.amountPaise)}</div>
                      </div>`
                    )
                    .join('')
            }
          </div>`
          : ''
      }
    </div>
  `;
}

function renderMoneyLeaksPanel(leaks, contextPrefix = 'home') {
  const basisLabel = leaks.usesSpentFallback ? 'of your spending' : 'of your budget';
  const essWidth = Math.min(100, leaks.essentialPctOfBudget);
  const lifeWidth = Math.min(100, leaks.lifestylePctOfBudget);

  return `
    <div class="leak-panel ${leaks.isLifestyleLeak ? 'has-leak' : 'no-leak'}" aria-label="Money leaks check">
      <div class="row-between wrap" style="gap:8px;">
        <div class="row" style="gap:8px;">
          ${icon(leaks.isLifestyleLeak ? 'alert' : 'checkCircle', 19)}
          <strong>${leaks.isLifestyleLeak ? 'Money leak detected (above 20%)' : 'No lifestyle money leak'}</strong>
        </div>
        <span class="tag ${leaks.isLifestyleLeak ? 'leak-pill' : 'good'}">20% = ${formatINR(leaks.thresholdPaise)}</span>
      </div>

      <p class="text-sm mt-1 mb-1">
        ${
          leaks.isLifestyleLeak
            ? `Your <strong>lifestyle spending</strong> is <strong>${leaks.lifestylePctOfBudget}%</strong> ${basisLabel} (${formatINR(leaks.lifestylePaise)}), which is <strong>${formatINR(leaks.lifestyleOverPaise)}</strong> above the 20% mark.`
            : `Your lifestyle spending is <strong>${leaks.lifestylePctOfBudget}%</strong> ${basisLabel} (${formatINR(leaks.lifestylePaise)}) — within the 20% limit.`
        }
      </p>

      <div class="text-xs fw-700" style="color:var(--text-secondary);">Lifestyle vs 20% limit</div>
      <div class="leak-bar-track" role="img" aria-label="Lifestyle ${leaks.lifestylePctOfBudget}% vs 20% leak line">
        <div class="leak-bar-fill" style="width:${lifeWidth}%; background:${leaks.isLifestyleLeak ? '#DC2626' : 'var(--personal)'};"></div>
        <span class="leak-marker-20" title="20% mark"></span>
      </div>
      <div class="row-between text-xs text-muted mb-2">
        <span>0%</span>
        <span>20% mark (${formatINR(leaks.thresholdPaise)})</span>
        <span>${leaks.lifestylePctOfBudget}%</span>
      </div>

      ${
        leaks.isLifestyleLeak && leaks.topLeakCategories.length > 0
          ? `
          <div class="text-xs fw-800 mb-1" style="text-transform:uppercase; letter-spacing:0.04em; color:var(--bad);">Where money is leaking</div>
          <div class="chip-row mt-0 mb-2">
            ${leaks.topLeakCategories
              .map(
                (c) => `<span class="tag leak-pill" style="padding:4px 10px; font-size:0.8rem;">${esc(c.category.name)}: ${formatINR(c.amountPaise)}</span>`
              )
              .join('')}
          </div>
          <button type="button" class="btn btn-sm btn-danger-soft" data-action="donut-select" data-group="personal" data-ctx="${contextPrefix}" data-force-open="1">
            See all lifestyle spends (chai, OTT, snacks…)
          </button>`
          : ''
      }

      ${
        leaks.isEssentialStress
          ? `
          <div class="callout warn mt-2" style="padding:10px 12px;">
            ${icon('info', 17)}
            <div class="callout-body text-sm">
              <strong>Budget stress (not a money leak):</strong> Essential needs are <strong>${leaks.essentialPctOfBudget}%</strong> ${basisLabel} (${formatINR(leaks.essentialPaise)}). Because these are things you need, they put stress on your budget rather than counting as a leak.
              <div class="leak-bar-track" style="margin-top:6px;">
                <div class="leak-bar-fill" style="width:${essWidth}%; background:var(--essential);"></div>
                <span class="leak-marker-20" title="20% mark"></span>
              </div>
              <button type="button" class="btn-link" style="min-height:30px; padding:2px 0; font-size:0.84rem;" data-action="donut-select" data-group="essential" data-ctx="${contextPrefix}" data-force-open="1">See all essential spends ${icon('chevronRight', 14)}</button>
            </div>
          </div>`
          : ''
      }
    </div>
  `;
}

function renderLeakDrilldown(selectedGroup, leaks, today, contextPrefix = 'home') {
  if (selectedGroup !== 'essential' && selectedGroup !== 'personal') return '';
  const isEss = selectedGroup === 'essential';
  const items = isEss ? leaks.essentialItems : leaks.lifestyleItems;
  const total = isEss ? leaks.essentialPaise : leaks.lifestylePaise;
  const heading = isEss ? 'All essential spends' : 'All lifestyle spends';
  const subtitle = isEss
    ? 'Food, groceries, travel, college fees, rent, books, recharge, medicines.'
    : 'Chai & snacks, eating out, OTT & subscriptions, shopping, movies, fun — largest first.';

  return `
    <div class="drilldown-box ${selectedGroup}" aria-label="${esc(heading)}">
      <div class="row-between wrap mb-1">
        <div>
          <div class="row" style="gap:8px; flex-wrap:wrap;">
            <strong style="font-size:1.02rem;">${esc(heading)}</strong>
            <span class="tag ${isEss ? 'essential-tag' : 'lifestyle-tag'}">${formatINR(total)}</span>
            ${!isEss && leaks.isLifestyleLeak ? '<span class="tag leak-pill">Money leak</span>' : ''}
            ${isEss && leaks.isEssentialStress ? '<span class="tag stress-pill">Budget stress</span>' : ''}
          </div>
          <div class="text-xs text-muted mt-1">${esc(subtitle)}</div>
        </div>
        <button type="button" class="icon-btn" data-action="donut-close" data-ctx="${contextPrefix}" aria-label="Close list">${icon('close', 18)}</button>
      </div>
      ${
        items.length === 0
          ? `<p class="text-sm text-muted mb-0 mt-1">No ${isEss ? 'essential' : 'lifestyle'} spends recorded yet.</p>`
          : `<div class="entry-list">${items.map((e) => renderExpenseRow(e, today)).join('')}</div>`
      }
    </div>
  `;
}

function renderExpenseRow(exp, today = todayISO()) {
  const cat = getCategoryById(exp.categoryId, state.customCategories);
  const tag = getExpenseTag(exp, state.customCategories);
  const isEss = tag === 'essential';
  const title = exp.note ? exp.note : cat.name;
  const subParts = [cat.name, getShortDateLabel(exp.date, today)];
  if (exp.entryType === 'summary') {
    subParts.push(exp.summaryPeriod === 'week' ? 'Week total' : 'Month total');
  }

  return `
    <div class="entry-row ${exp._isCovered ? 'covered' : ''}">
      <span class="cat-icon ${tag}">${icon(cat.icon, 18)}</span>
      <div class="entry-info">
        <div class="entry-title">
          <span>${esc(title)}</span>
          <span class="tag ${isEss ? 'essential-tag' : 'lifestyle-tag'}">${isEss ? 'Essential' : 'Lifestyle'}</span>
          ${exp.entryType === 'summary' ? '<span class="tag summary">Total</span>' : ''}
          ${exp.isOneTime ? '<span class="tag">One-time</span>' : ''}
          ${exp._isCovered ? '<span class="tag covered">Counted in total</span>' : ''}
        </div>
        <div class="entry-sub">${esc(subParts.join(' · '))}</div>
      </div>
      <div class="entry-right">
        <span class="entry-amount ${exp._isCovered ? 'paid' : ''}">${formatINR(exp.amountPaise)}</span>
        <button type="button" class="icon-btn" data-action="edit-expense" data-id="${esc(exp.id)}" aria-label="Edit ${esc(title)}">${icon('edit', 17)}</button>
        <button type="button" class="icon-btn danger" data-action="delete-expense" data-id="${esc(exp.id)}" aria-label="Delete ${esc(title)}">${icon('trash', 17)}</button>
      </div>
    </div>
  `;
}

/* ---------- Screen: Spend (Add + History) ---------- */

function renderSpend() {
  const today = todayISO();
  const annotated = annotateExpenses(state.expenses || []).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const query = ui.spendSearch.trim().toLowerCase();

  const filtered = annotated.filter((e) => {
    const cat = getCategoryById(e.categoryId, state.customCategories);
    const tag = getExpenseTag(e, state.customCategories);
    if (ui.spendFilterGroup !== 'all' && tag !== ui.spendFilterGroup) return false;
    if (query) {
      return cat.name.toLowerCase().includes(query) || (e.note || '').toLowerCase().includes(query);
    }
    return true;
  });

  const bal = calculateBalance(state, today);

  return `
    <div class="stack">
      <div>
        <h1 class="page-heading">Add spending</h1>
        <p class="page-sub">Choose how you want to add it, then tap a category.</p>
      </div>
      ${renderSyncStrip(bal, true)}

      <section class="card">
        <div class="segmented mb-2" role="tablist" aria-label="Spending entry type">
          <button type="button" class="seg-btn ${ui.spendEntryMode === 'transaction' ? 'active' : ''}" data-action="set-spend-mode" data-mode="transaction">One item at a time</button>
          <button type="button" class="seg-btn ${ui.spendEntryMode === 'summary' ? 'active' : ''}" data-action="set-spend-mode" data-mode="summary">Total for a category</button>
        </div>
        <p class="text-xs text-muted mb-2">
          ${
            ui.spendEntryMode === 'transaction'
              ? 'Example: Tea ₹20, Bus ₹30, Lunch ₹60.'
              : 'Example: Food this week ₹500. We check for overlaps so nothing is counted twice.'
          }
        </p>
        ${renderCategoryPicker('essential', false)}
        ${renderCategoryPicker('personal', true)}
      </section>

      <section class="card">
        <div class="row-between wrap mb-1">
          <h2 class="section-title mb-0">Your spending list (${annotated.length})</h2>
          <div class="chip-row mt-0">
            <button type="button" class="chip ${ui.spendFilterGroup === 'all' ? 'active' : ''}" data-action="spend-filter" data-group="all" style="min-height:34px; padding:4px 12px; font-size:0.82rem;">All</button>
            <button type="button" class="chip ${ui.spendFilterGroup === 'essential' ? 'active' : ''}" data-action="spend-filter" data-group="essential" style="min-height:34px; padding:4px 12px; font-size:0.82rem;">Essential</button>
            <button type="button" class="chip ${ui.spendFilterGroup === 'personal' ? 'active' : ''}" data-action="spend-filter" data-group="personal" style="min-height:34px; padding:4px 12px; font-size:0.82rem;">Lifestyle</button>
          </div>
        </div>

        ${
          annotated.length > 3
            ? `<input class="input mb-2" type="search" placeholder="Search food, tea, bus..." value="${esc(ui.spendSearch)}" data-bind="spendSearch" aria-label="Search spending" />`
            : ''
        }

        ${
          filtered.length === 0
            ? `
            <div class="empty-state">
              <div class="empty-state-icon">${icon('wallet', 22)}</div>
              <h3>${annotated.length === 0 ? 'Nothing added yet' : 'No matching items'}</h3>
              <p>${annotated.length === 0 ? 'Tap any category card above to record what you spent.' : 'Try clearing your search or filter.'}</p>
            </div>`
            : `<div class="entry-list">${filtered.map((e) => renderExpenseRow(e, today)).join('')}</div>`
        }
      </section>
    </div>
  `;
}

/* ---------- Screen: What-If ---------- */

function getWhatIfPurchaseContext(bal, runway) {
  return {
    categoryId: ui.whatIfCategoryId,
    group: ui.whatIfGroup,
    customCategories: state.customCategories || [],
    frequency: ui.whatIfFrequency,
    breakdown: bal.breakdown,
    avgDailyPaise: runway.avgDailyPaise,
    runwayDays: runway.days,
  };
}

function renderWhatIf() {
  const today = todayISO();
  const bal = calculateBalance(state, today);
  const runway = calculateRunway(state, bal, today);
  const upcoming = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise, today);
  const leaks = calculateMoneyLeaks(bal.breakdown, bal.countedExpenses, bal.totalAvailablePaise, state.customCategories || []);
  const parsed = ui.whatIfPurchaseRaw.trim() === '' ? { ok: true, paise: 0 } : parseAmountInput(ui.whatIfPurchaseRaw);
  const purchasePaise = parsed.ok ? parsed.paise : 0;
  const sim = calculateWhatIfPurchase(bal.moneyLeftPaise, purchasePaise, upcoming.totalUpcomingPaise, getWhatIfPurchaseContext(bal, runway));

  const monthCats = bal.breakdown.allCategories;
  const savingsSim = calculateWhatIfSavings(monthCats, ui.whatIfReductions, {
    moneyLeftPaise: bal.moneyLeftPaise,
    avgDailyPaise: runway.avgDailyPaise,
  });

  const bonusParsed = ui.whatIfBonusRaw.trim() === '' ? { ok: true, paise: 0 } : parseAmountInput(ui.whatIfBonusRaw);
  const bonusSim = calculateWhatIfIncome(bal.moneyLeftPaise, bonusParsed.ok ? bonusParsed.paise : 0, runway.avgDailyPaise, upcoming.totalUpcomingPaise);

  const groupCats = getAllCats().filter((c) => c.group === ui.whatIfGroup);

  return `
    <div class="stack">
      <div>
        <h1 class="page-heading">What if?</h1>
        <p class="page-sub">See how a choice affects your balance, your month, and how long your money lasts.</p>
        <span class="status-badge info">${icon('shield', 15)}<span>${esc(t('simulationBadge'))}</span></span>
      </div>

      ${renderSyncStrip(bal, true)}

      <!-- Feature 1: What if I spend more? -->
      <section class="card" id="whatif-buy-card">
        <h2 class="section-title">${esc(t('whatIfSpendMore'))}</h2>
        <p class="section-sub">${esc(t('thinkingOfBuying'))}</p>

        <div class="field mb-1">
          <label class="label" for="whatif-amount">${esc(t('howMuchWantSpend'))}</label>
          <div class="money-input-wrap ${!parsed.ok ? 'invalid' : ''}">
            <span class="rupee-symbol">₹</span>
            <input id="whatif-amount" class="money-input" type="text" inputmode="decimal" placeholder="500" value="${esc(ui.whatIfPurchaseRaw)}" data-live="whatif-purchase" autocomplete="off" />
          </div>
          ${!parsed.ok ? `<span class="field-error">${esc(parsed.error)}</span>` : ''}
          <div class="chip-row">
            ${[50, 100, 200, 500, 1000, 2000]
              .map(
                (v) =>
                  `<button type="button" class="chip ${purchasePaise === v * 100 ? 'active' : ''}" data-action="whatif-quick" data-val="${v}">₹${v.toLocaleString('en-IN')}</button>`
              )
              .join('')}
            <button type="button" id="whatif-reset-buy-btn" class="chip" data-action="whatif-reset-buy" ${ui.whatIfPurchaseRaw ? '' : 'disabled'}>${icon('refresh', 14)} Reset</button>
          </div>
        </div>

        <div class="field mt-2 mb-1">
          <div class="label">Is this essential or lifestyle?</div>
          <div class="segmented" role="tablist" aria-label="Spending type">
            <button type="button" class="seg-btn ${ui.whatIfGroup === 'essential' ? 'active' : ''}" data-action="whatif-set-group" data-group="essential">Essential need</button>
            <button type="button" class="seg-btn ${ui.whatIfGroup === 'personal' ? 'active' : ''}" data-action="whatif-set-group" data-group="personal">Lifestyle / personal</button>
          </div>
        </div>

        <div class="split-input-grid mt-1">
          <div class="field mb-0">
            <label class="label" for="whatif-cat">Category (optional)</label>
            <select id="whatif-cat" class="select" data-live="whatif-cat">
              ${groupCats.map((c) => `<option value="${esc(c.id)}" ${c.id === ui.whatIfCategoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field mb-0">
            <div class="label">How often?</div>
            <div class="seg-3" role="tablist" aria-label="Purchase frequency">
              <button type="button" class="seg-btn ${ui.whatIfFrequency === 'once' ? 'active' : ''}" style="padding:6px 4px; font-size:0.8rem; min-height:42px;" data-action="whatif-set-freq" data-freq="once">Once</button>
              <button type="button" class="seg-btn ${ui.whatIfFrequency === 'weekly' ? 'active' : ''}" style="padding:6px 4px; font-size:0.8rem; min-height:42px;" data-action="whatif-set-freq" data-freq="weekly">Weekly</button>
              <button type="button" class="seg-btn ${ui.whatIfFrequency === 'monthly' ? 'active' : ''}" style="padding:6px 4px; font-size:0.8rem; min-height:42px;" data-action="whatif-set-freq" data-freq="monthly">Monthly</button>
            </div>
          </div>
        </div>

        <div id="whatif-buy-result">
          ${renderWhatIfResultInner(sim)}
        </div>
      </section>

      <!-- Feature 2: What if I spend less? -->
      <section class="card" id="whatif-save-card">
        <div class="row-between wrap">
          <div>
            <h2 class="section-title mb-0">${esc(t('whatIfSpendLess'))}</h2>
            <p class="section-sub mb-0">See extra savings and extra days your money lasts.</p>
          </div>
          <div class="row" style="gap:6px;">
            ${
              monthCats.length > 0
                ? `<button type="button" class="btn btn-sm btn-soft" data-action="whatif-preset-cut" data-pct="20">Cut 20%</button>`
                : ''
            }
            <button type="button" id="whatif-reset-save-btn" class="btn btn-sm btn-secondary" data-action="whatif-reset-save" ${savingsSim.monthlySavingsPaise > 0 ? '' : 'disabled'}>${icon('refresh', 14)} Reset</button>
          </div>
        </div>

        ${
          monthCats.length === 0
            ? `
            <div class="empty-state">
              <div class="empty-state-icon">${icon('trendDown', 22)}</div>
              <h3>Add a few expenses first</h3>
              <p>Once we see what you spend on, you can try cutting down here.</p>
              <button type="button" class="btn btn-soft btn-sm" data-action="open-add-expense">${icon('plus', 16)} Add spending</button>
            </div>`
            : `
            <div class="mt-2">
              ${savingsSim.rows
                .map((row) => {
                  const maxRupees = Math.max(0, Math.round(row.currentPaise / 100));
                  const cutRupees = Math.round(row.cutPaise / 100);
                  const step = maxRupees >= 500 ? 50 : maxRupees >= 100 ? 10 : 5;
                  return `
                    <div class="slider-row">
                      <div class="slider-top">
                        <div>
                          <div class="row" style="gap:6px; flex-wrap:wrap;">
                            <strong>${esc(row.category.name)}</strong>
                            <span class="kind-pill ${row.category.group}" style="padding:1px 7px; font-size:0.7rem;">${row.category.group === 'essential' ? 'Essential' : 'Lifestyle'}</span>
                          </div>
                          <div class="text-xs text-muted">Current spending: <span class="tabular">${formatINR(row.currentPaise)}</span></div>
                        </div>
                        <div class="tabular fw-800 ${cutRupees > 0 ? 'text-good' : 'text-muted'}" data-save-label="${esc(row.category.id)}">
                          -${formatINR(row.cutPaise)}
                        </div>
                      </div>
                      <input
                        class="range-input"
                        type="range"
                        min="0"
                        max="${maxRupees}"
                        step="${step}"
                        value="${cutRupees}"
                        data-live="whatif-slider"
                        data-cat="${esc(row.category.id)}"
                        aria-label="Reduce ${esc(row.category.name)} spending"
                      />
                      <div class="text-xs text-secondary mt-1" data-save-note="${esc(row.category.id)}">
                        ${
                          row.cutPaise > 0
                            ? `You could keep an additional <strong>${formatINR(row.cutPaise)}</strong> every month. For 12 months, that could be <strong>${formatINR(row.yearlySavingsPaise)}</strong>.`
                            : 'Move the slider to try spending less here.'
                        }
                      </div>
                    </div>`;
                })
                .join('')}
            </div>

            <div class="savings-summary-box" id="whatif-save-summary">
              ${renderSavingsSummaryInner(savingsSim)}
            </div>`
        }
      </section>

      <!-- Feature 3: What if I get more money? -->
      <section class="card">
        <h2 class="section-title">What if I get more money?</h2>
        <p class="section-sub">Check how extra money from parents, scholarship, or work would help.</p>
        <div class="money-input-wrap compact ${!bonusParsed.ok ? 'invalid' : ''}">
          <span class="rupee-symbol">₹</span>
          <input id="whatif-bonus" class="money-input" type="text" inputmode="decimal" placeholder="1000" value="${esc(ui.whatIfBonusRaw)}" data-live="whatif-bonus" autocomplete="off" />
        </div>
        <div class="chip-row">
          ${[500, 1000, 2000, 5000]
            .map((v) => `<button type="button" class="chip" data-action="whatif-bonus-quick" data-val="${v}">+₹${v.toLocaleString('en-IN')}</button>`)
            .join('')}
          <button type="button" id="whatif-reset-bonus-btn" class="chip" data-action="whatif-reset-bonus" ${ui.whatIfBonusRaw ? '' : 'disabled'}>${icon('refresh', 14)} Reset</button>
        </div>
        <div id="whatif-bonus-result" class="mt-2">
          ${renderBonusResultInner(bonusSim, upcoming.totalUpcomingPaise)}
        </div>
      </section>
    </div>
  `;
}

function renderWhatIfResultInner(sim) {
  const afterClass = sim.severity === 'good' ? 'after-good' : sim.severity === 'warn' ? 'after-warn' : sim.severity === 'bad' ? 'after-bad' : '';
  const calloutTone = sim.severity === 'idle' ? 'info' : sim.severity;
  const calloutIcon = sim.severity === 'bad' ? 'alert' : sim.severity === 'warn' ? 'clock' : sim.severity === 'good' ? 'checkCircle' : 'info';

  const flagIcon = sim.flagTone === 'bad' ? 'alert' : sim.flagTone === 'warn' ? 'alert' : sim.flagTone === 'good' ? 'checkCircle' : 'info';

  return `
    <div class="compare-grid">
      <div class="compare-box">
        <div class="compare-label">Before</div>
        <div class="compare-amount">${formatINR(sim.beforePaise)}</div>
        <div class="text-xs text-muted">left now</div>
      </div>
      <div class="compare-arrow">${icon('arrowRight', 22)}</div>
      <div class="compare-box ${afterClass}">
        <div class="compare-label">After</div>
        <div class="compare-amount ${sim.afterPaise < 0 ? 'text-bad' : sim.severity === 'good' ? 'text-good' : sim.severity === 'warn' ? 'text-warn' : ''}">${formatINR(sim.afterPaise)}</div>
        <div class="text-xs text-muted">${sim.purchasePaise > 0 ? `buying ${formatINR(sim.purchasePaise)}` : 'if nothing bought'}</div>
      </div>
    </div>

    ${sim.purchasePaise > 0 ? renderWhatIfBar(sim.beforePaise, sim.purchasePaise) : ''}

    ${
      sim.purchasePaise > 0
        ? `
        <div class="flag-banner ${sim.flagTone}">
          ${icon(flagIcon, 20)}
          <div class="callout-body">
            <div class="row wrap" style="gap:8px; margin-bottom:3px;">
              <span class="kind-pill ${sim.isEssential ? 'essential' : 'personal'}">${sim.isEssential ? 'Essential need' : 'Lifestyle'}</span>
              <strong>${esc(sim.flagTitle)}</strong>
            </div>
            <div class="text-sm">${esc(sim.flagMessage)}</div>
            ${sim.balanceTip ? `<div class="text-xs mt-1" style="font-weight:700;">${esc(sim.balanceTip)}</div>` : ''}
          </div>
        </div>

        <div class="impact-grid">
          <div class="impact-tile">
            <div class="impact-tile-label">Monthly spending effect</div>
            <div class="impact-tile-value">${formatINR(sim.monthlySpentBeforePaise)} → ${formatINR(sim.monthlySpentAfterPaise)}</div>
            <div class="impact-tile-sub">
              ${
                sim.monthlyIncreasePct !== null
                  ? `+${formatINR(sim.monthlyImpactPaise)}/mo (+${sim.monthlyIncreasePct}% more)`
                  : `+${formatINR(sim.monthlyImpactPaise)}/mo`
              }
            </div>
          </div>

          <div class="impact-tile">
            <div class="impact-tile-label">${sim.frequency === 'once' ? 'How long money lasts' : 'Yearly cost if repeated'}</div>
            <div class="impact-tile-value">
              ${
                sim.frequency !== 'once'
                  ? `${formatINR(sim.yearlyImpactPaise)} / yr`
                  : sim.runwayBeforeDays !== null && sim.runwayAfterDays !== null
                  ? `${sim.runwayBeforeDays}d → ${sim.runwayAfterDays}d`
                  : 'Need more history'
              }
            </div>
            <div class="impact-tile-sub">
              ${
                sim.frequency !== 'once'
                  ? `${sim.frequency === 'weekly' ? 'Weekly × 52 weeks' : 'Monthly × 12 months'}`
                  : sim.runwayDeltaDays !== null && sim.runwayDeltaDays < 0
                  ? `${Math.abs(sim.runwayDeltaDays)} fewer ${Math.abs(sim.runwayDeltaDays) === 1 ? 'day' : 'days'}`
                  : 'Estimated from your daily pace'
              }
            </div>
          </div>
        </div>

        ${
          sim.monthlySpentAfterPaise > 0
            ? `
            <div class="mt-2">
              <div class="text-xs fw-700 text-muted mb-1">Essential vs Lifestyle after this (${sim.essPctBefore}%/${sim.perPctBefore}% → ${sim.essPctAfter}%/${sim.perPctAfter}%)</div>
              ${renderSplitBar(sim.essPaiseAfter, sim.perPaiseAfter)}
            </div>`
            : ''
        }`
        : ''
    }

    <div class="callout ${calloutTone} mt-2">
      ${icon(calloutIcon, 18)}
      <div class="callout-body">
        <strong>${esc(sim.message)}</strong>
        ${sim.upcomingNote ? `<br/><span class="text-sm">${esc(sim.upcomingNote)}</span>` : ''}
      </div>
    </div>
  `;
}

function renderSavingsSummaryInner(savingsSim) {
  return `
    <div class="text-xs fw-800 text-muted" style="text-transform:uppercase; letter-spacing:0.06em;">Total you could keep</div>
    <div class="savings-big">${formatINR(savingsSim.monthlySavingsPaise)} <span class="text-sm fw-700 text-secondary">/ month</span></div>
    <div class="text-sm text-secondary mt-1">
      ${
        savingsSim.monthlySavingsPaise > 0
          ? `If you continue for 12 months, that could be <strong class="text-good">${formatINR(savingsSim.yearlySavingsPaise)}</strong>.`
          : 'Move any slider above to see your possible savings.'
      }
    </div>
    ${
      savingsSim.monthlySavingsPaise > 0 && savingsSim.extraDays > 0
        ? `<div class="text-sm fw-700 text-good mt-1">Your money could last around <strong>${savingsSim.newRunwayDays} days</strong> (+${savingsSim.extraDays} extra days).</div>`
        : ''
    }
    ${
      savingsSim.monthlySavingsPaise > 0 && savingsSim.newTotalPaise > 0
        ? `<div class="text-xs text-muted mt-1">New mix: Essential ${savingsSim.essPctAfter}% · Lifestyle ${savingsSim.perPctAfter}%</div>`
        : ''
    }
  `;
}

function renderBonusResultInner(bonusSim, upcomingTotalPaise) {
  if (bonusSim.bonusPaise <= 0) {
    return `<div class="callout info">${icon('info', 18)}<div class="callout-body">Enter an amount above to see how much longer your money could last.</div></div>`;
  }
  return `
    <div class="callout good">
      ${icon('trendUp', 18)}
      <div class="callout-body">
        <strong>${formatINR(bonusSim.beforePaise)} → ${formatINR(bonusSim.afterPaise)}</strong> left.
        ${bonusSim.extraDays > 0 ? `<br/>That could add around <strong>+${bonusSim.extraDays} extra ${bonusSim.extraDays === 1 ? 'day' : 'days'}</strong> (about ${bonusSim.daysAfter} days total).` : ''}
        ${bonusSim.coversShortfall ? `<br/><strong>This would fully cover your upcoming ${formatINR(upcomingTotalPaise)} payments!</strong>` : ''}
      </div>
    </div>
  `;
}

/* ---------- Screen: More (1-level menu + 4 simple sub-pages) ---------- */

function renderMore() {
  if (ui.moreSub === 'upcoming') return renderUpcomingPage();
  if (ui.moreSub === 'report') return renderReportPage();
  if (ui.moreSub === 'income') return renderIncomePage();
  if (ui.moreSub === 'settings') return renderSettingsPage();

  const bal = calculateBalance(state);
  const upcoming = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise);

  return `
    <div class="stack">
      <div>
        <h1 class="page-heading">More</h1>
        <p class="page-sub">Upcoming payments, monthly summary, and settings.</p>
      </div>

      <div class="menu-list">
        <button type="button" class="menu-item" data-action="nav-more" data-sub="upcoming">
          <span class="quick-cta-icon amber">${icon('calendar', 22)}</span>
          <div class="menu-item-body">
            <strong>Coming up</strong>
            <span>${upcoming.unpaid.length > 0 ? `${upcoming.unpaid.length} upcoming · ${formatINR(upcoming.totalUpcomingPaise)} total` : 'Add college fees, rent, or recharge'}</span>
          </div>
          ${icon('chevronRight', 20)}
        </button>

        <button type="button" class="menu-item" data-action="nav-more" data-sub="report">
          <span class="quick-cta-icon teal">${icon('chart', 22)}</span>
          <div class="menu-item-body">
            <strong>Your month with money</strong>
            <span>See how this month compares to last month</span>
          </div>
          ${icon('chevronRight', 20)}
        </button>

        <button type="button" class="menu-item" data-action="nav-more" data-sub="income">
          <span class="quick-cta-icon green">${icon('banknote', 22)}</span>
          <div class="menu-item-body">
            <strong>Money you get & start with</strong>
            <span>Starting money: ${formatINR(bal.startingPaise)} · Add new income</span>
          </div>
          ${icon('chevronRight', 20)}
        </button>

        <button type="button" class="menu-item" data-action="nav-more" data-sub="settings">
          <span class="quick-cta-icon blue">${icon('shield', 22)}</span>
          <div class="menu-item-body">
            <strong>Sample data, language & privacy</strong>
            <span>Try sample data, download backup, or start fresh</span>
          </div>
          ${icon('chevronRight', 20)}
        </button>
      </div>
    </div>
  `;
}

/* ---------- Sub-page: Upcoming Payments ---------- */

function renderUpcomingPage() {
  const today = todayISO();
  const bal = calculateBalance(state, today);
  const up = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise, today);

  return `
    <div class="stack">
      <button type="button" class="back-row" data-action="nav" data-route="more">${icon('arrowLeft', 18)} Back to More</button>
      <div>
        <h1 class="page-heading">${esc(t('comingUp'))}</h1>
        <p class="page-sub">${esc(t('upcomingQuestion'))}</p>
      </div>

      <section class="card">
        <div class="stats-strip mt-0">
          <div class="stat-box">
            <div class="stat-label">Money left now</div>
            <div class="stat-value">${formatINR(bal.moneyLeftPaise)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Upcoming total</div>
            <div class="stat-value">${formatINR(up.totalUpcomingPaise)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Left after bills</div>
            <div class="stat-value ${up.afterUpcomingPaise < 0 ? 'bad' : 'good'}">${formatINR(up.afterUpcomingPaise)}</div>
          </div>
        </div>
        <div class="callout ${up.tone === 'good' ? 'good' : up.tone === 'bad' ? 'bad' : up.tone === 'warn' ? 'warn' : 'info'} mt-2">
          ${icon(up.tone === 'bad' ? 'alert' : 'info', 18)}
          <div class="callout-body">${esc(up.message)}<br/><span class="text-xs">These are not taken out of your money until you tap "Mark paid".</span></div>
        </div>
        <button type="button" class="btn btn-primary btn-block mt-2" data-action="open-add-upcoming">
          ${icon('plus', 18)} Add upcoming payment
        </button>
      </section>

      <section class="card">
        <h2 class="section-title">Unpaid (${up.unpaid.length})</h2>
        ${
          up.unpaid.length === 0
            ? `<div class="empty-state"><p class="mb-0">No upcoming payments added right now.</p></div>`
            : `
            <div class="entry-list">
              ${up.unpaid
                .map((p) => {
                  const due = getDueLabel(p.dueDate, false, today);
                  const cat = getCategoryById(p.categoryId, state.customCategories);
                  return `
                    <div class="entry-row wrap">
                      <span class="cat-icon ${cat.group}">${icon(cat.icon, 18)}</span>
                      <div class="entry-info">
                        <div class="entry-title">${esc(p.title)}</div>
                        <div class="entry-sub"><span class="tag ${due.tone}">${esc(due.text)}</span> · ${getShortDateLabel(p.dueDate, today)}</div>
                      </div>
                      <div class="entry-right">
                        <span class="entry-amount">${formatINR(p.amountPaise)}</span>
                        <button type="button" class="btn btn-sm btn-soft" data-action="mark-upcoming-paid" data-id="${esc(p.id)}">Mark paid</button>
                        <button type="button" class="icon-btn" data-action="edit-upcoming" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.title)}">${icon('edit', 17)}</button>
                        <button type="button" class="icon-btn danger" data-action="delete-upcoming" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.title)}">${icon('trash', 17)}</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>`
        }
      </section>

      ${
        up.paid.length > 0
          ? `
          <section class="card">
            <h2 class="section-title">Already paid (${up.paid.length})</h2>
            <div class="entry-list">
              ${up.paid
                .map(
                  (p) => `
                  <div class="entry-row">
                    <span class="cat-icon" style="background:var(--good-soft); color:var(--good);">${icon('checkCircle', 18)}</span>
                    <div class="entry-info">
                      <div class="entry-title">${esc(p.title)} <span class="tag good">Paid</span></div>
                      <div class="entry-sub">Added to your spending once (not counted twice).</div>
                    </div>
                    <div class="entry-right">
                      <span class="entry-amount paid">${formatINR(p.amountPaise)}</span>
                      <button type="button" class="icon-btn danger" data-action="delete-upcoming" data-id="${esc(p.id)}" aria-label="Remove">${icon('trash', 17)}</button>
                    </div>
                  </div>`
                )
                .join('')}
            </div>
          </section>`
          : ''
      }
    </div>
  `;
}

/* ---------- Sub-page: Monthly Report ---------- */

function renderReportPage() {
  const today = todayISO();
  const months = getAvailableMonths(state, today);
  const idx = months.indexOf(ui.reportMonthKey);
  const report = calculateMonthlyReport(state, ui.reportMonthKey, today);
  const reportLeaks = calculateMoneyLeaks(report.breakdown, report.monthExpenses, report.totalReceivedPaise, state.customCategories || []);

  return `
    <div class="stack">
      <button type="button" class="back-row" data-action="nav" data-route="more">${icon('arrowLeft', 18)} Back to More</button>
      <div>
        <h1 class="page-heading">${esc(t('monthlyReportTitle'))}</h1>
        <p class="page-sub">${esc(report.periodNote)}</p>
      </div>

      <div class="month-nav">
        <button type="button" class="icon-btn" data-action="report-month-shift" data-dir="prev" ${idx >= months.length - 1 ? 'disabled' : ''} aria-label="Previous month">${icon('arrowLeft', 20)}</button>
        <span class="month-nav-label">${esc(report.monthLabel)}</span>
        <button type="button" class="icon-btn" data-action="report-month-shift" data-dir="next" ${idx <= 0 ? 'disabled' : ''} aria-label="Next month">${icon('arrowRight', 20)}</button>
      </div>

      <section class="card">
        <div class="report-grid">
          <div class="report-tile">
            <div class="stat-label">Money received</div>
            <div class="stat-value">${formatINR(report.totalReceivedPaise)}</div>
          </div>
          <div class="report-tile">
            <div class="stat-label">Money spent</div>
            <div class="stat-value">${formatINR(report.totalSpentPaise)}</div>
          </div>
          <div class="report-tile">
            <div class="stat-label">Money left</div>
            <div class="stat-value ${report.moneyKeptPaise < 0 ? 'bad' : 'good'}">${formatINR(report.moneyKeptPaise)}</div>
          </div>
          <div class="report-tile">
            <div class="stat-label">Biggest area</div>
            <div class="stat-value" style="font-size:1.05rem;">${report.biggestCategory ? esc(report.biggestCategory.category.name) : '—'}</div>
          </div>
        </div>
        ${report.usedStartingFallback ? `<p class="text-xs text-muted mt-1 mb-0">Synced with your Home balance (including starting money and any edits).</p>` : ''}
      </section>

      ${
        report.expenseCount === 0
          ? `
          <section class="card">
            <div class="empty-state">
              <div class="empty-state-icon">${icon('chart', 22)}</div>
              <h3>No spending in ${esc(report.monthLabel)}</h3>
              <p>Once you add spending for this month, your summary will appear here.</p>
            </div>
          </section>`
          : `
          <section class="card">
            <h2 class="section-title">Essential vs Lifestyle</h2>
            <p class="section-sub">Tap a slice to see every spend inside it.</p>
            <div class="mt-1">
              ${renderDonutChart({
                essentialPaise: report.essentialPaise,
                personalPaise: report.personalPaise,
                activeGroup: ui.reportDonutSelected,
                isLifestyleLeak: reportLeaks.isLifestyleLeak,
                isEssentialStress: reportLeaks.isEssentialStress,
                contextPrefix: 'report',
              })}
              ${renderLeakDrilldown(ui.reportDonutSelected, reportLeaks, today, 'report')}
              ${renderMoneyLeaksPanel(reportLeaks, 'report')}
            </div>
          </section>

          <section class="card">
            <h2 class="section-title">Top spending categories</h2>
            <div class="mt-2">${renderTopCategoriesBarChart(report.allCategories, 6)}</div>
          </section>

          ${
            report.insights.length > 0
              ? `
              <section class="card">
                <h2 class="section-title">What changed?</h2>
                <ul class="insight-list mt-1">
                  ${report.insights
                    .map(
                      (ins) => `
                      <li class="insight-item">
                        <span style="color:var(--primary); margin-top:2px;">${icon(ins.icon, 18)}</span>
                        <span>${esc(ins.text)}</span>
                      </li>`
                    )
                    .join('')}
                </ul>
              </section>`
              : ''
          }

          ${
            report.opportunities.length > 0
              ? `
              <section class="card">
                <h2 class="section-title">Easy ways to keep more</h2>
                <p class="section-sub">Just ideas — spending on what makes you happy is okay too.</p>
                <div class="stack" style="gap:10px;">
                  ${report.opportunities
                    .map(
                      (op) => `
                      <div class="callout good">
                        ${icon('spark', 18)}
                        <div class="callout-body">
                          If you spend <strong>${formatINR(op.suggestedCutPaise)}</strong> less on <strong>${esc(op.category.name.toLowerCase())}</strong>, you could keep <strong>${formatINR(op.yearlyPaise)}</strong> more in a year.
                        </div>
                      </div>`
                    )
                    .join('')}
                </div>
              </section>`
              : ''
          }`
      }
    </div>
  `;
}

/* ---------- Sub-page: Money you get & starting money ---------- */

function renderIncomePage() {
  const today = todayISO();
  const bal = calculateBalance(state, today);
  const start = state.startingMoney || {};

  const sortedIncome = [...(state.incomeEntries || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return `
    <div class="stack">
      <button type="button" class="back-row" data-action="nav" data-route="more">${icon('arrowLeft', 18)} Back to More</button>
      <div>
        <h1 class="page-heading">Money you get</h1>
        <p class="page-sub">Keep starting money and new income clear so nothing is counted twice.</p>
      </div>

      ${renderSyncStrip(bal, true)}

      <section class="card">
        <div class="row-between">
          <div>
            <h2 class="section-title mb-0">Starting money</h2>
            <p class="text-xs text-muted mb-0">
              ${
                start.skipped
                  ? 'Skipped for now'
                  : start.mode === 'split'
                  ? `Bank / UPI ${formatINR(start.bankUpiPaise)} + Cash ${formatINR(start.cashPaise)}`
                  : 'Single total amount'
              }
            </p>
          </div>
          <div class="row" style="gap:8px;">
            <strong class="tabular" style="font-size:1.25rem;">${formatINR(bal.startingPaise)}</strong>
            <button type="button" class="btn btn-sm btn-soft" data-action="open-edit-start">Edit</button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="row-between mb-2">
          <h2 class="section-title mb-0">Income entries (${sortedIncome.length})</h2>
          <button type="button" class="btn btn-sm btn-primary" data-action="open-add-income">${icon('plus', 16)} Add money</button>
        </div>
        ${
          sortedIncome.length === 0
            ? `<div class="empty-state"><p class="mb-0">No extra income added yet. Tap "Add money" when parents send money, a scholarship arrives, or you earn something.</p></div>`
            : `
            <div class="entry-list">
              ${sortedIncome
                .map((inc) => {
                  const isFuture = inc.date && inc.date > today;
                  const isPending = isFuture || inc.isReceived === false;
                  return `
                    <div class="entry-row wrap">
                      <span class="cat-icon" style="background:var(--good-soft); color:var(--good);">${icon('banknote', 18)}</span>
                      <div class="entry-info">
                        <div class="entry-title">
                          <span>${esc(inc.label || 'Money received')}</span>
                          ${inc.alreadyInStartingBalance ? '<span class="tag">In starting money</span>' : ''}
                          ${isPending && !inc.alreadyInStartingBalance ? '<span class="tag warn">Expected</span>' : ''}
                        </div>
                        <div class="entry-sub">${esc(inc.frequency || 'once')} · ${getShortDateLabel(inc.date, today)}</div>
                      </div>
                      <div class="entry-right">
                        <span class="entry-amount income">+${formatINR(inc.amountPaise)}</span>
                        ${
                          isPending && !inc.alreadyInStartingBalance
                            ? `<button type="button" class="btn btn-sm btn-soft" data-action="mark-income-received" data-id="${esc(inc.id)}">Got it</button>`
                            : ''
                        }
                        <button type="button" class="icon-btn" data-action="edit-income" data-id="${esc(inc.id)}" aria-label="Edit">${icon('edit', 17)}</button>
                        <button type="button" class="icon-btn danger" data-action="delete-income" data-id="${esc(inc.id)}" aria-label="Delete">${icon('trash', 17)}</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>`
        }
      </section>
    </div>
  `;
}

/* ---------- Sub-page: Settings, Demo, Language & Privacy ---------- */

function renderSettingsPage() {
  return `
    <div class="stack">
      <button type="button" class="back-row" data-action="nav" data-route="more">${icon('arrowLeft', 18)} Back to More</button>
      <div>
        <h1 class="page-heading">Language & data</h1>
        <p class="page-sub">Everything stays private on your own device.</p>
      </div>

      <section class="card">
        <div class="row mb-1">${icon('globe', 20)}<h2 class="section-title mb-0">Language</h2></div>
        <p class="section-sub">The app is built so Hindi and Marathi can be added easily.</p>
        <div class="stack" style="gap:8px;">
          ${SUPPORTED_LANGUAGES.map(
            (lang) => `
            <div class="row-between" style="padding:10px 12px; border:1px solid var(--border); border-radius:12px; background:${lang.ready ? 'var(--primary-soft)' : 'var(--bg)'};">
              <span class="fw-700">${esc(lang.nativeLabel)}</span>
              ${lang.ready ? '<span class="tag good">Active</span>' : '<span class="tag">Soon</span>'}
            </div>`
          ).join('')}
        </div>
      </section>

      <section class="card">
        <h2 class="section-title">Sample data (Demo mode)</h2>
        <p class="section-sub">Explore with realistic student numbers. Your real data is kept completely separate.</p>
        <div class="btn-row">
          ${
            demoMode
              ? `
              <button type="button" class="btn btn-secondary" data-action="demo-reset">${icon('refresh', 18)} Reset sample data</button>
              <button type="button" class="btn btn-primary" data-action="demo-exit">Use my real data</button>`
              : `<button type="button" class="btn btn-soft" data-action="enter-demo">${icon('spark', 18)} Try with sample data</button>`
          }
        </div>
      </section>

      <section class="card">
        <h2 class="section-title">Custom categories</h2>
        <p class="section-sub">Add categories that match your student life.</p>
        ${
          (state.customCategories || []).length > 0
            ? `<div class="chip-row mb-2">${state.customCategories
                .map(
                  (c) => `<span class="tag" style="padding:6px 10px; font-size:0.86rem; gap:6px;">${esc(c.name)} <button type="button" data-action="delete-custom-cat" data-id="${esc(c.id)}" aria-label="Delete ${esc(c.name)}" style="color:var(--bad); font-weight:800;">×</button></span>`
                )
                .join('')}</div>`
            : `<p class="text-sm text-muted">No custom categories added yet.</p>`
        }
        <button type="button" class="btn btn-secondary btn-sm" data-action="open-custom-cat">${icon('plus', 16)} Add custom category</button>
      </section>

      <section class="card">
        <h2 class="section-title">Your data & privacy</h2>
        <div class="privacy-note mt-0 mb-2">
          ${icon('shield', 18)}
          <span>All your money records are stored only in this browser on this device. No account is required, and no data is shared with anyone.</span>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" data-action="export-data">${icon('download', 18)} Save backup</button>
          <button type="button" class="btn btn-danger-soft" data-action="open-confirm-reset">${icon('trash', 18)} ${demoMode ? 'Reset sample' : 'Start fresh'}</button>
        </div>
      </section>
    </div>
  `;
}

/* ---------- Modals / Bottom Sheets ---------- */

function renderModal() {
  const root = document.getElementById('modal-root');
  if (!root || !ui.modal) {
    if (root) root.innerHTML = '';
    return;
  }

  let body = '';
  let title = '';
  const m = ui.modal;

  if (m.type === 'expense') {
    const isEdit = Boolean(m.id);
    const cat = getCategoryById(m.categoryId, state.customCategories);
    title = isEdit ? 'Edit spending' : `Add ${cat.name}`;
    body = `
      <form id="modal-expense-form" novalidate>
        <div class="segmented mb-2">
          <button type="button" class="seg-btn ${m.entryType === 'transaction' ? 'active' : ''}" data-action="modal-exp-type" data-val="transaction">One item</button>
          <button type="button" class="seg-btn ${m.entryType === 'summary' ? 'active' : ''}" data-action="modal-exp-type" data-val="summary">Category total</button>
        </div>

        <div class="field">
          <label class="label" for="m-exp-cat">Category</label>
          <select id="m-exp-cat" name="categoryId" class="select">
            <optgroup label="Essential needs">
              ${getAllCats().filter((c) => c.group === 'essential').map((c) => `<option value="${esc(c.id)}" ${c.id === m.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </optgroup>
            <optgroup label="Personal spending">
              ${getAllCats().filter((c) => c.group !== 'essential').map((c) => `<option value="${esc(c.id)}" ${c.id === m.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </optgroup>
          </select>
        </div>

        <div class="field">
          <div class="label">Tag this spending</div>
          <div class="segmented" role="tablist" aria-label="Essential or Lifestyle tag">
            <button type="button" class="seg-btn ${(m.spendingTag || cat.group) === 'essential' ? 'active' : ''}" data-action="modal-exp-tag" data-val="essential">Essential need</button>
            <button type="button" class="seg-btn ${(m.spendingTag || cat.group) !== 'essential' ? 'active' : ''}" data-action="modal-exp-tag" data-val="personal">Lifestyle</button>
          </div>
          <span class="helper">Essential = needed for life/studies. Lifestyle = optional (chai, OTT, fun, eating out).</span>
        </div>

        <div class="field">
          <label class="label" for="m-exp-amount">How much did you spend?</label>
          <div class="money-input-wrap ${m.error ? 'invalid' : ''}">
            <span class="rupee-symbol">₹</span>
            <input id="m-exp-amount" name="amount" class="money-input" type="text" inputmode="decimal" placeholder="100" value="${esc(m.amount || '')}" data-autofocus autocomplete="off" />
          </div>
          ${m.error ? `<span class="field-error">${esc(m.error)}</span>` : ''}
          <div class="chip-row">
            ${[20, 50, 100, 200, 500].map((v) => `<button type="button" class="chip" data-action="modal-quick-amt" data-target="m-exp-amount" data-val="${v}">₹${v}</button>`).join('')}
          </div>
        </div>

        ${
          m.entryType === 'summary'
            ? `
            <div class="field">
              <label class="label" for="m-exp-period">This total is for</label>
              <select id="m-exp-period" name="summaryPeriod" class="select">
                <option value="week" ${m.summaryPeriod !== 'month' ? 'selected' : ''}>This week</option>
                <option value="month" ${m.summaryPeriod === 'month' ? 'selected' : ''}>This month</option>
              </select>
            </div>`
            : ''
        }

        <div class="split-input-grid">
          <div class="field">
            <label class="label" for="m-exp-note">Note (optional)</label>
            <input id="m-exp-note" name="note" class="input" type="text" placeholder="e.g. Canteen tea" value="${esc(m.note || '')}" />
          </div>
          <div class="field">
            <label class="label" for="m-exp-date">Date</label>
            <input id="m-exp-date" name="date" class="input" type="date" value="${esc(m.date || todayISO())}" />
          </div>
        </div>

        <label class="checkbox-row mb-2">
          <input type="checkbox" name="isOneTime" ${m.isOneTime ? 'checked' : ''} />
          <span class="text-sm"><strong>Unusual one-time expense</strong><br/><span class="text-xs text-muted">So it doesn't distort your daily spending estimate.</span></span>
        </label>

        <div class="btn-row">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save changes' : 'Save spending'}</button>
        </div>
      </form>
    `;
  } else if (m.type === 'confirmDuplicate') {
    title = 'Already added this?';
    body = `
      <div class="callout warn mb-2">
        ${icon('alert', 20)}
        <div class="callout-body">
          You already added <strong>${esc(m.existing.note || getCategoryById(m.existing.categoryId, state.customCategories).name)} (${formatINR(m.existing.amountPaise)})</strong> on ${getShortDateLabel(m.existing.date)}.
          <br/>Do you want to add it again?
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-action="close-modal">No, cancel</button>
        <button type="button" class="btn btn-primary" data-action="confirm-add-duplicate">Yes, add again</button>
      </div>
    `;
  } else if (m.type === 'confirmOverlap') {
    const matchTotal = m.matches.reduce((s, e) => s + e.amountPaise, 0);
    const catName = getCategoryById(m.candidate.categoryId, state.customCategories).name;
    title = 'Avoid counting twice';
    body = `
      <div class="callout info mb-2">
        ${icon('info', 20)}
        <div class="callout-body">
          You already added <strong>${m.matches.length} ${catName}</strong> ${m.matches.length === 1 ? 'item' : 'items'} totaling <strong>${formatINR(matchTotal)}</strong> this ${m.candidate.summaryPeriod}.
          <br/><br/>Does your new <strong>${formatINR(m.candidate.amountPaise)}</strong> total already include those items?
        </div>
      </div>
      <div class="stack" style="gap:10px;">
        <button type="button" class="btn btn-primary btn-block" data-action="confirm-overlap-replace">Yes, use ${formatINR(m.candidate.amountPaise)} as the total</button>
        <button type="button" class="btn btn-secondary btn-block" data-action="confirm-overlap-extra">No, this is extra spending</button>
        <button type="button" class="btn btn-ghost btn-block" data-action="close-modal">Cancel</button>
      </div>
    `;
  } else if (m.type === 'customCat') {
    title = 'Add your own category';
    body = `
      <form id="modal-cat-form" novalidate>
        <div class="field">
          <label class="label" for="m-cat-name">Category name</label>
          <input id="m-cat-name" name="name" class="input" type="text" placeholder="e.g. Gym, Tuition, Laundry" data-autofocus />
          ${m.error ? `<span class="field-error">${esc(m.error)}</span>` : ''}
        </div>
        <div class="field">
          <label class="label" for="m-cat-group">Group</label>
          <select id="m-cat-group" name="group" class="select">
            <option value="essential">Essential needs</option>
            <option value="personal" selected>Personal spending</option>
          </select>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Add category</button>
        </div>
      </form>
    `;
  } else if (m.type === 'income') {
    const isEdit = Boolean(m.id);
    title = isEdit ? 'Edit income' : 'Add money you received';
    body = `
      <form id="modal-income-form" novalidate>
        <div class="field">
          <label class="label" for="m-inc-label">Where is it from?</label>
          <input id="m-inc-label" name="label" class="input" type="text" placeholder="e.g. Parents, Scholarship, Part-time job" value="${esc(m.label || '')}" />
        </div>
        <div class="field">
          <label class="label" for="m-inc-amount">Amount</label>
          <div class="money-input-wrap ${m.error ? 'invalid' : ''}">
            <span class="rupee-symbol">₹</span>
            <input id="m-inc-amount" name="amount" class="money-input" type="text" inputmode="decimal" placeholder="1000" value="${esc(m.amount || '')}" data-autofocus autocomplete="off" />
          </div>
          ${m.error ? `<span class="field-error">${esc(m.error)}</span>` : ''}
        </div>
        <div class="split-input-grid">
          <div class="field">
            <label class="label" for="m-inc-freq">How often?</label>
            <select id="m-inc-freq" name="frequency" class="select">
              <option value="once" ${m.frequency === 'once' ? 'selected' : ''}>Just once</option>
              <option value="weekly" ${m.frequency === 'weekly' ? 'selected' : ''}>Every week</option>
              <option value="monthly" ${m.frequency === 'monthly' ? 'selected' : ''}>Every month</option>
              <option value="sometimes" ${m.frequency === 'sometimes' ? 'selected' : ''}>Sometimes</option>
            </select>
          </div>
          <div class="field">
            <label class="label" for="m-inc-date">Date</label>
            <input id="m-inc-date" name="date" class="input" type="date" value="${esc(m.date || todayISO())}" />
          </div>
        </div>
        <label class="checkbox-row mb-2">
          <input type="checkbox" name="alreadyInStartingBalance" ${m.alreadyInStartingBalance ? 'checked' : ''} />
          <span class="text-sm"><strong>Already inside my starting money</strong><br/><span class="text-xs text-muted">Check this only if you already counted it in your starting amount.</span></span>
        </label>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save' : 'Add money'}</button>
        </div>
      </form>
    `;
  } else if (m.type === 'startingMoney') {
    const start = state.startingMoney || {};
    const bal = calculateBalance(state);
    const scope = m.scope || 'rightNow'; // 'rightNow' | 'atStart'
    const mode = m.mode || (scope === 'atStart' ? start.mode || 'total' : 'total');
    title = 'Edit money I have';
    const previewHtml = renderEditMoneyPreview(scope, mode, m, bal);
    body = `
      <form id="modal-start-form" novalidate>
        <div class="segmented mb-2" role="tablist" aria-label="What to edit">
          <button type="button" class="seg-btn ${scope === 'rightNow' ? 'active' : ''}" data-action="modal-start-scope" data-val="rightNow">Money left right now</button>
          <button type="button" class="seg-btn ${scope === 'atStart' ? 'active' : ''}" data-action="modal-start-scope" data-val="atStart">Money at start</button>
        </div>

        <p class="text-sm text-secondary mt-0 mb-2">
          ${
            scope === 'rightNow'
              ? 'Type the real amount you have right now. We keep all your spending safe and update your starting money automatically.'
              : 'Change the amount you started with. Your spending stays the same.'
          }
        </p>

        <div class="segmented mb-2" role="tablist" aria-label="Entry mode">
          <button type="button" class="seg-btn ${mode === 'total' ? 'active' : ''}" data-action="modal-start-mode" data-val="total">One total</button>
          <button type="button" class="seg-btn ${mode === 'split' ? 'active' : ''}" data-action="modal-start-mode" data-val="split">Bank / UPI + Cash</button>
        </div>
        ${
          mode === 'total'
            ? `
            <div class="field">
              <label class="label" for="m-start-total">${scope === 'rightNow' ? 'Money you have right now' : 'Total starting money'}</label>
              <div class="money-input-wrap ${m.error ? 'invalid' : ''}">
                <span class="rupee-symbol">₹</span>
                <input id="m-start-total" name="total" class="money-input" type="text" inputmode="decimal" value="${esc(m.total ?? (scope === 'rightNow' ? formatPlainNumber(Math.max(0, bal.moneyLeftPaise)) : formatPlainNumber(start.amountPaise)))}" placeholder="0" data-live="edit-money-preview" data-autofocus autocomplete="off" />
              </div>
            </div>`
            : `
            <div class="split-input-grid">
              <div class="field">
                <label class="label" for="m-start-bank">Bank / UPI</label>
                <div class="money-input-wrap compact">
                  <span class="rupee-symbol">₹</span>
                  <input id="m-start-bank" name="bank" class="money-input" type="text" inputmode="decimal" value="${esc(m.bank ?? (scope === 'rightNow' ? '' : formatPlainNumber(start.bankUpiPaise)))}" placeholder="0" data-live="edit-money-preview" data-autofocus autocomplete="off" />
                </div>
              </div>
              <div class="field">
                <label class="label" for="m-start-cash">Cash in hand</label>
                <div class="money-input-wrap compact">
                  <span class="rupee-symbol">₹</span>
                  <input id="m-start-cash" name="cash" class="money-input" type="text" inputmode="decimal" value="${esc(m.cash ?? (scope === 'rightNow' ? '' : formatPlainNumber(start.cashPaise)))}" placeholder="0" data-live="edit-money-preview" autocomplete="off" />
                </div>
              </div>
            </div>`
        }
        <div id="edit-money-preview">${previewHtml}</div>
        ${m.error ? `<span class="field-error mb-2">${esc(m.error)}</span>` : ''}
        <div class="btn-row mt-2">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
      </form>
    `;
  } else if (m.type === 'upcoming') {
    const isEdit = Boolean(m.id);
    title = isEdit ? 'Edit upcoming payment' : 'Add upcoming payment';
    body = `
      <form id="modal-upcoming-form" novalidate>
        ${
          !isEdit
            ? `<div class="chip-row mb-2">${UPCOMING_PRESETS.map((p) => `<button type="button" class="chip" data-action="preset-upcoming" data-title="${esc(p.title)}" data-cat="${esc(p.categoryId)}" style="min-height:36px; font-size:0.84rem;">${esc(p.title)}</button>`).join('')}</div>`
            : ''
        }
        <div class="field">
          <label class="label" for="m-up-title">What is it?</label>
          <input id="m-up-title" name="title" class="input" type="text" placeholder="e.g. College fee" value="${esc(m.title || '')}" data-autofocus />
        </div>
        <div class="field">
          <label class="label" for="m-up-amount">How much?</label>
          <div class="money-input-wrap compact ${m.error ? 'invalid' : ''}">
            <span class="rupee-symbol">₹</span>
            <input id="m-up-amount" name="amount" class="money-input" type="text" inputmode="decimal" placeholder="1000" value="${esc(m.amount || '')}" />
          </div>
          ${m.error ? `<span class="field-error">${esc(m.error)}</span>` : ''}
        </div>
        <div class="field">
          <label class="label" for="m-up-date">When is it due?</label>
          <input id="m-up-date" name="dueDate" class="input" type="date" value="${esc(m.dueDate || addDaysISO(todayISO(), 5))}" />
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save' : 'Add payment'}</button>
        </div>
      </form>
    `;
  } else if (m.type === 'confirmReset') {
    title = demoMode ? 'Reset sample data?' : 'Start fresh?';
    body = `
      <div class="callout ${demoMode ? 'info' : 'bad'} mb-2">
        ${icon('alert', 20)}
        <div class="callout-body">
          ${
            demoMode
              ? 'This restores the sample student data back to the start. Your real data is not touched.'
              : 'This will remove all money, spending, and upcoming payments saved on this device.'
          }
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancel</button>
        <button type="button" class="btn ${demoMode ? 'btn-primary' : 'btn-danger-soft'}" data-action="do-reset-all">${demoMode ? 'Reset sample' : 'Yes, delete everything'}</button>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="modal-backdrop" data-action="backdrop-close">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
        <div class="modal-header">
          <h2 id="modal-heading" class="modal-title">${esc(title)}</h2>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">${icon('close', 22)}</button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

function renderEditMoneyPreview(scope, mode, m, bal) {
  let enteredPaise = null;
  if (mode === 'total') {
    const raw = m.total !== undefined ? String(m.total) : (scope === 'rightNow' ? formatPlainNumber(Math.max(0, bal.moneyLeftPaise)) : formatPlainNumber(bal.startingPaise));
    const p = parseAmountInput(raw.trim() === '' ? '0' : raw, { allowZero: true });
    if (p.ok) enteredPaise = p.paise;
  } else {
    const bRaw = m.bank !== undefined ? String(m.bank) : '';
    const cRaw = m.cash !== undefined ? String(m.cash) : '';
    const b = parseAmountInput(bRaw.trim() === '' ? '0' : bRaw, { allowZero: true });
    const c = parseAmountInput(cRaw.trim() === '' ? '0' : cRaw, { allowZero: true });
    if (b.ok && c.ok) enteredPaise = b.paise + c.paise;
  }
  if (enteredPaise === null) return '';

  if (scope === 'rightNow') {
    const newStart = enteredPaise - bal.receivedExtraIncomePaise + bal.spentPaise;
    if (newStart < 0) {
      return `
        <div class="callout warn mt-1">
          ${icon('alert', 18)}
          <div class="callout-body">Your extra income (${formatINR(bal.receivedExtraIncomePaise)}) is more than ${formatINR(enteredPaise)}. Switch to <strong>Money at start</strong> or update your income in <strong>More → Money you get</strong>.</div>
        </div>`;
    }
    return `
      <div class="callout info mt-1">
        ${icon('calculator', 18)}
        <div class="callout-body">
          Money left will show <strong>${formatINR(enteredPaise)}</strong>.<br/>
          <span class="text-xs">Starting money updates from ${formatINR(bal.startingPaise)} to ${formatINR(newStart)}.</span>
        </div>
      </div>`;
  }

  const newLeft = enteredPaise + bal.receivedExtraIncomePaise - bal.spentPaise;
  return `
    <div class="callout info mt-1">
      ${icon('calculator', 18)}
      <div class="callout-body">
        Starting money: <strong>${formatINR(enteredPaise)}</strong>.<br/>
        <span class="text-xs">With ${formatINR(bal.spentPaise)} spent${bal.receivedExtraIncomePaise > 0 ? ` and ${formatINR(bal.receivedExtraIncomePaise)} extra received` : ''}, money left will show <strong>${formatINR(newLeft)}</strong>.</span>
      </div>
    </div>`;
}

/* ---------- Expense Save Pipeline (with duplicate & overlap protection) ---------- */

function commitExpense(candidate, editId = null, coveredIds = null) {
  if (editId) {
    state.expenses = state.expenses.map((e) =>
      e.id === editId
        ? {
            ...e,
            ...candidate,
            id: editId,
            coveredIds: coveredIds !== null ? coveredIds : e.coveredIds || [],
          }
        : e
    );
    showToast('Spending updated');
  } else {
    state.expenses.push({
      id: uid('exp'),
      ...candidate,
      coveredIds: coveredIds || [],
    });
    showToast('Spending added');
  }
  persist();
  closeModal();
  render();
}

function handleExpenseSubmit(form) {
  const m = ui.modal;
  const amountParsed = parseAmountInput(form.amount.value, { allowZero: false });
  if (!amountParsed.ok) {
    ui.modal = {
      ...m,
      amount: form.amount.value,
      note: form.note.value,
      date: form.date.value,
      categoryId: form.categoryId.value,
      isOneTime: form.isOneTime.checked,
      summaryPeriod: form.summaryPeriod ? form.summaryPeriod.value : m.summaryPeriod,
      error: amountParsed.error,
    };
    renderModal();
    return;
  }

  const entryType = m.entryType || 'transaction';
  const summaryPeriod = entryType === 'summary' ? (form.summaryPeriod ? form.summaryPeriod.value : 'week') : undefined;
  const date = form.date.value || todayISO();
  const candidate = {
    categoryId: form.categoryId.value,
    amountPaise: amountParsed.paise,
    note: (form.note.value || '').trim(),
    date,
    entryType,
    spendingTag: m.spendingTag || getCategoryById(form.categoryId.value, state.customCategories).group,
    isOneTime: Boolean(form.isOneTime.checked),
    ...(entryType === 'summary'
      ? {
          summaryPeriod,
          periodKey: summaryPeriod === 'week' ? getWeekKey(date) : getMonthKey(date),
        }
      : {}),
  };

  // Overlap check when adding/editing a category summary
  if (entryType === 'summary') {
    const matches = findMatchingTransactions(state.expenses, candidate.categoryId, summaryPeriod, date, m.id || null);
    if (matches.length > 0 && !m.id) {
      openModal({ type: 'confirmOverlap', candidate, matches, editId: m.id || null });
      return;
    }
  }

  // Duplicate guard for new items
  if (!m.id) {
    const dup = findDuplicateExpense(state.expenses, candidate);
    if (dup) {
      openModal({ type: 'confirmDuplicate', candidate, existing: dup });
      return;
    }
  }

  commitExpense(candidate, m.id || null);
}

/* ---------- Onboarding Save Helper ---------- */

function commitOnboardingSteps1And2() {
  const today = todayISO();
  const incParsed = parseAmountInput(ui.obIncomeAmount || '', { allowZero: false });

  // Reset onboarding income entries cleanly if re-running onboarding
  if (incParsed.ok) {
    const baseEntry = {
      id: uid('inc'),
      label: ui.obIncomeLabel || 'Money I receive',
      amountPaise: incParsed.paise,
      frequency: ui.obIncomeFreq,
      date: ui.obIncomeFreq === 'once' ? ui.obIncomeDate || today : today,
      dayOfMonth: ui.obIncomeFreq === 'monthly' ? Number(ui.obIncomeDayOfMonth) || 1 : undefined,
      dayOfWeek: ui.obIncomeFreq === 'weekly' ? ui.obIncomeDayOfWeek : undefined,
      alreadyInStartingBalance: Boolean(ui.obIncomeIncludedInStart) && !state.startingMoney.skipped,
      isReceived: ui.obIncomeFreq === 'once' ? (ui.obIncomeDate || today) <= today : true,
    };
    state.incomeEntries = [baseEntry];

    if (ui.obIncomeFreq === 'sometimes') {
      for (const row of ui.obExpectedRows) {
        const rp = parseAmountInput(row.amount || '', { allowZero: false });
        if (rp.ok && row.date) {
          state.incomeEntries.push({
            id: uid('inc'),
            label: row.label || 'Expected money',
            amountPaise: rp.paise,
            frequency: 'sometimes',
            date: row.date,
            alreadyInStartingBalance: false,
            isReceived: row.date <= today,
          });
        }
      }
    }
  }
  persist();
}

/* ---------- Event Delegation ---------- */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  // Backdrop click only closes if user clicked the backdrop itself
  if (action === 'backdrop-close') {
    if (e.target === el) closeModal();
    return;
  }

  switch (action) {
    case 'nav':
      go(el.dataset.route, null);
      break;
    case 'nav-more':
      go('more', el.dataset.sub);
      break;
    case 'start-onboarding':
      ui.obIncomeError = '';
      ui.obStartError = '';
      go('onboard-1');
      break;
    case 'enter-demo':
      demoMode = true;
      state = enterDemoMode();
      ui.reportMonthKey = getMonthKey(todayISO());
      go('home');
      showToast('Viewing sample student data');
      break;
    case 'demo-reset':
      state = resetDemoData();
      ui.whatIfPurchaseRaw = '';
      ui.whatIfReductions = {};
      render();
      showToast('Sample data reset');
      break;
    case 'demo-exit':
      demoMode = false;
      state = exitDemoMode();
      ui.whatIfPurchaseRaw = '';
      ui.whatIfReductions = {};
      go(state.onboardingComplete ? 'home' : 'welcome');
      showToast('Back to your real data');
      break;

    // Onboarding Step 1
    case 'ob-income-quick':
      ui.obIncomeAmount = el.dataset.val;
      ui.obIncomeError = '';
      render();
      break;
    case 'ob-set-freq':
      ui.obIncomeFreq = el.dataset.freq;
      render();
      break;
    case 'ob-add-expected':
      ui.obExpectedRows.push({ date: addDaysISO(todayISO(), 14), amount: '', label: 'Expected money' });
      render();
      break;
    case 'ob-skip-1':
      ui.obIncomeAmount = '';
      ui.obIncomeError = '';
      go('onboard-2');
      break;
    case 'ob-next-1': {
      if (ui.obIncomeAmount.trim() !== '') {
        const p = parseAmountInput(ui.obIncomeAmount, { allowZero: true });
        if (!p.ok) {
          ui.obIncomeError = p.error;
          render();
          return;
        }
      }
      ui.obIncomeError = '';
      go('onboard-2');
      break;
    }

    // Onboarding Step 2
    case 'ob-back-2':
      go('onboard-1');
      break;
    case 'ob-start-mode':
      ui.obStartMode = el.dataset.mode;
      ui.obStartError = '';
      render();
      break;
    case 'ob-copy-income':
      ui.obStartTotal = ui.obIncomeAmount;
      ui.obStartError = '';
      render();
      break;
    case 'ob-skip-2':
      state.startingMoney = { amountPaise: 0, mode: 'total', bankUpiPaise: 0, cashPaise: 0, asOfDate: todayISO(), skipped: true };
      ui.obIncomeIncludedInStart = false;
      commitOnboardingSteps1And2();
      go('onboard-3');
      break;
    case 'ob-next-2': {
      if (ui.obStartMode === 'total') {
        const raw = ui.obStartTotal.trim() === '' ? '0' : ui.obStartTotal;
        const p = parseAmountInput(raw, { allowZero: true });
        if (!p.ok) {
          ui.obStartError = p.error;
          render();
          return;
        }
        state.startingMoney = {
          amountPaise: p.paise,
          mode: 'total',
          bankUpiPaise: 0,
          cashPaise: 0,
          asOfDate: todayISO(),
          skipped: false,
        };
      } else {
        const b = parseAmountInput(ui.obStartBank.trim() === '' ? '0' : ui.obStartBank, { allowZero: true });
        const c = parseAmountInput(ui.obStartCash.trim() === '' ? '0' : ui.obStartCash, { allowZero: true });
        if (!b.ok || !c.ok) {
          ui.obStartError = b.error || c.error;
          render();
          return;
        }
        state.startingMoney = {
          amountPaise: b.paise + c.paise,
          mode: 'split',
          bankUpiPaise: b.paise,
          cashPaise: c.paise,
          asOfDate: todayISO(),
          skipped: false,
        };
      }
      ui.obStartError = '';
      commitOnboardingSteps1And2();
      go('onboard-3');
      break;
    }

    // Onboarding Step 3
    case 'ob-back-3':
      go('onboard-2');
      break;
    case 'ob-finish':
      state.onboardingComplete = true;
      persist();
      go('home');
      break;

    // Home accordions & circular donut chart drilldown
    case 'toggle-split':
      if (el.dataset.group === 'essential') ui.openEssential = !ui.openEssential;
      else ui.openPersonal = !ui.openPersonal;
      render();
      break;
    case 'donut-select': {
      const grp = el.dataset.group;
      const ctx = el.dataset.ctx || 'home';
      const forceOpen = el.dataset.forceOpen === '1';
      if (ctx === 'report') {
        ui.reportDonutSelected = !forceOpen && ui.reportDonutSelected === grp ? null : grp;
      } else {
        ui.donutSelected = !forceOpen && ui.donutSelected === grp ? null : grp;
      }
      render();
      break;
    }
    case 'donut-close':
      if (el.dataset.ctx === 'report') ui.reportDonutSelected = null;
      else ui.donutSelected = null;
      render();
      break;

    // Spending
    case 'set-spend-mode':
      ui.spendEntryMode = el.dataset.mode;
      render();
      break;
    case 'spend-filter':
      ui.spendFilterGroup = el.dataset.group;
      render();
      break;
    case 'open-add-expense':
      openModal({
        type: 'expense',
        categoryId: 'food',
        entryType: ui.spendEntryMode || 'transaction',
        summaryPeriod: 'week',
        date: todayISO(),
        amount: '',
        note: '',
        isOneTime: false,
      });
      break;
    case 'pick-category':
      openModal({
        type: 'expense',
        categoryId: el.dataset.cat,
        entryType: ui.route === 'spend' ? ui.spendEntryMode : 'transaction',
        summaryPeriod: 'week',
        date: todayISO(),
        amount: '',
        note: '',
        isOneTime: false,
      });
      break;
    case 'edit-expense': {
      const exp = state.expenses.find((x) => x.id === el.dataset.id);
      if (!exp) return;
      openModal({
        type: 'expense',
        id: exp.id,
        categoryId: exp.categoryId,
        spendingTag: getExpenseTag(exp, state.customCategories),
        entryType: exp.entryType || 'transaction',
        summaryPeriod: exp.summaryPeriod || 'week',
        date: exp.date || todayISO(),
        amount: formatPlainNumber(exp.amountPaise),
        note: exp.note || '',
        isOneTime: Boolean(exp.isOneTime),
      });
      break;
    }
    case 'delete-expense': {
      const exp = state.expenses.find((x) => x.id === el.dataset.id);
      if (!exp) return;
      state.expenses = state.expenses.filter((x) => x.id !== exp.id);
      // Clean up link if this was from an upcoming payment
      state.upcomingPayments = state.upcomingPayments.map((p) =>
        p.paidExpenseId === exp.id ? { ...p, isPaid: false, paidExpenseId: undefined } : p
      );
      persist();
      render();
      showToast('Spending removed', { type: 'expense', item: exp });
      break;
    }

    // Modal controls
    case 'close-modal':
      closeModal();
      break;
    case 'modal-exp-type':
      ui.modal.entryType = el.dataset.val;
      renderModal();
      break;
    case 'modal-exp-tag':
      ui.modal.spendingTag = el.dataset.val;
      renderModal();
      break;
    case 'modal-quick-amt': {
      const inp = document.getElementById(el.dataset.target);
      if (inp) {
        inp.value = el.dataset.val;
        inp.focus();
      }
      break;
    }
    case 'confirm-add-duplicate':
      commitExpense(ui.modal.candidate, null);
      break;
    case 'confirm-overlap-replace':
      commitExpense(
        ui.modal.candidate,
        ui.modal.editId,
        ui.modal.matches.map((x) => x.id)
      );
      break;
    case 'confirm-overlap-extra':
      commitExpense(ui.modal.candidate, ui.modal.editId, []);
      break;
    case 'modal-start-mode': {
      const scope = ui.modal.scope || 'rightNow';
      ui.modal = {
        type: 'startingMoney',
        scope,
        mode: el.dataset.val,
        error: '',
      };
      renderModal();
      break;
    }
    case 'modal-start-scope': {
      const nextScope = el.dataset.val;
      const start = state.startingMoney || {};
      ui.modal = {
        type: 'startingMoney',
        scope: nextScope,
        mode: nextScope === 'atStart' ? start.mode || 'total' : 'total',
        error: '',
      };
      renderModal();
      break;
    }
    case 'open-custom-cat':
      openModal({ type: 'customCat' });
      break;
    case 'delete-custom-cat':
      state.customCategories = (state.customCategories || []).filter((c) => c.id !== el.dataset.id);
      persist();
      render();
      showToast('Category removed');
      break;

    // What-If
    case 'whatif-quick':
      ui.whatIfPurchaseRaw = el.dataset.val;
      render();
      break;
    case 'whatif-reset-buy':
      ui.whatIfPurchaseRaw = '';
      render();
      break;
    case 'whatif-set-group': {
      ui.whatIfGroup = el.dataset.group;
      const matchingCats = getAllCats().filter((c) => c.group === ui.whatIfGroup);
      if (matchingCats.length > 0 && !matchingCats.some((c) => c.id === ui.whatIfCategoryId)) {
        ui.whatIfCategoryId = matchingCats[0].id;
      }
      render();
      break;
    }
    case 'whatif-set-freq':
      ui.whatIfFrequency = el.dataset.freq;
      render();
      break;
    case 'whatif-preset-cut': {
      const pct = Number(el.dataset.pct || 20) / 100;
      const bal = calculateBalance(state);
      const next = {};
      for (const item of bal.breakdown.allCategories) {
        if (item.category.group !== 'essential') {
          next[item.category.id] = Math.round((item.amountPaise * pct) / 100) * 100;
        }
      }
      ui.whatIfReductions = next;
      render();
      showToast('Tried cutting 20% from lifestyle');
      break;
    }
    case 'whatif-reset-save':
      ui.whatIfReductions = {};
      render();
      break;
    case 'whatif-bonus-quick':
      ui.whatIfBonusRaw = el.dataset.val;
      render();
      break;
    case 'whatif-reset-bonus':
      ui.whatIfBonusRaw = '';
      render();
      break;

    // Upcoming payments
    case 'open-add-upcoming':
      openModal({ type: 'upcoming', title: '', amount: '', dueDate: addDaysISO(todayISO(), 5), categoryId: 'other_needs' });
      break;
    case 'preset-upcoming': {
      const titleInput = document.getElementById('m-up-title');
      if (titleInput) titleInput.value = el.dataset.title;
      ui.modal.title = el.dataset.title;
      ui.modal.categoryId = el.dataset.cat;
      break;
    }
    case 'edit-upcoming': {
      const p = state.upcomingPayments.find((x) => x.id === el.dataset.id);
      if (!p) return;
      openModal({ type: 'upcoming', id: p.id, title: p.title, amount: formatPlainNumber(p.amountPaise), dueDate: p.dueDate, categoryId: p.categoryId });
      break;
    }
    case 'mark-upcoming-paid': {
      const p = state.upcomingPayments.find((x) => x.id === el.dataset.id);
      if (!p || p.isPaid) return;
      const expId = uid('exp');
      state.expenses.push({
        id: expId,
        categoryId: p.categoryId || 'other_needs',
        amountPaise: p.amountPaise,
        note: p.title,
        date: todayISO(),
        entryType: 'transaction',
        isOneTime: true,
      });
      state.upcomingPayments = state.upcomingPayments.map((x) =>
        x.id === p.id ? { ...x, isPaid: true, paidExpenseId: expId } : x
      );
      persist();
      render();
      showToast(`Marked "${p.title}" as paid`);
      break;
    }
    case 'delete-upcoming': {
      const p = state.upcomingPayments.find((x) => x.id === el.dataset.id);
      if (!p) return;
      state.upcomingPayments = state.upcomingPayments.filter((x) => x.id !== p.id);
      persist();
      render();
      showToast('Payment removed', { type: 'upcoming', item: p });
      break;
    }

    // Income & Starting Money
    case 'open-edit-start': {
      const scope = el.dataset.scope || 'atStart';
      openModal({
        type: 'startingMoney',
        scope,
        mode: scope === 'atStart' ? state.startingMoney?.mode || 'total' : 'total',
      });
      break;
    }
    case 'open-add-income':
      openModal({ type: 'income', label: '', amount: '', frequency: 'once', date: todayISO(), alreadyInStartingBalance: false });
      break;
    case 'edit-income': {
      const inc = state.incomeEntries.find((x) => x.id === el.dataset.id);
      if (!inc) return;
      openModal({
        type: 'income',
        id: inc.id,
        label: inc.label,
        amount: formatPlainNumber(inc.amountPaise),
        frequency: inc.frequency || 'once',
        date: inc.date || todayISO(),
        alreadyInStartingBalance: Boolean(inc.alreadyInStartingBalance),
      });
      break;
    }
    case 'mark-income-received':
      state.incomeEntries = state.incomeEntries.map((x) =>
        x.id === el.dataset.id ? { ...x, isReceived: true, date: todayISO() } : x
      );
      persist();
      render();
      showToast('Added to your money!');
      break;
    case 'delete-income': {
      const inc = state.incomeEntries.find((x) => x.id === el.dataset.id);
      if (!inc) return;
      state.incomeEntries = state.incomeEntries.filter((x) => x.id !== inc.id);
      persist();
      render();
      showToast('Income removed', { type: 'income', item: inc });
      break;
    }

    // Report month nav
    case 'report-month-shift': {
      const months = getAvailableMonths(state);
      const curIdx = months.indexOf(ui.reportMonthKey);
      if (el.dataset.dir === 'prev' && curIdx < months.length - 1) ui.reportMonthKey = months[curIdx + 1];
      if (el.dataset.dir === 'next' && curIdx > 0) ui.reportMonthKey = months[curIdx - 1];
      render();
      break;
    }

    // Settings
    case 'export-data':
      exportStateAsJSON(state, demoMode);
      showToast('Backup saved');
      break;
    case 'open-confirm-reset':
      openModal({ type: 'confirmReset' });
      break;
    case 'do-reset-all':
      if (demoMode) {
        state = resetDemoData();
        closeModal();
        render();
        showToast('Sample data reset');
      } else {
        state = resetUserData();
        ui.obIncomeAmount = '';
        ui.obStartTotal = '';
        ui.obStartBank = '';
        ui.obStartCash = '';
        ui.whatIfPurchaseRaw = '';
        ui.whatIfReductions = {};
        closeModal();
        go('welcome');
        showToast('All data cleared');
      }
      break;

    // Undo toast
    case 'undo-delete':
      if (lastDeleted) {
        if (lastDeleted.type === 'expense') state.expenses.push(lastDeleted.item);
        if (lastDeleted.type === 'income') state.incomeEntries.push(lastDeleted.item);
        if (lastDeleted.type === 'upcoming') state.upcomingPayments.push(lastDeleted.item);
        persist();
        render();
        const root = document.getElementById('toast-root');
        if (root) root.innerHTML = '';
        lastDeleted = null;
      }
      break;
  }
});

// Live input handling (keeps focus smoothly without full re-renders!)
document.addEventListener('input', (e) => {
  const el = e.target;

  if (el.dataset.bind) {
    ui[el.dataset.bind] = el.value;
    if (el.dataset.bind === 'obStartBank' || el.dataset.bind === 'obStartCash') {
      const b = parseAmountInput(ui.obStartBank || '0');
      const c = parseAmountInput(ui.obStartCash || '0');
      const totalEl = document.getElementById('ob-split-total');
      if (totalEl) totalEl.textContent = formatINR((b.ok ? b.paise : 0) + (c.ok ? c.paise : 0));
    }
    if (el.dataset.bind === 'spendSearch') {
      const pos = el.selectionStart;
      render();
      const refocused = document.querySelector('[data-bind="spendSearch"]');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(pos, pos);
      }
    }
    return;
  }

  if (el.dataset.obExpField) {
    const idx = Number(el.dataset.idx);
    if (ui.obExpectedRows[idx]) {
      ui.obExpectedRows[idx][el.dataset.obExpField] = el.value;
    }
    return;
  }

  // Live preview inside Edit Money modal!
  if (el.dataset.live === 'edit-money-preview' && ui.modal?.type === 'startingMoney') {
    if (el.name === 'total') ui.modal.total = el.value;
    if (el.name === 'bank') ui.modal.bank = el.value;
    if (el.name === 'cash') ui.modal.cash = el.value;
    ui.modal.error = '';
    const bal = calculateBalance(state);
    const previewEl = document.getElementById('edit-money-preview');
    if (previewEl) {
      previewEl.innerHTML = renderEditMoneyPreview(ui.modal.scope || 'rightNow', ui.modal.mode || 'total', ui.modal, bal);
    }
    return;
  }

  // Instant What-If purchase preview without losing input focus!
  if (el.dataset.live === 'whatif-purchase') {
    ui.whatIfPurchaseRaw = el.value;
    const bal = calculateBalance(state);
    const runway = calculateRunway(state, bal);
    const up = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise);
    const parsed = el.value.trim() === '' ? { ok: true, paise: 0 } : parseAmountInput(el.value);
    const purchasePaise = parsed.ok ? parsed.paise : 0;
    const sim = calculateWhatIfPurchase(bal.moneyLeftPaise, purchasePaise, up.totalUpcomingPaise, getWhatIfPurchaseContext(bal, runway));
    const resEl = document.getElementById('whatif-buy-result');
    if (resEl) resEl.innerHTML = renderWhatIfResultInner(sim);
    el.closest('.money-input-wrap')?.classList.toggle('invalid', !parsed.ok);
    const resetBtn = document.getElementById('whatif-reset-buy-btn');
    if (resetBtn) resetBtn.disabled = el.value.trim() === '';
    document.querySelectorAll('[data-action="whatif-quick"]').forEach((chip) => {
      chip.classList.toggle('active', purchasePaise > 0 && Number(chip.dataset.val) * 100 === purchasePaise);
    });
    return;
  }

  // Instant What-If bonus income preview!
  if (el.dataset.live === 'whatif-bonus') {
    ui.whatIfBonusRaw = el.value;
    const bal = calculateBalance(state);
    const runway = calculateRunway(state, bal);
    const up = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise);
    const parsed = el.value.trim() === '' ? { ok: true, paise: 0 } : parseAmountInput(el.value);
    const bonusSim = calculateWhatIfIncome(bal.moneyLeftPaise, parsed.ok ? parsed.paise : 0, runway.avgDailyPaise, up.totalUpcomingPaise);
    const resEl = document.getElementById('whatif-bonus-result');
    if (resEl) resEl.innerHTML = renderBonusResultInner(bonusSim, up.totalUpcomingPaise);
    const resetBonusBtn = document.getElementById('whatif-reset-bonus-btn');
    if (resetBonusBtn) resetBonusBtn.disabled = el.value.trim() === '';
    return;
  }

  // Instant What-If spend-less sliders!
  if (el.dataset.live === 'whatif-slider') {
    const catId = el.dataset.cat;
    const cutPaise = Math.round(Number(el.value || 0) * 100);
    ui.whatIfReductions[catId] = cutPaise;

    const lbl = document.querySelector(`[data-save-label="${CSS.escape(catId)}"]`);
    if (lbl) {
      lbl.textContent = `-${formatINR(cutPaise)}`;
      lbl.className = `tabular fw-800 ${cutPaise > 0 ? 'text-good' : 'text-muted'}`;
    }
    const note = document.querySelector(`[data-save-note="${CSS.escape(catId)}"]`);
    if (note) {
      note.innerHTML =
        cutPaise > 0
          ? `You could keep an additional <strong>${formatINR(cutPaise)}</strong> every month. For 12 months, that could be <strong>${formatINR(cutPaise * 12)}</strong>.`
          : 'Move the slider to try spending less here.';
    }
    const bal = calculateBalance(state);
    const runway = calculateRunway(state, bal);
    const savingsSim = calculateWhatIfSavings(bal.breakdown.allCategories, ui.whatIfReductions, {
      moneyLeftPaise: bal.moneyLeftPaise,
      avgDailyPaise: runway.avgDailyPaise,
    });
    const summaryEl = document.getElementById('whatif-save-summary');
    if (summaryEl) {
      summaryEl.innerHTML = renderSavingsSummaryInner(savingsSim);
    }
    const resetSaveBtn = document.getElementById('whatif-reset-save-btn');
    if (resetSaveBtn) resetSaveBtn.disabled = savingsSim.monthlySavingsPaise === 0;
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.bindCheck) {
    ui[el.dataset.bindCheck] = el.checked;
  } else if (el.dataset.bind === 'obIncomeDayOfWeek') {
    ui.obIncomeDayOfWeek = el.value;
  } else if (el.dataset.live === 'whatif-cat') {
    ui.whatIfCategoryId = el.value;
    const bal = calculateBalance(state);
    const runway = calculateRunway(state, bal);
    const up = calculateUpcoming(state.upcomingPayments || [], bal.moneyLeftPaise);
    const parsed = ui.whatIfPurchaseRaw.trim() === '' ? { ok: true, paise: 0 } : parseAmountInput(ui.whatIfPurchaseRaw);
    const sim = calculateWhatIfPurchase(bal.moneyLeftPaise, parsed.ok ? parsed.paise : 0, up.totalUpcomingPaise, getWhatIfPurchaseContext(bal, runway));
    const resEl = document.getElementById('whatif-buy-result');
    if (resEl) resEl.innerHTML = renderWhatIfResultInner(sim);
  }
});

// Form submissions inside modals
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!form || !form.id) return;
  e.preventDefault();

  if (form.id === 'modal-expense-form') {
    handleExpenseSubmit(form);
  } else if (form.id === 'modal-cat-form') {
    const name = (form.name.value || '').trim();
    if (!name) {
      ui.modal.error = 'Please type a name for your category.';
      renderModal();
      return;
    }
    state.customCategories.push({
      id: uid('cat'),
      name,
      group: form.group.value === 'essential' ? 'essential' : 'personal',
      icon: 'tag',
    });
    persist();
    closeModal();
    render();
    showToast(`Added "${name}"`);
  } else if (form.id === 'modal-income-form') {
    const parsed = parseAmountInput(form.amount.value, { allowZero: false });
    if (!parsed.ok) {
      ui.modal = {
        ...ui.modal,
        label: form.label.value,
        amount: form.amount.value,
        frequency: form.frequency.value,
        date: form.date.value,
        alreadyInStartingBalance: form.alreadyInStartingBalance.checked,
        error: parsed.error,
      };
      renderModal();
      return;
    }
    const date = form.date.value || todayISO();
    const payload = {
      label: (form.label.value || '').trim() || 'Money received',
      amountPaise: parsed.paise,
      frequency: form.frequency.value,
      date,
      alreadyInStartingBalance: form.alreadyInStartingBalance.checked,
      isReceived: date <= todayISO(),
    };
    if (ui.modal.id) {
      state.incomeEntries = state.incomeEntries.map((x) => (x.id === ui.modal.id ? { ...x, ...payload } : x));
      showToast('Income updated');
    } else {
      state.incomeEntries.push({ id: uid('inc'), ...payload });
      showToast(payload.isReceived ? 'Money added!' : 'Expected money saved');
    }
    persist();
    closeModal();
    render();
  } else if (form.id === 'modal-start-form') {
    const scope = ui.modal.scope || 'rightNow';
    const mode = ui.modal.mode || 'total';
    const bal = calculateBalance(state);
    let enteredPaise = 0;
    let bankPaise = 0;
    let cashPaise = 0;

    if (mode === 'total') {
      const p = parseAmountInput(form.total.value.trim() === '' ? '0' : form.total.value, { allowZero: true });
      if (!p.ok) {
        ui.modal = { ...ui.modal, total: form.total.value, error: p.error };
        renderModal();
        return;
      }
      enteredPaise = p.paise;
    } else {
      const b = parseAmountInput(form.bank.value.trim() === '' ? '0' : form.bank.value, { allowZero: true });
      const c = parseAmountInput(form.cash.value.trim() === '' ? '0' : form.cash.value, { allowZero: true });
      if (!b.ok || !c.ok) {
        ui.modal = { ...ui.modal, bank: form.bank.value, cash: form.cash.value, error: b.error || c.error };
        renderModal();
        return;
      }
      bankPaise = b.paise;
      cashPaise = c.paise;
      enteredPaise = b.paise + c.paise;
    }

    if (scope === 'rightNow') {
      const newStartPaise = enteredPaise - bal.receivedExtraIncomePaise + bal.spentPaise;
      if (newStartPaise < 0) {
        ui.modal = {
          ...ui.modal,
          total: form.total ? form.total.value : undefined,
          bank: form.bank ? form.bank.value : undefined,
          cash: form.cash ? form.cash.value : undefined,
          error: `Your extra income (${formatINR(bal.receivedExtraIncomePaise)}) is more than ${formatINR(enteredPaise)}. Switch to "Money at start" or edit your income.`,
        };
        renderModal();
        return;
      }
      const noOffsets = bal.spentPaise === 0 && bal.receivedExtraIncomePaise === 0;
      state.startingMoney = {
        ...state.startingMoney,
        mode: mode === 'split' && noOffsets ? 'split' : 'total',
        amountPaise: newStartPaise,
        bankUpiPaise: mode === 'split' && noOffsets ? bankPaise : 0,
        cashPaise: mode === 'split' && noOffsets ? cashPaise : 0,
        skipped: false,
      };
      showToast(`Money updated to ${formatINR(enteredPaise)}`);
    } else {
      state.startingMoney = {
        ...state.startingMoney,
        mode,
        amountPaise: enteredPaise,
        bankUpiPaise: mode === 'split' ? bankPaise : 0,
        cashPaise: mode === 'split' ? cashPaise : 0,
        skipped: false,
      };
      showToast('Starting money updated');
    }
    persist();
    closeModal();
    render();
  } else if (form.id === 'modal-upcoming-form') {
    const titleVal = (form.title.value || '').trim();
    const parsed = parseAmountInput(form.amount.value, { allowZero: false });
    if (!titleVal || !parsed.ok) {
      ui.modal = {
        ...ui.modal,
        title: titleVal,
        amount: form.amount.value,
        dueDate: form.dueDate.value,
        error: !titleVal ? 'Please write what this payment is for.' : parsed.error,
      };
      renderModal();
      return;
    }
    const payload = {
      title: titleVal,
      amountPaise: parsed.paise,
      dueDate: form.dueDate.value || addDaysISO(todayISO(), 5),
      categoryId: ui.modal.categoryId || 'other_needs',
    };
    if (ui.modal.id) {
      state.upcomingPayments = state.upcomingPayments.map((x) => (x.id === ui.modal.id ? { ...x, ...payload } : x));
      showToast('Payment updated');
    } else {
      state.upcomingPayments.push({ id: uid('up'), ...payload, isPaid: false });
      showToast('Upcoming payment added');
    }
    persist();
    closeModal();
    render();
  }
});

// Keyboard Escape closes modal, and Enter/Space triggers clickable SVG donut slices
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.modal) closeModal();
  if ((e.key === 'Enter' || e.key === ' ') && e.target?.getAttribute?.('data-action') === 'donut-select') {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
});

// Register offline service worker when supported
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Initial render
render();
