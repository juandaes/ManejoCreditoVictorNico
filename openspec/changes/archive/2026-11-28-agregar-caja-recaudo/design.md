# Diseño: caja y balance de recaudo

## Modelo de datos (bajo `creditos/main`)
```jsonc
"cuentas": { "<id>": {
  "nombre": "Bancolombia ahorros",       // cómo se ve en listas
  "tipo": "banco" | "efectivo",
  "detalle": "Cta. ahorros ****1234" ,   // banco: entidad/nº; efectivo: dónde se guarda ("Caja fuerte casa")
  "saldoInicial": 0, "fechaSaldoInicial": "2026-01-01",
  "principal": false,                    // se propone por defecto al registrar pagos
  "archivada": false, "createdAt": 0 } },
"caja": { "<id>": {                      // operaciones que no son pagos de préstamos
  "tipo": "retiro" | "ingreso" | "traslado",
  "fecha": "2026-03-01", "valor": 500000,
  "cuentaId": "<origen (retiro/traslado) o destino (ingreso)>",
  "cuentaDestinoId": "<solo traslado>",
  "concepto": "Mercado", "createdAt": 0 } },
"movimientos": { "<id>": { …, "cuentaId": "<id>" | null } },   // dónde se recibió el pago; null = sin asignar
"prestamos":   { "<id>": { …, "cuentaId": "<id>" | null } }    // de dónde salió el desembolso; null = no se registra salida
```
- Los saldos **no se guardan**: `js/caja.js` los calcula. Editar o borrar cualquier dato deja el balance consistente.
- Una cuenta con movimientos no se borra: se **archiva** (deja de aparecer en los selectores, sigue en el balance).
  Sin movimientos se puede borrar.

## Cálculo (`js/caja.js`, funciones puras)
Flujos por cuenta (fecha, valor con signo, tipo):
| Origen | Efecto |
|---|---|
| Pago de interés / abono con `cuentaId` | + en esa cuenta (recaudo interés / capital) |
| Préstamo con `cuentaId` | − `capitalInicial` en `fechaDesembolso` (desembolso) |
| `caja` ingreso | + en `cuentaId` |
| `caja` retiro | − en `cuentaId` |
| `caja` traslado | − en `cuentaId`, + en `cuentaDestinoId` (no es recaudo) |

`balanceCaja(datos, desde, hasta)` → por cuenta: `saldoAnterior` (saldoInicial + flujos antes de `desde`, contando el
saldo inicial desde su fecha), `entradas` {interes, capital, ingresos, trasladosEntrada}, `salidas` {desembolsos,
retiros, trasladosSalida}, `saldoFinal`, `flujos[]` del rango. Más `sinAsignar` {interes, capital, n} y `totales`
{interes, capital, recaudado, desembolsos, retiros, saldo}. `desde`/`hasta` null = sin límite.
`periodos(hoy)` da los rangos predefinidos: este mes, mes anterior, este año, todo.

Validaciones: nombre obligatorio y único entre activas; traslado con origen ≠ destino; valores enteros > 0.
Un retiro o traslado que deja saldo negativo **se permite con advertencia** (el saldo inicial puede estar mal).

## UX
- Nueva pestaña **Caja** (Por cobrar · Deudores · Caja · Ajustes).
  - Selector de periodo (chips: Este mes · Mes anterior · Este año · Todo · Rango…).
  - Tarjeta "Recaudado": intereses, capital y total del periodo.
  - Lista de cuentas con icono banco/efectivo, saldo actual y entradas/salidas del periodo. Fila "Sin asignar" si hay pagos sin lugar.
  - Acciones: **Traslado**, **Retiro**, **Ingreso**, **Nueva cuenta**, **Compartir balance**.
  - Detalle de cuenta: flujos del periodo (pagos con deudor, desembolsos, operaciones), editar/archivar.
- Formulario de pago: campo **"Recibido en"** (select con las cuentas activas; por defecto la última usada en ese
  préstamo, si no la principal; opción "Sin asignar"). Formulario de préstamo: **"Sale de"** (opcional).
- Sin cuentas creadas: el pago muestra un enlace "Crear cuenta" en el campo; la pestaña Caja guía a crear la primera.

## Compartir
- `imagenBalance({balance, periodo, config})`: título "Balance de recaudo", periodo, recaudado (interés/capital/total),
  tabla de cuentas con saldo, salidas del periodo y "Sin asignar" si aplica. `textoBalance(...)` para WhatsApp.
- Recibo y estado de cuenta: línea "Recibido en: <cuenta>".
