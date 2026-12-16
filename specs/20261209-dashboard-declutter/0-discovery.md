# Discovery: Dashboard declutter para quien paga deudas con presupuesto fijo

> Feature: `20261209-dashboard-declutter` · Fecha: `2026-12-09` · size_class **M**
> Benchmark: app actual (capturas 390×844 con datos tipo export real) · specs previos `20260604-dashboard-progressive-disclosure`, `20260609-dashboard-fintech-redesign`

## 1. Momento y pregunta

| Campo         | Valor                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------- |
| **Cuándo**    | Al abrir la app varias veces por semana, antes de gastar o tras registrar un gasto              |
| **Horizonte** | `month`                                                                                         |
| **Pregunta**  | "¿Cuánto puedo gastar este mes, voy dentro de mis presupuestos y cuándo quedo libre de deudas?" |
| **Tipo**      | `overview` con un componente `decision` (deudas)                                                |

## 2. Qué ve primero (390×844)

| Prioridad | Ve                                                                                                                                  | No debe ver primero                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **P0**    | Disponible del mes; estado de deudas (total, cuota del mes, fecha libre de deudas); presupuestos variables (gastado vs presupuesto) | "Sin pagos para hoy" repetido, gráficas vacías, métricas FIRE |
| **P1**    | Vencimientos si hay algo en ≤3 días (sube arriba del héroe); patrimonio; flujo de caja                                              | Placeholders de gráficas de varias líneas                     |
| **P2**    | Análisis del mes (toggle): KPIs, salud, independencia, regla 50/30/20, proyección de ahorro                                         | Dos gráficas de proyección casi iguales                       |

## 3. Teardown de la pantalla actual

| Elemento                                                          | Observación                                                                                         | Decisión                                                                                                                                                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DayOverview` (Mi Día)                                            | Sin fechas de corte muestra "Sin pagos/Sin vencimientos" 4 veces y ocupa ~25% del primer pantallazo | **Ocultar** salvo que haya un vencimiento hoy o en los próximos 3 días                                                                                                                            |
| `MonthActivityCard`                                               | Lista de gasto sin contexto; vacío si nada gastado aunque existan presupuestos                      | **Reemplazar** por presupuestos variables (gastado vs presupuesto, barra con color de estado)                                                                                                     |
| Deudas                                                            | Solo "Debo" en patrimonio; nada de cuota ni fecha libre de deudas                                   | **Agregar** tarjeta compacta de deudas (usa `usePrepaymentPlan` con el plan persistido V7)                                                                                                        |
| `ProjectionChart` vs `SavingsProjectionChart`                     | Dos líneas crecientes casi iguales                                                                  | **Quitar** `ProjectionChart`; se mantiene la de ahorro porque contiene la tasa de proyección (la usa Libertad financiera)                                                                         |
| `BudgetDonut` + `SavingsGapCard`                                  | La dona dice "Destinas X a ahorros (20%)" justo bajo una tarjeta que dice que la regla no es viable | **Adaptar**: dona solo si la regla es viable. `SavingsGapCard` se mantiene cuando **no** es viable (es la alerta roja que explica el faltante) y se oculta cuando sí lo es (la dona ya lo cuenta) |
| `FinancialFreedomCompact`, `RunwayCard`, `PassiveCoverageCompact` | Tres tarjetas con 0%, 0 meses, 0% para quien no tiene activos líquidos ni ingreso pasivo            | **Fusionar** en una tarjeta "Independencia" con tres filas; solo si hay activos líquidos o ingreso pasivo                                                                                         |
| `CashFlowChart` vacío                                             | Placeholder de 3 líneas en una caja                                                                 | **Colapsar** a una línea                                                                                                                                                                          |

## 4. Loop de feedback

```text
Registro gasto (FAB) → barra de la categoría cambia de verde → ámbar (≥80%) → rojo (>100%)
Abono extra en Deudas (persistido) → fecha libre de deudas del inicio se adelanta
```

| Estado                          | Señal                                         | Color  |
| ------------------------------- | --------------------------------------------- | ------ |
| Categoría < 80% del presupuesto | Barra + "Quedan $X"                           | Verde  |
| Categoría 80–100%               | Barra + "Quedan $X"                           | Ámbar  |
| Categoría > 100%                | Barra llena + "Te pasaste $X"                 | Rojo   |
| Deudas con fecha final          | "Libre de deudas en <mes año>"                | Neutro |
| Alguna deuda nunca termina      | "Con la cuota actual alguna deuda no termina" | Rojo   |
| Sin deudas                      | Tarjeta oculta                                | —      |

## 5. Propuestas

### Opción A — Pila de tres tarjetas P0 (recomendada)

Orden: saludo → [vencimientos solo si hay algo en ≤3 días] → héroe "Disponible este mes" (sin cambios) → **Deudas** (héroe: fecha libre de deudas; secundario: total y cuota del mes) → **Presupuestos** (hasta 4 categorías con barra, "Ver todo") → patrimonio → flujo de caja (1 línea si vacío) → toggle de análisis.

- **Pros:** una idea por tarjeta y un héroe por tarjeta (constitución); responde las tres preguntas sin scroll; reutiliza el héroe y el toggle firmados.
- **Contras:** el héroe actual es alto (incluye la salud); hay que compactar un poco el espaciado para que Presupuestos asome completo en 844 px.

### Opción B — Franja de estado 2×2

Héroe reducido + rejilla 2×2 de mini-tarjetas (Disponible, Deudas, Presupuestos, Vencimientos) y el detalle debajo.

- **Pros:** todo cabe en el primer pantallazo aun con vencimientos; más "dashboard".
- **Contras:** cuatro números del mismo peso compiten (viola "un héroe por sección"); las barras por categoría no caben en media columna de 390 px, así que Presupuestos se vuelve un solo %, que no dice _qué_ categoría va mal; más difícil tocar (44 px) dentro de tarjetas pequeñas.

### ✅ Recomendación

**Opción A**: conserva jerarquía y semántica de color, muestra _qué_ categoría va mal y la fecha libre de deudas como héroe propio. B queda descartada por densidad y porque pierde el detalle por categoría.

## 6. Supuestos

- "Cuota del mes" = suma de cuotas programadas este mes según `usePrepaymentPlan` (libranzas incluidas; deudas con `firstPaymentDate` futura no cuentan).
- La fecha libre de deudas usa el plan de abonos persistido (V7); sin plan, es la del pago de cuotas.
- Tendencia de deuda total: badge vs el último cierre de mes (`snapshots[].totalDebt`) cuando existe.
