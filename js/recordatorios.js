// Panel "Por cobrar" y mensajes de WhatsApp. Implementación: subagente "compartir".
/**
 * @typedef {Object} Cobro
 * @property {string} prestamoId
 * @property {string} deudorId
 * @property {string} nombre               Nombre del deudor (+ " · " + nombre del préstamo si tiene)
 * @property {string} fecha                Fecha del cobro más antiguo pendiente (o del próximo)
 * @property {number} valor                Vencido: interesPendiente; hoy: interesHoy (+vencido); próximos: cuota
 * @property {number} diasAtraso
 * @property {number} diasParaVencer       Solo próximos
 * @property {import('./tipos.js').EstadoPrestamo} estado
 */
/**
 * @param {import('./tipos.js').Datos} datos @param {string} hoy
 * @returns {{vencido:Cobro[], hoy:Cobro[], proximos:Cobro[], siguiente:{fecha:string, nombre:string}|null,
 *            totales:{capital:number, interesMes:number, vencido:number}, contador:number}}
 *   Excluye préstamos cerrados o pagados. contador = vencido.length + hoy.length. interesMes = Σ cuotaActual.
 */
export function agruparCobros(datos, hoy) { throw new Error("TODO"); }
/** Reemplaza {nombre} {periodo} {valor} {pendiente} {fecha} en la plantilla. */
export function mensajeCobro(plantilla, vars) { throw new Error("TODO"); }
/** https://wa.me/<digitos>?text=... (sin teléfono: https://wa.me/?text=...) */
export function enlaceWhatsApp(telefono, texto) { throw new Error("TODO"); }
/** Variables de la plantilla para un cobro. */
export function varsCobro(cobro, deudor, prestamo) { throw new Error("TODO"); }
/** Opcional: contenido .ics con evento mensual (RRULE FREQ=MONTHLY) para el préstamo. */
export function generarICS(prestamo, deudor) { throw new Error("TODO"); }
