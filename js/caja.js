// Motor de caja PURO (sin DOM ni Firebase). Implementación: subagente "caja". Ver openspec/changes/agregar-caja-recaudo/design.md.
/** @typedef {import('./tipos.js').Datos} Datos */

/**
 * @typedef {Object} Flujo
 * @property {string} fecha
 * @property {number} valor                Con signo: + entra, − sale
 * @property {"interes"|"capital"|"desembolso"|"ingreso"|"retiro"|"traslado-entrada"|"traslado-salida"|"saldo-inicial"} tipo
 * @property {string} descripcion          "Interés · Victor", "Desembolso · Nico · Moto", "Traslado desde Efectivo casa", concepto…
 * @property {string} ref                  "mov:<id>" | "prestamo:<id>" | "caja:<id>" | "cuenta:<id>"
 *
 * @typedef {Object} BalanceCuenta
 * @property {import('./tipos.js').Cuenta} cuenta
 * @property {number} saldoAnterior        Saldo al inicio del rango (incluye saldo inicial si su fecha < desde)
 * @property {{interes:number, capital:number, ingresos:number, trasladosEntrada:number}} entradas
 * @property {{desembolsos:number, retiros:number, trasladosSalida:number}} salidas      (valores positivos)
 * @property {number} saldoFinal           saldoAnterior + Σ entradas − Σ salidas (+ saldo inicial si su fecha cae en el rango)
 * @property {Flujo[]} flujos              Del rango, ordenados por fecha desc
 *
 * @typedef {Object} Balance
 * @property {string|null} desde
 * @property {string|null} hasta
 * @property {BalanceCuenta[]} cuentas     Activas + archivadas con flujos o saldo ≠ 0; principal primero, luego por nombre
 * @property {{interes:number, capital:number, n:number, movimientos:import('./tipos.js').Movimiento[]}} sinAsignar   Del rango
 * @property {{interes:number, capital:number, recaudado:number, desembolsos:number, retiros:number, ingresos:number, saldo:number}} totales
 *           interes/capital/recaudado incluyen sin asignar; saldo = Σ saldoFinal de cuentas
 */

/** @param {Datos} datos @param {string|null} desde inclusive @param {string|null} hasta inclusive @returns {Balance} */
export function balanceCaja(datos, desde, hasta) { throw new Error("TODO"); }
/** Saldo de una cuenta a una fecha (inclusive). */
export function saldoCuenta(datos, cuentaId, fecha) { throw new Error("TODO"); }
/** Rangos predefinidos. @returns {{id:"mes"|"mes-anterior"|"anio"|"todo", etiqueta:string, desde:string|null, hasta:string|null}[]} */
export function periodosPredefinidos(hoy) { throw new Error("TODO"); }
/** "Marzo 2026", "1 mar – 20 mar 2026", "Todo el historial" */
export function etiquetaPeriodo(desde, hasta) { throw new Error("TODO"); }
/** @returns {Object<string,string>} errores por campo. Nombre obligatorio y único entre cuentas activas (sin distinguir mayúsculas). */
export function validarCuenta(cuenta, cuentas) { throw new Error("TODO"); }
/** @returns {{errores:Object<string,string>, advertencia:string|null}} advertencia si deja saldo negativo en el origen. */
export function validarOperacion(op, datos) { throw new Error("TODO"); }
/** ¿La cuenta tiene pagos, préstamos u operaciones? (si no, se puede borrar; si sí, solo archivar) */
export function cuentaEnUso(datos, cuentaId) { throw new Error("TODO"); }
/** Cuenta por defecto para un pago nuevo: la del último pago de ese préstamo (si sigue activa), si no la principal, si no null. */
export function cuentaPorDefecto(datos, prestamoId) { throw new Error("TODO"); }
