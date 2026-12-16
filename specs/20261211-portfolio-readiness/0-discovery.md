# Discovery: Lista para el portfolio (primera visita de un reclutador)

> Feature: `20261211-portfolio-readiness` · Fecha: `2026-12-11` · size_class **M**
> Benchmark: auditoría de portfolio del 2026-12-09 (app vacía en 12 rutas × móvil/escritorio × claro/oscuro); patrón "Try demo" de apps de finanzas personales (adoptar: perfil ficticio de un clic; rechazar: cuenta demo en servidor, viola la regla de datos locales).

## 1. Momento y pregunta

| Campo         | Valor                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------- |
| **Cuándo**    | Primera visita desde un link del portfolio/LinkedIn, 1-2 minutos de atención             |
| **Horizonte** | `today`                                                                                  |
| **Pregunta**  | "¿Qué hace esta app y qué tan bien está hecha?" (visitante) · "¿Cómo empiezo?" (usuario) |
| **Tipo**      | `onboarding`                                                                             |

## 2. Propuestas

| Opción          | Qué es                                                                                                                                                  | Trade-off                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **A (elegida)** | Tarjeta en el dashboard vacío "Ver con datos de ejemplo" + aviso fijo "Estás viendo datos de ejemplo · Empezar con mis datos"; también en Configuración | Un clic, reversible, sin cambio de esquema (la marca vive en su propia clave de localStorage) |
| B               | Cargar la demo automáticamente en la primera visita                                                                                                     | El visitante ve números al instante, pero un usuario real tiene que borrar datos que no pidió |
| C               | Ruta `/demo` separada en memoria (sin persistir)                                                                                                        | Aísla los datos, pero duplica el arranque de stores y un recargar lo pierde                   |

## 3. Criterios de aceptación

- AC-1: Con la app vacía, el dashboard muestra la invitación; al pulsarla se cargan ingreso, deudas (tarjeta con diferido, crédito, libranza), metas, activos, presupuestos y 4 meses cerrados; aparece el aviso en todas las rutas y sobrevive a recargar.
- AC-2: "Empezar con mis datos" vacía todos los stores, conserva idioma y tema, y vuelve al dashboard con la invitación.
- AC-3: Cargar la demo desde Configuración con datos existentes pide confirmación; importar un respaldo o reiniciar quita el aviso.
- AC-4: Las fechas de la demo son relativas a hoy (no dispara cierre de mes; vencimiento de tarjeta en 2 días; gasto variable al ritmo del calendario).
- AC-5: Vitrina: favicon e íconos, meta description + Open Graph con imagen, título por ruta, PWA instalable con caché offline del shell, README con demo y capturas, sin workflow de Pages en rojo.
