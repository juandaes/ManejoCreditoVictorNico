// Imágenes para compartir (canvas) + navigator.share. Implementación: subagente "compartir".
/**
 * @param {{deudor, prestamo, estado: import('./tipos.js').EstadoPrestamo, config, hoy:string}} d
 * @returns {Promise<Blob>} PNG 1080 px de ancho, tema claro
 */
export async function imagenEstadoCuenta(d) { throw new Error("TODO"); }
/**
 * @param {{deudor, prestamo, movimientos: import('./tipos.js').Movimiento[], aplicacion:{fecha:string,valor:number}[],
 *          capitalAntes:number, capitalDespues:number, cuotaAntes:number, cuotaDespues:number, config}} d
 * @returns {Promise<Blob>}
 */
export async function imagenRecibo(d) { throw new Error("TODO"); }
/** Comparte con navigator.share({files}) o descarga + abre wa.me con el texto. */
export async function compartirImagen(blob, { texto, nombreArchivo, telefono }) { throw new Error("TODO"); }
/** Texto resumen del estado de cuenta (para acompañar la imagen). */
export function textoEstadoCuenta(d) { throw new Error("TODO"); }
