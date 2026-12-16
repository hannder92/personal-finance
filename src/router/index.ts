import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/', name: 'dashboard', component: () => import('@/views/DashboardView.vue') },
  { path: '/income', name: 'income', component: () => import('@/views/IncomeView.vue') },
  { path: '/expenses', name: 'expenses', component: () => import('@/views/ExpensesView.vue') },
  { path: '/debts', name: 'debts', component: () => import('@/views/DebtsView.vue') },
  { path: '/goals', name: 'goals', component: () => import('@/views/GoalsView.vue') },
  {
    path: '/financial-freedom',
    name: 'financialFreedom',
    component: () => import('@/views/FinancialFreedomView.vue'),
  },
  {
    path: '/variable',
    name: 'variable',
    component: () => import('@/views/VariableExpensesView.vue'),
  },
  { path: '/networth', name: 'networth', component: () => import('@/views/NetWorthView.vue') },
  {
    path: '/allocation',
    name: 'allocation',
    component: () => import('@/views/AllocationView.vue'),
  },
  { path: '/history', name: 'history', component: () => import('@/views/HistoryView.vue') },
  { path: '/settings', name: 'settings', component: () => import('@/views/SettingsView.vue') },
  {
    path: '/:pathMatch(.*)*',
    name: 'notFound',
    component: () => import('@/views/NotFoundView.vue'),
  },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // Deep links such as /settings#assumptions scroll to the section; other navigations
  // keep the previous behaviour (no automatic scrolling).
  scrollBehavior(to) {
    if (to.hash) return { el: to.hash }
    return false
  },
})
