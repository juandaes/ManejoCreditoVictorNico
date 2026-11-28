// Imágenes para compartir (canvas) + navigator.share. Ver specs/compartir y design.md §5.
// Las imágenes salen en tema claro, 1080 px de ancho y alto según el contenido, para verse bien en WhatsApp.
import { money, fmtFecha, fmtFechaCorta, fmtTasa, etiquetaCuenta } from "./formato.js";
import { enlaceWhatsApp } from "./recordatorios.js";

const W = 1080, PAD = 72;
const C = {
  bg: "#F2F2F7", card: "#FFFFFF", label: "#000000", sec: "#6C6C70", sep: "rgba(60,60,67,.18)",
  accent: "#1A7F45", accentTint: "#E3F1E9", pending: "#B25000", pendingTint: "#FFF1E5",
  danger: "#C4281C", dangerTint: "#FBE6E4", onAccent: "#FFFFFF",
};
const SANS = 'system-ui, -apple-system, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const ROUNDED = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const f = (size, weight = 400, fam = SANS) => `${weight} ${size}px ${fam}`;

const ESTADO_PRESTAMO = {
  "al-dia": ["Al día", C.accent, C.accentTint],
  "vence-pronto": ["Vence pronto", C.pending, C.pendingTint],
  "vence-hoy": ["Vence hoy", C.pending, C.pendingTint],
  "en-mora": ["En mora", C.danger, C.dangerTint],
  "pagado": ["Pagado", C.accent, C.accentTint],
};
const ESTADO_PERIODO = {
  pagado: ["Pagado", C.accent],
  parcial: ["Parcial", C.pending],
  pendiente: ["Pendiente", C.pending],
  vencido: ["Vencido", C.danger],
};

/* ---------- utilidades de canvas ---------- */
function crearCanvas(h) {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas"); c.width = W; c.height = h; return c;
  }
  return new OffscreenCanvas(W, h);
}
function aBlob(c) {
  if (c.convertToBlob) return c.convertToBlob({ type: "image/png" });
  return new Promise((ok, err) => c.toBlob(b => (b ? ok(b) : err(new Error("No se pudo generar la imagen"))), "image/png"));
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function texto(ctx, t, x, y, { font, color = C.label, align = "left", max } = {}) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic";
  let s = String(t ?? "");
  if (max && ctx.measureText(s).width > max) {
    while (s.length > 1 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
    s += "…";
  }
  ctx.fillText(s, x, y);
}
function chip(ctx, t, x, y, color, tint, { size = 30, align = "left" } = {}) {
  ctx.font = f(size, 600); const w = ctx.measureText(t).width + size * 1.2, h = size * 1.7;
  const x0 = align === "right" ? x - w : x;
  ctx.fillStyle = tint; rrect(ctx, x0, y, w, h, h / 2); ctx.fill();
  texto(ctx, t, x0 + w / 2, y + h * 0.66, { font: f(size, 600), color, align: "center" });
  return w;
}
function linea(ctx, x1, y, x2) { ctx.fillStyle = C.sep; ctx.fillRect(x1, y, x2 - x1, 2); }
function check(ctx, cx, cy, r) {
  ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.onAccent; ctx.lineWidth = r * 0.18; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(cx - r * 0.42, cy + r * 0.02); ctx.lineTo(cx - r * 0.1, cy + r * 0.34); ctx.lineTo(cx + r * 0.44, cy - r * 0.3); ctx.stroke();
}
/** Pinta fondo + encabezado verde. Devuelve la y donde sigue el contenido. */
function encabezado(ctx, h, titulo, sub, derecha) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, h);
  ctx.fillStyle = C.accent; ctx.fillRect(0, 0, W, 248);
  texto(ctx, titulo, PAD, 112, { font: f(60, 700, ROUNDED), color: C.onAccent });
  texto(ctx, sub, PAD, 176, { font: f(36, 500), color: "rgba(255,255,255,.88)", max: W - PAD * 2 - 280 });
  if (derecha) texto(ctx, derecha, W - PAD, 176, { font: f(32, 500), color: "rgba(255,255,255,.88)", align: "right" });
  return 248;
}
function pie(ctx, y, t) { texto(ctx, t, W / 2, y, { font: f(28), color: C.sec, align: "center", max: W - PAD * 2 }); }
/** Tarjeta blanca de la altura h. */
function tarjeta(ctx, y, h) { ctx.fillStyle = C.card; rrect(ctx, PAD - 24, y, W - (PAD - 24) * 2, h, 36); ctx.fill(); }

/** Nombres de las cuentas (sin repetir) de una lista de movimientos; "" si ninguno tiene cuenta conocida. */
const cuentasDe = (movs, cuentas) => [...new Set((movs || []).map(m => m.cuentaId && etiquetaCuenta(cuentas?.[m.cuentaId])).filter(Boolean))].join(" · ");
const nombreDeudor = (deudor, prestamo) => (deudor?.nombre || "") + (prestamo?.nombre ? " · " + prestamo.nombre : "");

/* ---------- estado de cuenta ---------- */
const MAX_PERIODOS = 8;

/**
 * @param {{deudor, prestamo, estado: import('./tipos.js').EstadoPrestamo, config, hoy:string,
 *          cuentas?: Object<string, import('./tipos.js').Cuenta>, movimientos?: import('./tipos.js').Movimiento[]}} d
 *   Con `cuentas` y `movimientos` muestra dónde se recibió el último pago.
 * @returns {Promise<Blob>} PNG 1080 px de ancho, tema claro
 */
export async function imagenEstadoCuenta(d) {
  const { deudor, prestamo, estado, config = {}, hoy, cuentas, movimientos = [] } = d;
  const ultimo = [...movimientos].filter(m => !prestamo?.id || m.prestamoId === prestamo.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || 0) - (a.createdAt || 0))[0];
  const ultimoEn = ultimo ? cuentasDe([ultimo], cuentas) : "";
  const periodos = (estado.periodos || []).slice(-MAX_PERIODOS).reverse();
  const ocultos = (estado.periodos || []).length - periodos.length;
  const filaH = 96;
  const tablaH = 100 + Math.max(periodos.length, 1) * filaH + (ocultos > 0 ? 60 : 0) + 24;
  const h = 248 + 40 + 330 + 32 + 400 + 32 + tablaH + 32 + 200 + 120 + (ultimoEn ? 70 : 0);
  const c = crearCanvas(h), ctx = c.getContext("2d");

  let y = encabezado(ctx, h, "Estado de cuenta", nombreDeudor(deudor, prestamo), `Corte ${fmtFechaCorta(hoy)}`) + 40;

  // Capital pendiente + estado
  tarjeta(ctx, y, 330);
  texto(ctx, "Capital pendiente", PAD + 24, y + 76, { font: f(34, 500), color: C.sec });
  const [et, ec, etint] = ESTADO_PRESTAMO[estado.estado] || ESTADO_PRESTAMO["al-dia"];
  chip(ctx, et, W - PAD - 24, y + 36, ec, etint, { align: "right" });
  texto(ctx, money(estado.capitalPendiente), PAD + 24, y + 196, { font: f(104, 700, ROUNDED) });
  texto(ctx, `Prestado: ${money(prestamo.capitalInicial)} el ${fmtFecha(prestamo.fechaDesembolso)}`, PAD + 24, y + 270, { font: f(32), color: C.sec });
  y += 330 + 32;

  // Cuadrícula 2×2
  tarjeta(ctx, y, 400);
  const colW = (W - PAD * 2 - 48) / 2;
  const celdas = [
    ["Tasa mensual", fmtTasa(prestamo.tasaMensual), C.label],
    ["Cuota mensual", money(estado.cuotaActual), C.label],
    ["Próximo cobro", estado.proximoCobro ? fmtFechaCorta(estado.proximoCobro.fecha) : "—", C.label],
    ["Interés pendiente", money(estado.interesPendiente), estado.interesVencido > 0 ? C.danger : estado.interesPendiente > 0 ? C.pending : C.accent],
  ];
  celdas.forEach(([lab, val, col], i) => {
    const cx = PAD + 24 + (i % 2) * (colW + 24), cy = y + (i < 2 ? 0 : 200);
    texto(ctx, lab, cx, cy + 74, { font: f(30, 500), color: C.sec });
    texto(ctx, val, cx, cy + 148, { font: f(52, 700, ROUNDED), color: col, max: colW - 24 });
  });
  linea(ctx, PAD + 24, y + 200, W - PAD - 24);
  ctx.fillStyle = C.sep; ctx.fillRect(W / 2 - 1, y + 32, 2, 336);
  y += 400 + 32;

  // Periodos
  tarjeta(ctx, y, tablaH);
  texto(ctx, "Cobros de interés", PAD + 24, y + 70, { font: f(36, 700) });
  if (ocultos > 0) texto(ctx, `Últimos ${periodos.length}`, W - PAD - 24, y + 70, { font: f(28), color: C.sec, align: "right" });
  let ry = y + 100;
  if (!periodos.length) {
    texto(ctx, "Aún no hay cobros", PAD + 24, ry + 62, { font: f(32), color: C.sec });
  }
  periodos.forEach((p, i) => {
    if (i > 0) linea(ctx, PAD + 24, ry, W - PAD - 24);
    const vencido = p.saldo > 0 && p.fecha < hoy;
    const [pt, pc] = p.estado === "parcial" && vencido ? ["Parcial · vencido", C.danger] : (ESTADO_PERIODO[p.estado] || ["", C.sec]);
    texto(ctx, fmtFechaCorta(p.fecha), PAD + 24, ry + 52, { font: f(34, 600) });
    texto(ctx, `Sobre ${money(p.capitalBase)}`, PAD + 24, ry + 84, { font: f(26), color: C.sec });
    texto(ctx, money(p.cuota), W / 2 + 40, ry + 58, { font: f(34, 600, ROUNDED), align: "right" });
    texto(ctx, pt, W - PAD - 24, ry + 52, { font: f(30, 600), color: pc, align: "right" });
    if (p.saldo > 0 && p.aplicado > 0) texto(ctx, `Falta ${money(p.saldo)}`, W - PAD - 24, ry + 84, { font: f(26), color: C.sec, align: "right" });
    ry += filaH;
  });
  if (ocultos > 0) texto(ctx, `+ ${ocultos} cobros anteriores`, PAD + 24, ry + 40, { font: f(26), color: C.sec });
  y += tablaH + 32;

  // Total
  const mora = estado.interesVencido > 0;
  ctx.fillStyle = estado.interesPendiente > 0 ? (mora ? C.dangerTint : C.pendingTint) : C.accentTint;
  rrect(ctx, PAD - 24, y, W - (PAD - 24) * 2, 200, 36); ctx.fill();
  const totCol = estado.interesPendiente > 0 ? (mora ? C.danger : C.pending) : C.accent;
  texto(ctx, estado.interesPendiente > 0 ? "Interés por pagar hoy" : "Intereses al día", PAD + 24, y + 80, { font: f(34, 600), color: totCol });
  let sub = mora ? `${estado.diasAtraso} días de atraso` : estado.proximoCobro ? `Próximo: ${money(estado.proximoCobro.porPagar)} el ${fmtFechaCorta(estado.proximoCobro.fecha)}` : "";
  if (estado.saldoFavor > 0) sub = `Saldo a favor: ${money(estado.saldoFavor)}`;
  texto(ctx, sub, PAD + 24, y + 140, { font: f(30), color: C.sec });
  texto(ctx, money(estado.interesPendiente), W - PAD - 24, y + 124, { font: f(64, 700, ROUNDED), color: totCol, align: "right" });
  y += 200;
  if (ultimoEn) { texto(ctx, `Último pago (${fmtFechaCorta(ultimo.fecha)}) recibido en: ${ultimoEn}`, PAD, y + 64, { font: f(30), color: C.sec, max: W - PAD * 2 }); y += 70; }

  pie(ctx, y + 76, [config.prestamista && `Prestamista: ${config.prestamista}`, `Generado el ${fmtFecha(hoy)}`].filter(Boolean).join(" · "));
  return aBlob(c);
}

/* ---------- recibo ---------- */

/**
 * @param {{deudor, prestamo, movimientos: import('./tipos.js').Movimiento[], aplicacion:{fecha:string,valor:number}[],
 *          capitalAntes:number, capitalDespues:number, cuotaAntes:number, cuotaDespues:number, config,
 *          cuentas?: Object<string, import('./tipos.js').Cuenta>}} d   Con `cuentas` muestra "Recibido en: <nombre>".
 * @returns {Promise<Blob>}
 */
export async function imagenRecibo(d) {
  const { deudor, prestamo, movimientos = [], aplicacion = [], capitalAntes, capitalDespues, cuotaAntes, cuotaDespues, config = {}, cuentas } = d;
  const recibidoEn = cuentasDe(movimientos, cuentas);
  const intereses = movimientos.filter(m => m.tipo === "interes");
  const abonos = movimientos.filter(m => m.tipo === "capital");
  const totInteres = intereses.reduce((s, m) => s + m.valor, 0);
  const totCapital = abonos.reduce((s, m) => s + m.valor, 0);
  const total = totInteres + totCapital;
  const fecha = movimientos[0]?.fecha || "";
  const refs = [...new Set(movimientos.map(m => m.referencia).filter(Boolean))].join(" · ");
  const notas = [...new Set(movimientos.map(m => m.nota).filter(Boolean))].join(" · ");
  const aplicadoSinPeriodo = Math.max(0, totInteres - aplicacion.reduce((s, a) => s + a.valor, 0));

  const filaH = 72;
  const detalleFilas = (totInteres ? 1 + aplicacion.length + (aplicadoSinPeriodo ? 1 : 0) : 0) + (totCapital ? 1 : 0);
  const detalleH = 100 + detalleFilas * filaH + 20;
  const capH = totCapital ? 320 : 170;
  const extraH = (recibidoEn ? 80 : 0) + (refs ? 80 : 0) + (notas ? 80 : 0);
  const h = 248 + 40 + 330 + 32 + detalleH + 32 + capH + 32 + extraH + 120;
  const c = crearCanvas(h), ctx = c.getContext("2d");

  let y = encabezado(ctx, h, "Recibo de pago", nombreDeudor(deudor, prestamo), fmtFechaCorta(fecha)) + 40;

  // Total recibido
  tarjeta(ctx, y, 330);
  check(ctx, W / 2, y + 92, 52);
  texto(ctx, "Pago recibido", W / 2, y + 190, { font: f(34, 500), color: C.sec, align: "center" });
  texto(ctx, money(total), W / 2, y + 286, { font: f(96, 700, ROUNDED), align: "center" });
  y += 330 + 32;

  // Detalle
  tarjeta(ctx, y, detalleH);
  texto(ctx, "Cómo se aplicó", PAD + 24, y + 70, { font: f(36, 700) });
  let ry = y + 100;
  const fila = (lab, val, { sub = false, color = C.label } = {}) => {
    texto(ctx, lab, PAD + 24 + (sub ? 36 : 0), ry + 48, { font: f(sub ? 30 : 34, sub ? 400 : 600), color: sub ? C.sec : C.label, max: W - PAD * 2 - 340 });
    texto(ctx, money(val), W - PAD - 24, ry + 48, { font: f(sub ? 30 : 34, sub ? 500 : 700, ROUNDED), color: sub ? C.sec : color, align: "right" });
    ry += filaH;
  };
  if (totInteres) {
    fila("Intereses", totInteres);
    aplicacion.forEach(a => fila(`Cobro del ${fmtFechaCorta(a.fecha)}`, a.valor, { sub: true }));
    if (aplicadoSinPeriodo) fila("Saldo a favor (próximos cobros)", aplicadoSinPeriodo, { sub: true });
  }
  if (totCapital) {
    if (totInteres) linea(ctx, PAD + 24, ry + 4, W - PAD - 24);
    fila("Abono a capital", totCapital, { color: C.accent });
  }
  y += detalleH + 32;

  // Capital
  tarjeta(ctx, y, capH);
  if (totCapital) {
    const cols = [["Capital anterior", money(capitalAntes), C.sec], ["Nuevo capital", money(capitalDespues), C.label]];
    const colW = (W - PAD * 2 - 48) / 2;
    cols.forEach(([lab, val, col], i) => {
      const cx = PAD + 24 + i * (colW + 24);
      texto(ctx, lab, cx, y + 70, { font: f(30, 500), color: C.sec });
      texto(ctx, val, cx, y + 140, { font: f(50, 700, ROUNDED), color: col, max: colW - 24 });
    });
    linea(ctx, PAD + 24, y + 184, W - PAD - 24);
    texto(ctx, "Nueva cuota mensual", PAD + 24, y + 258, { font: f(32, 500), color: C.sec });
    texto(ctx, money(cuotaDespues), W - PAD - 24, y + 262, { font: f(46, 700, ROUNDED), color: C.accent, align: "right" });
    if (cuotaAntes !== cuotaDespues) {
      ctx.font = f(46, 700, ROUNDED); const wN = ctx.measureText(money(cuotaDespues)).width;
      texto(ctx, `antes ${money(cuotaAntes)}`, W - PAD - 24 - wN - 24, y + 258, { font: f(28), color: C.sec, align: "right" });
    }
  } else {
    texto(ctx, "Capital pendiente", PAD + 24, y + 72, { font: f(30, 500), color: C.sec });
    texto(ctx, money(capitalDespues), PAD + 24, y + 138, { font: f(50, 700, ROUNDED) });
    texto(ctx, "Cuota mensual", W - PAD - 24, y + 72, { font: f(30, 500), color: C.sec, align: "right" });
    texto(ctx, money(cuotaDespues), W - PAD - 24, y + 138, { font: f(50, 700, ROUNDED), align: "right" });
  }
  y += capH + 32;

  if (recibidoEn) { texto(ctx, `Recibido en: ${recibidoEn}`, PAD, y + 40, { font: f(30, 600), color: C.label, max: W - PAD * 2 }); y += 80; }
  if (refs) { texto(ctx, `Referencia: ${refs}`, PAD, y + 40, { font: f(30), color: C.sec, max: W - PAD * 2 }); y += 80; }
  if (notas) { texto(ctx, `Nota: ${notas}`, PAD, y + 40, { font: f(30), color: C.sec, max: W - PAD * 2 }); y += 80; }

  pie(ctx, y + 60, [config.prestamista && `Recibido por ${config.prestamista}`, fecha && fmtFecha(fecha)].filter(Boolean).join(" · "));
  return aBlob(c);
}

/* ---------- compartir ---------- */

/**
 * Comparte con navigator.share({files}) o descarga + abre wa.me con el texto.
 * @returns {Promise<"compartido"|"descargado"|"cancelado">}
 */
export async function compartirImagen(blob, { texto: txt = "", nombreArchivo = "estado-de-cuenta.png", telefono = "" } = {}) {
  const file = new File([blob], nombreArchivo, { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: txt });
      return "compartido";
    } catch (e) {
      if (e && e.name === "AbortError") return "cancelado";
      // Otro error (p. ej. permiso): sigue con la alternativa.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombreArchivo; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  window.open(enlaceWhatsApp(telefono, txt), "_blank", "noopener");
  return "descargado";
}

/** Texto resumen del estado de cuenta (para acompañar la imagen). Recibe lo mismo que imagenEstadoCuenta. */
export function textoEstadoCuenta(d) {
  const { deudor, prestamo, estado, hoy } = d;
  const partes = [
    `Estado de cuenta${deudor?.nombre ? " de " + deudor.nombre : ""}${prestamo?.nombre ? " (" + prestamo.nombre + ")" : ""} al ${fmtFecha(hoy)}:`,
    `Capital pendiente ${money(estado.capitalPendiente)}, cuota mensual ${money(estado.cuotaActual)} (${fmtTasa(prestamo.tasaMensual)}).`,
  ];
  if (estado.interesPendiente > 0) {
    partes.push(`Interés pendiente: ${money(estado.interesPendiente)}${estado.diasAtraso > 0 ? ` (${estado.diasAtraso} días de atraso)` : ""}.`);
  } else {
    partes.push("Intereses al día.");
  }
  if (estado.proximoCobro) partes.push(`Próximo cobro: ${money(estado.proximoCobro.porPagar)} el ${fmtFecha(estado.proximoCobro.fecha)}.`);
  return partes.join(" ");
}

/* ---------- balance de caja ---------- */

const TIPO_CUENTA = { banco: ["Banco", "#0A5FB4", "#E4EEF9"], efectivo: ["Efectivo", C.accent, C.accentTint] };
const sumaEntradas = e => (e?.interes || 0) + (e?.capital || 0) + (e?.ingresos || 0) + (e?.trasladosEntrada || 0);
const sumaSalidas = s => (s?.desembolsos || 0) + (s?.retiros || 0) + (s?.trasladosSalida || 0);
const conSigno = v => (v < 0 ? "−" : "") + money(Math.abs(v));

/**
 * Imagen del balance de recaudo (tema claro, 1080 px).
 * @param {{balance: import('./caja.js').Balance, etiqueta:string, config, hoy:string}} d
 * @returns {Promise<Blob>}
 */
export async function imagenBalance(d) {
  const { balance, etiqueta = "", config = {}, hoy } = d;
  const t = balance.totales || {};
  const cuentas = balance.cuentas || [];
  const sa = balance.sinAsignar || { interes: 0, capital: 0, n: 0 };
  const hayAsignar = sa.n > 0;
  const haySalidas = (t.desembolsos || 0) > 0 || (t.retiros || 0) > 0;

  const filaH = 132;
  const cuentasH = 100 + Math.max(cuentas.length, 1) * filaH + 120;
  const sinH = hayAsignar ? 180 : 0;
  const salidasFilas = ((t.desembolsos || 0) > 0 ? 1 : 0) + ((t.retiros || 0) > 0 ? 1 : 0);
  const salidasH = haySalidas ? 100 + salidasFilas * 72 + 24 : 0;
  const h = 248 + 40 + 400 + 32 + cuentasH + 32 + (sinH ? sinH + 32 : 0) + (salidasH ? salidasH + 32 : 0) + 110;
  const c = crearCanvas(h), ctx = c.getContext("2d");

  let y = encabezado(ctx, h, "Balance de recaudo", etiqueta, config.prestamista || "") + 40;

  // Recaudado
  tarjeta(ctx, y, 400);
  texto(ctx, "Recaudado en el periodo", PAD + 24, y + 76, { font: f(34, 500), color: C.sec });
  texto(ctx, money(t.recaudado ?? ((t.interes || 0) + (t.capital || 0))), PAD + 24, y + 186, { font: f(96, 700, ROUNDED), color: C.accent, max: W - PAD * 2 - 48 });
  linea(ctx, PAD + 24, y + 236, W - PAD - 24);
  const colW = (W - PAD * 2 - 48) / 2;
  [["Intereses", t.interes || 0], ["Abonos a capital", t.capital || 0]].forEach(([lab, val], i) => {
    const cx = PAD + 24 + i * (colW + 24);
    texto(ctx, lab, cx, y + 296, { font: f(30, 500), color: C.sec });
    texto(ctx, money(val), cx, y + 360, { font: f(48, 700, ROUNDED), max: colW - 24 });
  });
  ctx.fillStyle = C.sep; ctx.fillRect(W / 2 - 1, y + 260, 2, 120);
  y += 400 + 32;

  // Cuentas
  tarjeta(ctx, y, cuentasH);
  texto(ctx, "Dónde está el dinero", PAD + 24, y + 70, { font: f(36, 700) });
  const alCierre = balance.hasta && hoy && balance.hasta < hoy;
  texto(ctx, alCierre ? `Saldo al ${fmtFechaCorta(balance.hasta)}` : "Saldo hoy", W - PAD - 24, y + 70, { font: f(28), color: C.sec, align: "right" });
  let ry = y + 100;
  if (!cuentas.length) texto(ctx, "Aún no hay cuentas registradas", PAD + 24, ry + 70, { font: f(32), color: C.sec });
  cuentas.forEach((bc, i) => {
    if (i > 0) linea(ctx, PAD + 24, ry, W - PAD - 24);
    const cu = bc.cuenta || {};
    const [tl, tc, tt] = TIPO_CUENTA[cu.tipo] || TIPO_CUENTA.efectivo;
    const wChip = chip(ctx, tl, PAD + 24, ry + 22, tc, tt, { size: 24 });
    const nombre = cu.nombre + (cu.archivada ? " (archivada)" : "");
    texto(ctx, nombre, PAD + 24 + wChip + 16, ry + 56, { font: f(34, 600), max: W - PAD * 2 - wChip - 400 });
    if (cu.detalle) texto(ctx, cu.detalle, PAD + 24, ry + 106, { font: f(26), color: C.sec, max: W - PAD * 2 - 400 });
    texto(ctx, conSigno(bc.saldoFinal), W - PAD - 24, ry + 60, { font: f(44, 700, ROUNDED), color: bc.saldoFinal < 0 ? C.danger : C.label, align: "right" });
    const ent = sumaEntradas(bc.entradas), sal = sumaSalidas(bc.salidas);
    const mov = ent || sal ? `+${money(ent)} · −${money(sal)}` : "Sin movimientos";
    texto(ctx, mov, W - PAD - 24, ry + 106, { font: f(26), color: C.sec, align: "right" });
    ry += filaH;
  });
  linea(ctx, PAD + 24, ry + 8, W - PAD - 24);
  texto(ctx, "Total en cuentas", PAD + 24, ry + 82, { font: f(34, 600) });
  const totSaldo = t.saldo ?? cuentas.reduce((s, bc) => s + (bc.saldoFinal || 0), 0);
  texto(ctx, conSigno(totSaldo), W - PAD - 24, ry + 86, { font: f(50, 700, ROUNDED), color: totSaldo < 0 ? C.danger : C.accent, align: "right" });
  y += cuentasH + 32;

  // Sin asignar
  if (hayAsignar) {
    ctx.fillStyle = C.pendingTint; rrect(ctx, PAD - 24, y, W - (PAD - 24) * 2, sinH, 36); ctx.fill();
    texto(ctx, "Sin asignar", PAD + 24, y + 76, { font: f(34, 600), color: C.pending });
    texto(ctx, `${sa.n} ${sa.n === 1 ? "pago" : "pagos"} sin cuenta registrada`, PAD + 24, y + 130, { font: f(28), color: C.sec });
    texto(ctx, money((sa.interes || 0) + (sa.capital || 0)), W - PAD - 24, y + 110, { font: f(56, 700, ROUNDED), color: C.pending, align: "right" });
    y += sinH + 32;
  }

  // Salidas del periodo
  if (haySalidas) {
    tarjeta(ctx, y, salidasH);
    texto(ctx, "Salidas del periodo", PAD + 24, y + 70, { font: f(36, 700) });
    let sy = y + 100;
    const fila = (lab, val) => {
      texto(ctx, lab, PAD + 24, sy + 48, { font: f(32), color: C.label });
      texto(ctx, "−" + money(val), W - PAD - 24, sy + 48, { font: f(34, 700, ROUNDED), color: C.danger, align: "right" });
      sy += 72;
    };
    if (t.desembolsos > 0) fila("Préstamos desembolsados", t.desembolsos);
    if (t.retiros > 0) fila("Retiros y gastos", t.retiros);
    y += salidasH + 32;
  }

  pie(ctx, y + 60, `Generado el ${fmtFecha(hoy)}`);
  return aBlob(c);
}

/** Texto para WhatsApp del balance (mismo parámetro que imagenBalance). Usa *negritas* de WhatsApp. */
export function textoBalance(d) {
  const { balance, etiqueta = "", config = {} } = d;
  const t = balance.totales || {};
  const sa = balance.sinAsignar || { interes: 0, capital: 0, n: 0 };
  const L = [];
  L.push(`*Balance de recaudo*${etiqueta ? " — " + etiqueta : ""}`);
  L.push(`Recaudado: *${money(t.recaudado ?? ((t.interes || 0) + (t.capital || 0)))}*`);
  L.push(`• Intereses: ${money(t.interes || 0)}`);
  L.push(`• Abonos a capital: ${money(t.capital || 0)}`);
  if (sa.n > 0) L.push(`• Sin asignar: ${money((sa.interes || 0) + (sa.capital || 0))} (${sa.n} ${sa.n === 1 ? "pago" : "pagos"})`);
  const cuentas = balance.cuentas || [];
  if (cuentas.length) {
    const alCierre = balance.hasta && d.hoy && balance.hasta < d.hoy;
    L.push("", alCierre ? `*Saldo por cuenta al ${fmtFecha(balance.hasta)}*` : "*Saldo por cuenta*");
    for (const bc of cuentas) {
      const cu = bc.cuenta || {};
      const tipo = (TIPO_CUENTA[cu.tipo] || TIPO_CUENTA.efectivo)[0];
      const ent = sumaEntradas(bc.entradas), sal = sumaSalidas(bc.salidas);
      L.push(`• ${etiquetaCuenta(cu)} (${tipo}): *${conSigno(bc.saldoFinal)}*${ent || sal ? ` (+${money(ent)} / −${money(sal)})` : ""}`);
    }
    L.push(`Total en cuentas: *${conSigno(t.saldo ?? cuentas.reduce((s, bc) => s + (bc.saldoFinal || 0), 0))}*`);
  }
  const sal = [];
  if (t.desembolsos > 0) sal.push(`préstamos ${money(t.desembolsos)}`);
  if (t.retiros > 0) sal.push(`retiros y gastos ${money(t.retiros)}`);
  if (sal.length) L.push("", `Salidas del periodo: ${sal.join(", ")}`);
  if (config.prestamista) L.push("", `— ${config.prestamista}`);
  return L.join("\n");
}
