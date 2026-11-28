// Motor de caja PURO (sin DOM ni Firebase). Ver openspec/changes/agregar-caja-recaudo/design.md.
import { esFechaValida } from "./motor.js";
import { money, fmtFechaCorta, etiquetaCuenta } from "./formato.js";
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

// ---------- utilidades internas ----------
const lista = o => (Array.isArray(o) ? o : Object.entries(o || {}).map(([id, v]) => ({ ...v, id: v?.id ?? id })));
const ent = v => Math.round(+v || 0);
const enRango = (f, desde, hasta) => (!desde || f >= desde) && (!hasta || f <= hasta);
const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const ultimoDia = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();   // m: 1–12
const pad = n => String(n).padStart(2, "0");

const cuentaValida = (datos, id) => !!(id && datos?.cuentas?.[id]);

/** Nombre del deudor (+ " · " + nombre del préstamo si tiene). */
function quien(datos, prestamoId) {
  const p = datos?.prestamos?.[prestamoId];
  const d = p && datos?.deudores?.[p.deudorId];
  const partes = [d?.nombre || "Deudor eliminado"];
  if (p?.nombre) partes.push(p.nombre);
  return partes.join(" · ");
}

/**
 * Todos los flujos de todas las cuentas (sin filtrar por fecha).
 * Cada flujo trae `cuentaId` y `orden` (createdAt) para ordenar.
 */
function todosLosFlujos(datos) {
  const out = [];
  const nombreCuenta = id => etiquetaCuenta(datos?.cuentas?.[id]) || "cuenta eliminada";
  for (const c of lista(datos?.cuentas)) {
    if (ent(c.saldoInicial) !== 0 && c.fechaSaldoInicial) {
      out.push({ cuentaId: c.id, fecha: c.fechaSaldoInicial, valor: ent(c.saldoInicial), tipo: "saldo-inicial",
        descripcion: "Saldo inicial", ref: `cuenta:${c.id}`, orden: -1 });
    }
  }
  for (const m of lista(datos?.movimientos)) {
    if (!cuentaValida(datos, m.cuentaId)) continue;
    const tipo = m.tipo === "capital" ? "capital" : "interes";
    out.push({ cuentaId: m.cuentaId, fecha: m.fecha, valor: ent(m.valor), tipo,
      descripcion: `${tipo === "capital" ? "Abono a capital" : "Interés"} · ${quien(datos, m.prestamoId)}`,
      ref: `mov:${m.id}`, orden: m.createdAt || 0 });
  }
  for (const p of lista(datos?.prestamos)) {
    if (!cuentaValida(datos, p.cuentaId)) continue;
    out.push({ cuentaId: p.cuentaId, fecha: p.fechaDesembolso, valor: -ent(p.capitalInicial), tipo: "desembolso",
      descripcion: `Desembolso · ${quien(datos, p.id)}`, ref: `prestamo:${p.id}`, orden: p.createdAt || 0 });
  }
  for (const o of lista(datos?.caja)) {
    const v = ent(o.valor), ref = `caja:${o.id}`, orden = o.createdAt || 0, con = o.concepto ? ` · ${o.concepto}` : "";
    if (o.tipo === "ingreso") {
      if (cuentaValida(datos, o.cuentaId)) out.push({ cuentaId: o.cuentaId, fecha: o.fecha, valor: v, tipo: "ingreso", descripcion: o.concepto || "Ingreso", ref, orden });
    } else if (o.tipo === "retiro") {
      if (cuentaValida(datos, o.cuentaId)) out.push({ cuentaId: o.cuentaId, fecha: o.fecha, valor: -v, tipo: "retiro", descripcion: o.concepto || "Retiro", ref, orden });
    } else if (o.tipo === "traslado") {
      if (cuentaValida(datos, o.cuentaId)) out.push({ cuentaId: o.cuentaId, fecha: o.fecha, valor: -v, tipo: "traslado-salida",
        descripcion: `Traslado a ${nombreCuenta(o.cuentaDestinoId)}${con}`, ref, orden });
      if (cuentaValida(datos, o.cuentaDestinoId)) out.push({ cuentaId: o.cuentaDestinoId, fecha: o.fecha, valor: v, tipo: "traslado-entrada",
        descripcion: `Traslado desde ${nombreCuenta(o.cuentaId)}${con}`, ref, orden });
    }
  }
  return out;
}

const ordenDesc = (a, b) => b.fecha.localeCompare(a.fecha) || (b.orden || 0) - (a.orden || 0);
const limpio = ({ cuentaId, orden, ...f }) => f;

// ---------- API ----------

/** @param {Datos} datos @param {string|null} desde inclusive @param {string|null} hasta inclusive @returns {Balance} */
export function balanceCaja(datos, desde, hasta) {
  desde = desde || null; hasta = hasta || null;
  const flujos = todosLosFlujos(datos);
  const porCuenta = new Map();
  for (const f of flujos) { if (!porCuenta.has(f.cuentaId)) porCuenta.set(f.cuentaId, []); porCuenta.get(f.cuentaId).push(f); }

  const cuentas = [];
  for (const c of lista(datos?.cuentas)) {
    const fs = (porCuenta.get(c.id) || []).filter(f => !hasta || f.fecha <= hasta);
    const antes = fs.filter(f => desde && f.fecha < desde);
    const rango = fs.filter(f => enRango(f.fecha, desde, hasta));
    const saldoAnterior = antes.reduce((s, f) => s + f.valor, 0);
    const entradas = { interes: 0, capital: 0, ingresos: 0, trasladosEntrada: 0 };
    const salidas = { desembolsos: 0, retiros: 0, trasladosSalida: 0 };
    let saldoInicialEnRango = 0;
    for (const f of rango) {
      if (f.tipo === "interes") entradas.interes += f.valor;
      else if (f.tipo === "capital") entradas.capital += f.valor;
      else if (f.tipo === "ingreso") entradas.ingresos += f.valor;
      else if (f.tipo === "traslado-entrada") entradas.trasladosEntrada += f.valor;
      else if (f.tipo === "desembolso") salidas.desembolsos -= f.valor;
      else if (f.tipo === "retiro") salidas.retiros -= f.valor;
      else if (f.tipo === "traslado-salida") salidas.trasladosSalida -= f.valor;
      else if (f.tipo === "saldo-inicial") saldoInicialEnRango += f.valor;
    }
    const saldoFinal = saldoAnterior + saldoInicialEnRango
      + entradas.interes + entradas.capital + entradas.ingresos + entradas.trasladosEntrada
      - salidas.desembolsos - salidas.retiros - salidas.trasladosSalida;
    if (c.archivada && !rango.length && saldoFinal === 0) continue;
    cuentas.push({ cuenta: c, saldoAnterior, entradas, salidas, saldoFinal, flujos: rango.sort(ordenDesc).map(limpio) });
  }
  // Archivadas al final; entre las activas, la principal primero.
  cuentas.sort((a, b) => (!!a.cuenta.archivada - !!b.cuenta.archivada)
    || (!!b.cuenta.principal - !!a.cuenta.principal)
    || etiquetaCuenta(a.cuenta).localeCompare(etiquetaCuenta(b.cuenta), "es"));

  const sinAsignar = { interes: 0, capital: 0, n: 0, movimientos: [] };
  let interes = 0, capital = 0;
  for (const m of lista(datos?.movimientos)) {
    if (!enRango(m.fecha, desde, hasta)) continue;
    const v = ent(m.valor), esCap = m.tipo === "capital";
    if (esCap) capital += v; else interes += v;
    if (!cuentaValida(datos, m.cuentaId)) {
      if (esCap) sinAsignar.capital += v; else sinAsignar.interes += v;
      sinAsignar.n++; sinAsignar.movimientos.push(m);
    }
  }
  sinAsignar.movimientos.sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || 0) - (a.createdAt || 0));

  const sum = (k1, k2) => cuentas.reduce((s, c) => s + c[k1][k2], 0);
  const totales = { interes, capital, recaudado: interes + capital,
    desembolsos: sum("salidas", "desembolsos"), retiros: sum("salidas", "retiros"), ingresos: sum("entradas", "ingresos"),
    saldo: cuentas.reduce((s, c) => s + c.saldoFinal, 0) };
  return { desde, hasta, cuentas, sinAsignar, totales };
}

/** Saldo de una cuenta a una fecha (inclusive). */
export function saldoCuenta(datos, cuentaId, fecha) {
  return todosLosFlujos(datos).filter(f => f.cuentaId === cuentaId && (!fecha || f.fecha <= fecha)).reduce((s, f) => s + f.valor, 0);
}

/** Rangos predefinidos. @returns {{id:"mes"|"mes-anterior"|"anio"|"todo", etiqueta:string, desde:string|null, hasta:string|null}[]} */
export function periodosPredefinidos(hoy) {
  const [y, m] = hoy.split("-").map(Number);
  const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
  return [
    { id: "mes", etiqueta: "Este mes", desde: `${y}-${pad(m)}-01`, hasta: `${y}-${pad(m)}-${pad(ultimoDia(y, m))}` },
    { id: "mes-anterior", etiqueta: "Mes anterior", desde: `${py}-${pad(pm)}-01`, hasta: `${py}-${pad(pm)}-${pad(ultimoDia(py, pm))}` },
    { id: "anio", etiqueta: "Este año", desde: `${y}-01-01`, hasta: `${y}-12-31` },
    { id: "todo", etiqueta: "Todo", desde: null, hasta: null },
  ];
}

/** "Marzo 2026", "1 mar – 20 mar 2026", "Todo el historial" */
export function etiquetaPeriodo(desde, hasta) {
  if (!desde && !hasta) return "Todo el historial";
  if (!hasta) return `Desde el ${fmtFechaCorta(desde)}`;
  if (!desde) return `Hasta el ${fmtFechaCorta(hasta)}`;
  const [y1, m1, d1] = desde.split("-").map(Number), [y2, m2, d2] = hasta.split("-").map(Number);
  if (y1 === y2 && m1 === m2 && d1 === 1 && d2 === ultimoDia(y2, m2)) return `${MESES[m1 - 1]} ${y1}`;
  if (y1 === y2 && m1 === 1 && d1 === 1 && m2 === 12 && d2 === 31) return `Año ${y1}`;
  if (desde === hasta) return fmtFechaCorta(desde);
  if (y1 === y2) return `${fmtFechaCorta(desde).replace(/ \d{4}$/, "")} – ${fmtFechaCorta(hasta)}`;
  return `${fmtFechaCorta(desde)} – ${fmtFechaCorta(hasta)}`;
}

/** @returns {Object<string,string>} errores por campo. Nombre obligatorio y único entre cuentas activas (sin distinguir mayúsculas). */
export function validarCuenta(cuenta, cuentas) {
  const e = {}, c = cuenta || {};
  const nombre = String(c.nombre || "").trim();
  if (!nombre) e.nombre = c.tipo === "banco" ? "Escribe el banco o entidad." : "Escribe el nombre de la cuenta.";
  else {
    // Puede haber varias cuentas del mismo banco: lo que no se puede repetir es banco + número/alias.
    const norm = s => String(s || "").trim().toLocaleLowerCase("es").replace(/\s+/g, " ");
    const dup = lista(cuentas).some(o => o.id !== c.id && !o.archivada && norm(o.nombre) === norm(nombre) && norm(o.detalle) === norm(c.detalle));
    if (dup) e.detalle = c.detalle?.trim()
      ? "Ya hay una cuenta activa con ese banco y ese número o alias."
      : "Ya hay una cuenta activa con ese nombre. Escribe el número o alias para diferenciarla.";
  }
  if (c.tipo !== "banco" && c.tipo !== "efectivo") e.tipo = "Elige si es banco o efectivo.";
  const si = c.saldoInicial ?? 0;
  if (!Number.isInteger(si) || si < 0) e.saldoInicial = "El saldo inicial debe ser un número entero (0 o más).";
  if (!esFechaValida(c.fechaSaldoInicial)) e.fechaSaldoInicial = "La fecha del saldo inicial no es válida.";
  return e;
}

/** @returns {{errores:Object<string,string>, advertencia:string|null}} advertencia si deja saldo negativo en el origen. */
export function validarOperacion(op, datos) {
  const e = {}, o = op || {};
  if (!["retiro", "ingreso", "traslado"].includes(o.tipo)) e.tipo = "Tipo de operación no válido.";
  if (!esFechaValida(o.fecha)) e.fecha = "La fecha no es válida.";
  if (!Number.isInteger(o.valor) || o.valor <= 0) e.valor = "El valor debe ser un número entero mayor que 0.";
  if (!cuentaValida(datos, o.cuentaId)) e.cuentaId = o.tipo === "ingreso" ? "Elige la cuenta donde entra el dinero." : "Elige la cuenta de donde sale el dinero.";
  if (o.tipo === "traslado") {
    if (!cuentaValida(datos, o.cuentaDestinoId)) e.cuentaDestinoId = "Elige la cuenta de destino.";
    else if (o.cuentaDestinoId === o.cuentaId) e.cuentaDestinoId = "El destino debe ser una cuenta distinta del origen.";
  }
  let advertencia = null;
  if (!Object.keys(e).length && (o.tipo === "retiro" || o.tipo === "traslado")) {
    // Saldo del origen a esa fecha sin contar esta operación (si se está editando).
    const sinEsta = { ...datos, caja: Object.fromEntries(lista(datos?.caja).filter(x => x.id !== o.id).map(x => [x.id, x])) };
    // Se revisa el día de la operación y cada fecha posterior con flujos en esa cuenta: una salida hoy puede dejar
    // negativa una salida que ya estaba registrada más adelante.
    const conEsta = { ...sinEsta, caja: { ...sinEsta.caja, __op: { ...o, id: "__op" } } };
    const fechas = [...new Set([o.fecha, ...todosLosFlujos(conEsta).filter(f => f.cuentaId === o.cuentaId && f.fecha > o.fecha).map(f => f.fecha)])].sort();
    for (const f of fechas) {
      const saldo = saldoCuenta(conEsta, o.cuentaId, f);
      if (saldo < 0) { advertencia = `${etiquetaCuenta(datos.cuentas[o.cuentaId])} quedará con saldo negativo (−${money(-saldo)}) el ${fmtFechaCorta(f)}.`; break; }
    }
  }
  return { errores: e, advertencia };
}

/** ¿La cuenta tiene pagos, préstamos u operaciones? (si no, se puede borrar; si sí, solo archivar) */
export function cuentaEnUso(datos, cuentaId) {
  return lista(datos?.movimientos).some(m => m.cuentaId === cuentaId)
    || lista(datos?.prestamos).some(p => p.cuentaId === cuentaId)
    || lista(datos?.caja).some(o => o.cuentaId === cuentaId || o.cuentaDestinoId === cuentaId);
}

/** Cuenta por defecto para un pago nuevo: la del último pago de ese préstamo (si sigue activa), si no la principal, si no null. */
export function cuentaPorDefecto(datos, prestamoId) {
  const activa = id => { const c = datos?.cuentas?.[id]; return !!(c && !c.archivada); };
  const pagos = lista(datos?.movimientos).filter(m => m.prestamoId === prestamoId && m.cuentaId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || 0) - (a.createdAt || 0));
  if (pagos.length && activa(pagos[0].cuentaId)) return pagos[0].cuentaId;
  const principal = lista(datos?.cuentas).find(c => c.principal && !c.archivada);
  return principal ? principal.id : null;
}

