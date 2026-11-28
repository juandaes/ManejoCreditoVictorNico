// Motor de cálculo PURO (sin DOM ni Firebase).
// Contrato: ver js/tipos.js y design.md §3. Todas las funciones reciben `hoy` ("YYYY-MM-DD") explícito.
// Fechas: aritmética en UTC sobre "YYYY-MM-DD" (nunca hora local). Dinero: enteros en pesos.
/** @typedef {import('./tipos.js').Prestamo} Prestamo */
/** @typedef {import('./tipos.js').Movimiento} Movimiento */
import { money } from "./formato.js";

const DIA_MS = 86400000;
const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Máximo de periodos futuros que se simulan para repartir un saldo a favor. */
const MAX_FUTUROS = 240;

/* ---------- fechas ---------- */
const partes = iso => { const m = RE_FECHA.exec(iso || ""); return m ? [+m[1], +m[2], +m[3]] : null; };
const aUTC = iso => { const p = partes(iso); return p ? Date.UTC(p[0], p[1] - 1, p[2]) : NaN; };
const deUTC = ms => new Date(ms).toISOString().slice(0, 10);
const ultimoDia = (y, m1) => new Date(Date.UTC(y, m1, 0)).getUTCDate(); // m1: 1–12
const pad = n => String(n).padStart(2, "0");

/** true si es una fecha "YYYY-MM-DD" real (p. ej. rechaza 2026-02-30). */
export function esFechaValida(iso) {
  const p = partes(iso);
  return !!p && p[1] >= 1 && p[1] <= 12 && p[2] >= 1 && p[2] <= ultimoDia(p[0], p[1]);
}

/** Suma n meses a la fecha de cobro base, usando `diaBase` (1–31) recortado al último día del mes. */
export function sumarMeses(fechaISO, n, diaBase) {
  const [y, m, d] = partes(fechaISO);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12), nm = (total % 12) + 1;
  const dia = Math.min(diaBase || d, ultimoDia(ny, nm));
  return `${ny}-${pad(nm)}-${pad(dia)}`;
}
/** Días de a hasta b (b − a), puede ser negativo. */
export function diasEntre(a, b) { return Math.round((aUTC(b) - aUTC(a)) / DIA_MS); }
/** Suma n días a una fecha. */
export function sumarDias(fechaISO, n) { return deUTC(aUTC(fechaISO) + n * DIA_MS); }

/* ---------- utilidades internas ---------- */
const lista = movs => (Array.isArray(movs) ? movs : Object.values(movs || {})).filter(Boolean);
const delPrestamo = (prestamo, movs) =>
  lista(movs).filter(m => !prestamo?.id || !m.prestamoId || m.prestamoId === prestamo.id);
const ordenar = movs => [...movs].sort((a, b) =>
  a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : (a.createdAt || 0) - (b.createdAt || 0));
/** cuota = round(capital × tasa / 100) con aritmética entera (tasa con hasta 4 decimales). */
/** Cuota de interés para un capital y tasa (%), con la misma aritmética entera del motor. */
export const cuotaDe = (capital, tasa) => Math.round(capital * Math.round((+tasa || 0) * 10000) / 1e6);
const fechaCobro = (prestamo, k) => {
  const base = prestamo.fechaPrimerCobro || prestamo.fechaDesembolso;
  return sumarMeses(base, k, partes(base)[2]);
};

/** Capital vigente en `fecha`: capitalInicial − Σ abonos con fecha ≤ fecha. @param {Movimiento[]} movs del préstamo */
export function capitalEn(prestamo, movs, fecha) {
  let c = Math.round(+prestamo.capitalInicial || 0);
  for (const m of delPrestamo(prestamo, movs)) if (m.tipo === "capital" && m.fecha <= fecha) c -= Math.round(+m.valor || 0);
  return c;
}

/**
 * Núcleo: genera periodos hasta `hoy` y reparte los pagos de interés en orden (FIFO).
 * Con `extender`, sigue creando periodos futuros mientras quede saldo a favor (para recibos).
 */
function calcular(prestamo, movs, hoy, extender = false) {
  const propios = delPrestamo(prestamo, movs);
  const periodos = [];
  const crear = k => {
    const fecha = fechaCobro(prestamo, k);
    const capitalBase = capitalEn(prestamo, propios, fecha);
    if (capitalBase <= 0) return null;
    const cuota = cuotaDe(capitalBase, prestamo.tasaMensual);
    return { k, fecha, fin: sumarDias(fechaCobro(prestamo, k + 1), -1), capitalBase, cuota, aplicado: 0, saldo: cuota, estado: "pendiente", pagos: [] };
  };
  for (let k = 0; ; k++) {
    if (fechaCobro(prestamo, k) > hoy) break;
    const p = crear(k);
    if (!p) break;
    periodos.push(p);
  }
  const nHasta = periodos.length;
  const pagosInteres = ordenar(propios.filter(m => m.tipo === "interes"));
  let i = 0, saldoFavor = 0;
  const pagosSinAplicar = [];
  for (const m of pagosInteres) {
    let resto = Math.round(+m.valor || 0);
    while (resto > 0) {
      while (i < periodos.length && periodos[i].saldo === 0) i++;
      if (i >= periodos.length) {
        if (!extender || periodos.length - nHasta >= MAX_FUTUROS) break;
        const p = crear(periodos.length);
        if (!p) break;
        periodos.push(p);
        continue;
      }
      const per = periodos[i];
      const v = Math.min(resto, per.saldo);
      per.aplicado += v; per.saldo -= v; resto -= v;
      per.pagos.push({ movId: m.id, valor: v });
    }
    if (resto > 0) { saldoFavor += resto; pagosSinAplicar.push({ movId: m.id, valor: resto }); }
  }
  for (const p of periodos) {
    p.estado = p.saldo === 0 ? "pagado" : p.aplicado > 0 ? "parcial" : p.fecha < hoy ? "vencido" : "pendiente";
  }
  return { periodos, nHasta, saldoFavor, pagosSinAplicar, propios };
}

/** @returns {import('./tipos.js').Periodo[]} periodos con fecha ≤ hoy mientras capital > 0 */
export function generarPeriodos(prestamo, movs, hoy) { return calcular(prestamo, movs, hoy).periodos; }

/** @param {{diasAviso?:number}} [opts] @returns {import('./tipos.js').EstadoPrestamo} */
export function estadoPrestamo(prestamo, movs, hoy, opts = {}) {
  const diasAviso = opts.diasAviso ?? 3;
  // Se extiende para saber cuánto del saldo a favor cubre los cobros futuros.
  const { periodos: todos, nHasta, saldoFavor: sobrante, propios } = calcular(prestamo, movs, hoy, true);
  const periodos = todos.slice(0, nHasta);
  const futuros = todos.slice(nHasta);
  const saldoFavor = futuros.reduce((s, p) => s + p.aplicado, 0) + sobrante;
  // Los periodos de hasta hoy se recalculan sin los pagos que se fueron a futuros (no cambia: FIFO llena primero los de hoy).
  const capitalPendiente = capitalEn(prestamo, propios, hoy);
  const cuotaActual = cuotaDe(capitalPendiente, prestamo.tasaMensual);
  let interesVencido = 0, interesHoy = 0, primeraDeuda = null;
  for (const p of periodos) {
    if (p.fecha < hoy) { interesVencido += p.saldo; if (p.saldo > 0 && !primeraDeuda) primeraDeuda = p.fecha; }
    else if (p.fecha === hoy) interesHoy += p.saldo;
  }
  const interesPendiente = interesVencido + interesHoy;
  const diasAtraso = primeraDeuda ? diasEntre(primeraDeuda, hoy) : 0;
  let proximoCobro = null;
  if (capitalPendiente > 0) {
    let k = periodos.length ? periodos[periodos.length - 1].k + 1 : 0;
    while (fechaCobro(prestamo, k) <= hoy) k++;
    const fecha = fechaCobro(prestamo, k);
    const cap = capitalEn(prestamo, propios, fecha);
    if (cap > 0) proximoCobro = { fecha, cuota: cuotaDe(cap, prestamo.tasaMensual) };
  }
  // El próximo cobro ya está cubierto si el saldo a favor alcanza su cuota.
  // porPagar = cuota del próximo cobro menos el saldo a favor que ya se le aplicó.
  if (proximoCobro) proximoCobro.porPagar = futuros.length && futuros[0].fecha === proximoCobro.fecha ? futuros[0].saldo : proximoCobro.cuota;
  const proximoCubierto = proximoCobro && proximoCobro.porPagar === 0;
  let estado = "al-dia";
  if (capitalPendiente <= 0 && interesPendiente === 0) estado = "pagado";
  else if (interesVencido > 0) estado = "en-mora";
  else if (interesHoy > 0) estado = "vence-hoy";
  else if (proximoCobro && !proximoCubierto && diasEntre(hoy, proximoCobro.fecha) <= diasAviso) estado = "vence-pronto";
  return { capitalPendiente, cuotaActual, interesVencido, interesHoy, interesPendiente, saldoFavor, diasAtraso, proximoCobro, estado, periodos };
}

/** Vista previa de un abono. @returns {{capitalAntes:number, capitalDespues:number, cuotaAntes:number, cuotaDespues:number, error:string|null}} */
export function simularAbono(prestamo, movs, valor, fecha) {
  const capitalAntes = capitalEn(prestamo, movs, fecha);
  const v = Math.round(+valor || 0);
  const error = validarMovimiento(prestamo, movs, { tipo: "capital", valor: v, fecha, prestamoId: prestamo.id });
  const capitalDespues = Math.max(0, capitalAntes - v);
  return {
    capitalAntes, capitalDespues,
    cuotaAntes: cuotaDe(capitalAntes, prestamo.tasaMensual),
    cuotaDespues: cuotaDe(capitalDespues, prestamo.tasaMensual),
    error,
  };
}

/** Capital máximo que se puede abonar (excluyendo `excluirId`): el menor entre el capital a `fecha` y el final. */
function maxAbono(prestamo, movs, fecha, excluirId) {
  const otros = delPrestamo(prestamo, movs).filter(m => !excluirId || m.id !== excluirId);
  const total = otros.reduce((s, m) => s + (m.tipo === "capital" ? Math.round(+m.valor || 0) : 0), 0);
  return Math.max(0, Math.min(capitalEn(prestamo, otros, fecha), Math.round(+prestamo.capitalInicial || 0) - total));
}

/** Interés pendiente a `fecha` (vencido + del día − nada a favor). */
const pendienteA = (prestamo, movs, fecha) => calcular(prestamo, movs, fecha).periodos.reduce((s, p) => s + p.saldo, 0);

/** Reparto propuesto de un pago mixto: primero interés pendiente a `fecha`, el resto a capital (tope capital vigente).
 *  Si el abono cae el día de un cobro, baja la cuota de ese día y se recalcula el interés (punto fijo).
 *  @returns {{interes:number, capital:number, sobrante:number}} sobrante > 0 si excede interés + capital */
export function proponerMixto(prestamo, movs, total, fecha, hoy) {
  fecha = fecha || hoy;
  total = Math.max(0, Math.round(+total || 0));
  const propios = delPrestamo(prestamo, movs);
  const tope = maxAbono(prestamo, propios, fecha);
  let interes = Math.min(total, pendienteA(prestamo, propios, fecha));
  let capital = Math.min(total - interes, tope);
  for (let n = 0; n < 10 && capital > 0; n++) {
    const conAbono = [...propios, { id: "__sim", prestamoId: prestamo.id, tipo: "capital", fecha, valor: capital, createdAt: Infinity }];
    const nuevo = Math.min(total, pendienteA(prestamo, conAbono, fecha));
    if (nuevo >= interes) break;
    interes = nuevo;
    capital = Math.min(total - interes, tope);
  }
  return { interes, capital, sobrante: total - interes - capital };
}

/** Valida un movimiento nuevo o editado (si mov.id existe en movs, se reemplaza). @returns {string|null} mensaje de error en español */
export function validarMovimiento(prestamo, movs, mov) {
  if (!mov || (mov.tipo !== "interes" && mov.tipo !== "capital")) return "Elige si el pago es de interés o de capital.";
  if (!Number.isInteger(mov.valor) || mov.valor <= 0) return "El valor debe ser un número entero mayor que 0.";
  if (!esFechaValida(mov.fecha)) return "La fecha no es válida.";
  if (prestamo.fechaDesembolso && mov.fecha < prestamo.fechaDesembolso)
    return "La fecha no puede ser anterior al desembolso del préstamo.";
  if (mov.tipo === "capital") {
    const max = maxAbono(prestamo, movs, mov.fecha, mov.id);
    if (max <= 0) return "El préstamo no tiene capital pendiente.";
    if (mov.valor > max) return `El abono supera el capital pendiente. Puedes abonar máximo ${money(max)}.`;
  }
  return null;
}

/** Valida un préstamo. Si se pasan sus movimientos (al editar), verifica que sigan siendo válidos con los datos nuevos.
 * @returns {Object<string,string>} errores por campo ({} si es válido) */
export function validarPrestamo(prestamo, movs = []) {
  const e = {};
  const p = prestamo || {};
  if (!p.deudorId) e.deudorId = "Elige el deudor.";
  if (!Number.isInteger(p.capitalInicial) || p.capitalInicial <= 0) e.capitalInicial = "El capital debe ser un número entero mayor que 0.";
  const t = typeof p.tasaMensual === "number" ? p.tasaMensual : NaN;
  if (!(t >= 0 && t <= 20)) e.tasaMensual = "La tasa mensual debe estar entre 0 y 20 %.";
  if (!esFechaValida(p.fechaDesembolso)) e.fechaDesembolso = "La fecha de desembolso no es válida.";
  if (p.fechaPrimerCobro != null && p.fechaPrimerCobro !== "") {
    if (!esFechaValida(p.fechaPrimerCobro)) e.fechaPrimerCobro = "La fecha del primer cobro no es válida.";
    else if (esFechaValida(p.fechaDesembolso) && p.fechaPrimerCobro < p.fechaDesembolso)
      e.fechaPrimerCobro = "El primer cobro no puede ser antes del desembolso.";
  }
  const propios = (movs || []).filter(m => !p.id || m.prestamoId === p.id);
  if (propios.length && !e.capitalInicial) {
    const abonos = propios.filter(m => m.tipo === "capital").reduce((s, m) => s + m.valor, 0);
    if (abonos > p.capitalInicial) e.capitalInicial = `Ya hay abonos por ${money(abonos)}; el capital no puede ser menor.`;
  }
  if (propios.length && !e.fechaDesembolso) {
    const primera = propios.map(m => m.fecha).sort()[0];
    if (primera < p.fechaDesembolso) e.fechaDesembolso = `Hay pagos desde el ${primera.split("-").reverse().join("/")}; el desembolso no puede ser posterior.`;
  }
  return e;
}

/** @returns {Object<string,string>} errores por campo */
export function validarDeudor(deudor) {
  const e = {};
  if (!String(deudor?.nombre ?? "").trim()) e.nombre = "Escribe el nombre del deudor.";
  const t = String(deudor?.telefono ?? "").trim();
  if (t) {
    const n = normalizarTelefono(t).replace(/\D/g, "");
    if (n.length < 10 || n.length > 15) e.telefono = "El teléfono no es válido. Ejemplo: 300 123 4567.";
  }
  return e;
}

/** Normaliza teléfono colombiano: "300 123 4567" → "+573001234567"; "" → "". Respeta "+" de otros países. */
export function normalizarTelefono(t) {
  const s = String(t ?? "").trim();
  const dig = s.replace(/\D/g, "");
  if (!dig) return "";
  if (s.startsWith("+")) return "+" + dig;
  if (s.startsWith("00")) return "+" + dig.slice(2);
  if (dig.length === 12 && dig.startsWith("57")) return "+" + dig;
  if (dig.length <= 10) return "+57" + dig;
  return "+" + dig;
}

/** A qué periodos se aplicó un pago de interés (para el recibo). Incluye cobros futuros si el pago fue adelantado.
 *  Si sobra (no hay más cobros), se devuelve una entrada con fecha null. @returns {{fecha:string|null, valor:number}[]} */
export function aplicacionPago(prestamo, movs, movId, hoy) {
  const { periodos, pagosSinAplicar } = calcular(prestamo, movs, hoy, true);
  const out = [];
  for (const p of periodos) for (const x of p.pagos) if (x.movId === movId) out.push({ fecha: p.fecha, valor: x.valor });
  for (const x of pagosSinAplicar) if (x.movId === movId) out.push({ fecha: null, valor: x.valor });
  return out;
}

/** Capital y cuota antes/después de un pago (uno o varios movimientos, p. ej. un pago mixto), para el recibo.
 *  @param {string[]} ids movimientos del pago @returns {{capitalAntes:number, capitalDespues:number, cuotaAntes:number, cuotaDespues:number}} */
export function impactoPago(prestamo, movs, ids, fecha) {
  const set = new Set(ids);
  const sin = movs.filter(m => !set.has(m.id));
  const capitalAntes = capitalEn(prestamo, sin, fecha), capitalDespues = capitalEn(prestamo, movs, fecha);
  return { capitalAntes, capitalDespues, cuotaAntes: cuotaDe(capitalAntes, prestamo.tasaMensual), cuotaDespues: cuotaDe(capitalDespues, prestamo.tasaMensual) };
}

/**
 * Abono el mismo día de un cobro cuyo interés ya se pagó con el valor anterior.
 * Como el interés es anticipado, el abono baja la cuota de ese día (p. ej. de $10 a $9) y lo ya pagado sobra.
 * @param {Movimiento[]} movs  movimientos guardados del préstamo (sin el que se está editando)
 * @param {Movimiento[]} nuevos movimientos que se van a guardar (los nuevos pueden traer id temporal)
 * @returns {null | {fecha:string, cuotaAntes:number, cuotaDespues:number, pagado:number, exceso:number,
 *                   ajustes:{id:string, valorAntes:number, valorNuevo:number}[]}}
 *   ajustes: pagos de interés a reducir (del más reciente al más antiguo) para que lo pagado ese día sea la cuota nueva.
 *   capital: alternativa "sumar el exceso al abono": cuánto subir el abono (extra) y cómo ajustar los pagos de interés para
 *            que abono + interés sigan sumando lo mismo y no quede saldo a favor (el abono mayor vuelve a bajar la cuota).
 */
export function excesoPorAbono(prestamo, movs, nuevos) {
  const abonos = nuevos.filter(m => m.tipo === "capital" && m.valor > 0);
  if (!abonos.length) return null;
  const ids = new Set(nuevos.map(m => m.id).filter(Boolean));
  const resto = movs.filter(m => !ids.has(m.id));
  for (const fecha of [...new Set(abonos.map(m => m.fecha))]) {
    const antesMovs = [...resto, ...nuevos.filter(m => !(m.tipo === "capital" && m.fecha === fecha))];
    const despuesMovs = [...resto, ...nuevos];
    const antes = generarPeriodos(prestamo, antesMovs, fecha).find(p => p.fecha === fecha);
    if (!antes || antes.aplicado <= 0) continue;
    const despues = generarPeriodos(prestamo, despuesMovs, fecha).find(p => p.fecha === fecha);
    const cuotaDespues = despues ? despues.cuota : 0;
    const exceso = antes.aplicado - cuotaDespues;
    if (exceso <= 0) continue;
    const reducir = total => {
      const ajustes = [];
      let falta = total;
      for (const pg of [...antes.pagos].reverse()) {
        if (falta <= 0) break;
        const mov = antesMovs.find(m => m.id === pg.movId);
        const quitar = Math.min(falta, pg.valor);
        ajustes.push({ id: pg.movId, valorAntes: mov.valor, valorNuevo: mov.valor - quitar });
        falta -= quitar;
      }
      return ajustes;
    };
    // Sumar al abono: buscar x (abono total del día) con x + cuota(capital − x) = abonos + pagado.
    const A = abonos.filter(m => m.fecha === fecha).reduce((s, m) => s + m.valor, 0);
    const C0 = antes.capitalBase, T = A + antes.aplicado;
    let x = Math.min(C0, A + exceso);
    for (let i = 0; i < 20; i++) { const nx = Math.min(C0, T - cuotaDe(C0 - x, prestamo.tasaMensual)); if (nx === x) break; x = nx; }
    const interesCap = T - x;
    return { fecha, cuotaAntes: antes.cuota, cuotaDespues, pagado: antes.aplicado, exceso, ajustes: reducir(exceso),
      capital: { extra: x - A, ajustes: reducir(antes.aplicado - interesCap) } };
  }
  return null;
}
