// Persistencia. Implementación: subagente "datos".
// Dos backends con la misma interfaz: Firebase (por defecto) y memoria (?demo, carga js/demo.js).
// Ruta Firebase: creditos/main. Config de Firebase = la de ControlDeCargas (proyecto cuentas-compartidas-c8e5e).
/** @typedef {import('./tipos.js').Datos} Datos */

/**
 * Conecta y se suscribe. Llama a onDatos con el estado completo cada vez que algo cambia.
 * @param {{demo?:boolean, onDatos:(d:Datos)=>void, onError:(e:{code?:string,message:string,tipo:"conexion"|"reglas"})=>void, onConexion:(online:boolean)=>void}} opts
 * @returns {Promise<void>}
 */
export async function conectar(opts) { throw new Error("TODO"); }
/** Crea (sin id) o actualiza (con id). @returns {Promise<string>} id */
export async function guardarDeudor(deudor) { throw new Error("TODO"); }
/** Borra deudor + sus préstamos + movimientos en una sola update(). @returns {Promise<Object>} snapshot para deshacer */
export async function eliminarDeudor(id) { throw new Error("TODO"); }
export async function guardarPrestamo(prestamo) { throw new Error("TODO"); }
/** Borra préstamo + movimientos. @returns {Promise<Object>} snapshot */
export async function eliminarPrestamo(id) { throw new Error("TODO"); }
/** Guarda 1 o 2 movimientos (pago mixto: se asigna un grupoId común si son 2 nuevos). @param {Movimiento[]} movs @returns {Promise<string[]>} ids */
export async function guardarMovimientos(movs) { throw new Error("TODO"); }
/** @returns {Promise<Object>} snapshot */
export async function eliminarMovimiento(id) { throw new Error("TODO"); }
/** Restaura un snapshot devuelto por eliminar* (deshacer). */
export async function restaurar(snapshot) { throw new Error("TODO"); }
export async function guardarConfig(config) { throw new Error("TODO"); }
