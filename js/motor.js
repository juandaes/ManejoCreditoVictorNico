// Motor de cálculo PURO (sin DOM ni Firebase). Implementación: subagente "motor".
// Contrato: ver js/tipos.js y design.md §3. Todas las funciones reciben `hoy` ("YYYY-MM-DD") explícito.
/** @typedef {import('./tipos.js').Prestamo} Prestamo */
/** @typedef {import('./tipos.js').Movimiento} Movimiento */

/** Suma n meses a la fecha de cobro base, usando `diaBase` (1–31) recortado al último día del mes. */
export function sumarMeses(fechaISO, n, diaBase) { throw new Error("TODO"); }
/** Días de a hasta b (b − a), puede ser negativo. */
export function diasEntre(a, b) { throw new Error("TODO"); }
/** Suma n días a una fecha. */
export function sumarDias(fechaISO, n) { throw new Error("TODO"); }
/** Capital vigente en `fecha`: capitalInicial − Σ abonos con fecha ≤ fecha. @param {Movimiento[]} movs del préstamo */
export function capitalEn(prestamo, movs, fecha) { throw new Error("TODO"); }
/** @returns {import('./tipos.js').Periodo[]} periodos con fecha ≤ hoy mientras capital > 0 */
export function generarPeriodos(prestamo, movs, hoy) { throw new Error("TODO"); }
/** @param {{diasAviso?:number}} [opts] @returns {import('./tipos.js').EstadoPrestamo} */
export function estadoPrestamo(prestamo, movs, hoy, opts) { throw new Error("TODO"); }
/** Vista previa de un abono. @returns {{capitalAntes:number, capitalDespues:number, cuotaAntes:number, cuotaDespues:number, error:string|null}} */
export function simularAbono(prestamo, movs, valor, fecha) { throw new Error("TODO"); }
/** Reparto propuesto de un pago mixto: primero interés pendiente a `fecha`, el resto a capital (tope capital vigente).
 *  @returns {{interes:number, capital:number, sobrante:number}} sobrante > 0 si excede interés + capital */
export function proponerMixto(prestamo, movs, total, fecha, hoy) { throw new Error("TODO"); }
/** Valida un movimiento nuevo o editado (si mov.id existe en movs, se reemplaza). @returns {string|null} mensaje de error en español */
export function validarMovimiento(prestamo, movs, mov) { throw new Error("TODO"); }
/** @returns {Object<string,string>} errores por campo ({} si es válido) */
export function validarPrestamo(prestamo) { throw new Error("TODO"); }
/** @returns {Object<string,string>} errores por campo */
export function validarDeudor(deudor) { throw new Error("TODO"); }
/** Normaliza teléfono colombiano: "300 123 4567" → "+573001234567"; "" → "". Respeta "+" de otros países. */
export function normalizarTelefono(t) { throw new Error("TODO"); }
/** A qué periodos se aplicó un pago de interés (para el recibo). @returns {{fecha:string, valor:number}[]} */
export function aplicacionPago(prestamo, movs, movId, hoy) { throw new Error("TODO"); }
