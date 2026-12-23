/**
 * Default student spending categories split into Essential needs & Personal spending.
 * Students can also add their own custom categories.
 */

export const DEFAULT_CATEGORIES = [
  // Essential needs
  { id: 'food', name: 'Food', group: 'essential', icon: 'food' },
  { id: 'groceries', name: 'Groceries', group: 'essential', icon: 'basket' },
  { id: 'college_fees', name: 'College fees', group: 'essential', icon: 'school' },
  { id: 'books', name: 'Books & stationery', group: 'essential', icon: 'book' },
  { id: 'travel', name: 'Travel', group: 'essential', icon: 'bus' },
  { id: 'recharge', name: 'Mobile recharge', group: 'essential', icon: 'phone' },
  { id: 'rent', name: 'Rent or hostel', group: 'essential', icon: 'homeBed' },
  { id: 'medicines', name: 'Medicines', group: 'essential', icon: 'med' },
  { id: 'other_needs', name: 'Other needs', group: 'essential', icon: 'tag' },

  // Personal spending
  { id: 'eating_out', name: 'Eating out', group: 'personal', icon: 'utensils' },
  { id: 'tea_snacks', name: 'Tea and snacks', group: 'personal', icon: 'cup' },
  { id: 'shopping', name: 'Shopping', group: 'personal', icon: 'bag' },
  { id: 'movies', name: 'Movies & fun', group: 'personal', icon: 'film' },
  { id: 'subscriptions', name: 'Subscriptions', group: 'personal', icon: 'repeat' },
  { id: 'games', name: 'Games', group: 'personal', icon: 'gamepad' },
  { id: 'friends', name: 'Going out with friends', group: 'personal', icon: 'users' },
  { id: 'other_spending', name: 'Other spending', group: 'personal', icon: 'star' },
];

export const UPCOMING_PRESETS = [
  { title: 'College fees', categoryId: 'college_fees' },
  { title: 'Rent', categoryId: 'rent' },
  { title: 'Hostel fees', categoryId: 'rent' },
  { title: 'Phone recharge', categoryId: 'recharge' },
  { title: 'Subscription', categoryId: 'subscriptions' },
  { title: 'Other payment', categoryId: 'other_needs' },
];

export function getAllCategories(customCategories = []) {
  return [...DEFAULT_CATEGORIES, ...customCategories];
}

export function getCategoryById(id, customCategories = []) {
  const all = getAllCategories(customCategories);
  return (
    all.find((c) => c.id === id) || {
      id: 'other_spending',
      name: 'Other spending',
      group: 'personal',
      icon: 'tag',
    }
  );
}
