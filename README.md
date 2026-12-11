# MisFinanzas — personal finance dashboard

[![CI](https://github.com/hannder92/personal-finance/actions/workflows/ci.yml/badge.svg)](https://github.com/hannder92/personal-finance/actions/workflows/ci.yml)
![Vue 3](https://img.shields.io/badge/Vue_3-4FC08D?style=flat&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript_strict-3178C6?style=flat&logo=typescript&logoColor=white)
![Playwright](https://img.shields.io/badge/E2E-Playwright-2EAD33?style=flat&logo=playwright&logoColor=white)
![SDD](https://img.shields.io/badge/SDD-Spec--Driven_Development-6366F1?style=flat)

**Live demo → [personal-finance-steel-five.vercel.app](https://personal-finance-steel-five.vercel.app)**
(press **"Ver con datos de ejemplo" / "See it with sample data"** on the home screen to explore it with a fictional profile).

A single-page app that answers the questions people actually ask about their money:
_how much is really left this month?_, _when will I be debt-free, and how much sooner if I prepay?_,
_how far am I from financial independence?_ It is built for Colombian salaries (withholding tax,
payroll deductions, prima, cesantías) and works fully offline: **your data never leaves the browser**.

![Dashboard, desktop](docs/screenshots/dashboard-desktop.png)

<p align="center">
  <img src="docs/screenshots/dashboard-mobile.png" alt="Dashboard on mobile" width="260">
  &nbsp;
  <img src="docs/screenshots/dashboard-desktop-dark.png" alt="Dashboard in dark mode" width="520">
</p>

## Features

- **Real net salary** — salud, pensión, Fondo de Solidaridad Pensional and estimated _retención en la fuente_ (Art. 383 E.T.) with the UVT of each year; payroll-deducted loans (_libranza_) come out of the net.
- **"Available this month"** — net income minus fixed costs, variable spending and debt payments, with a spending-pace badge against last month.
- **Debt plan** — French-annuity amortization, credit cards with deferred installments, avalanche vs. snowball, and a **prepayment simulator** (extra monthly payment, prima, cesantías interest; reduce term or reduce payment) that shows months and interest saved.
- **Goals and budgets** — goal feasibility against what you can really save, 50/30/20 allocation, variable budgets that reset each month with a closed-month history and cash-flow chart.
- **Financial freedom** — 25× rule, compound-interest horizon and a savings calculator that reuses the cuotas freed after the debt plan ends.
- **Net worth and health score** — assets vs. debts, emergency-fund runway, DTI and a 0–100 score with its breakdown.
- **Product details** — Spanish and English, light/dark/system theme, mobile-first navigation, installable PWA that works offline, JSON backup export/import with schema migrations.

<p align="center">
  <img src="docs/screenshots/debts-plan.png" alt="Debt prepayment plan" width="49%">
  <img src="docs/screenshots/financial-freedom.png" alt="Financial freedom calculator" width="49%">
</p>

## Engineering highlights

- **Spec-Driven Development.** Every feature goes through `constitution.md` → `specs/<feature>/` (discovery, spec with acceptance criteria, plan with ADRs, tasks) → tests → code. The constitution is the binding rulebook: layering, financial rules, UX standards. Agent guidance (`AGENTS.md`, `.agents/skills/`) keeps AI-assisted work inside those rules, and `evals/` holds fixed tasks to measure changes to that guidance.
- **Strict layering.** `lib/` holds pure, framework-free functions (amortization, tax, projections); Pinia stores own state; composables join both; views only render. Financial and tax code keeps ≥ 80 % coverage.
- **Versioned local persistence.** One Zod schema per persisted version (V2 → V7) with explicit migration steps, validated on load and on import, so an old backup always upgrades instead of breaking.
- **Tests at every level.** ~700 Vitest unit/component tests and 30+ Playwright end-to-end specs run in CI on every push, alongside lint, `vue-tsc` strict type-check and the production build.
- **Security by default.** No backend and no analytics; strict Content-Security-Policy and security headers on Vercel; no `v-html`, UUID ids, input guards at every store action.

## Stack

| Layer        | Technology                                              |
| ------------ | ------------------------------------------------------- |
| Frontend     | Vue 3.5 (`<script setup>`) + Vite 6 + TypeScript strict |
| State        | Pinia (setup stores, one per domain)                    |
| Styling / UI | Tailwind CSS v4, radix-vue, lucide icons                |
| Charts       | Chart.js 4 + vue-chartjs                                |
| Validation   | Zod 4 at storage and import boundaries                  |
| i18n         | vue-i18n 11 (es / en)                                   |
| Tests        | Vitest 5 + Testing Library, Playwright                  |
| Delivery     | GitHub Actions CI, Vercel (auto-deploy from `main`)     |

## Run it locally

```bash
npm install
npm start              # dev server → http://localhost:5173
npm run build          # type-check + production build → dist/
npm run preview        # serve the build → http://localhost:4173
```

## Quality gates

```bash
npm test               # unit + component tests (Vitest)
npm run test:coverage  # with coverage thresholds
npm run typecheck      # vue-tsc strict
npm run lint           # ESLint
npm run e2e            # Playwright (builds and boots the preview server)
```

## Project layout

```
src/
├── lib/            # pure functions: calculations, tax/colombia, storage (Zod schemas + migrations), demo profile
├── stores/         # Pinia stores, one per domain
├── composables/    # domain logic that joins stores and lib/
├── components/     # UI grouped by section
├── views/          # one lazy-loaded view per route
└── i18n/           # es.json, en.json
specs/              # one folder per feature (discovery → spec → plan → tasks)
e2e/                # Playwright specs
tests/              # Vitest unit, component and integration tests
```

## Privacy

Everything is stored in `localStorage` under this site's origin. Nothing is sent to a server.
Use **Settings → Export** to keep a backup or move your data to another browser.
