// Panel "Por cobrar", mensajes de WhatsApp y evento de calendario.
// Ver specs/recordatorios y design.md §6.
import { estadoPrestamo } from "./motor.js";
import { money, fmtFecha, fmtMes } from "./formato.js";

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

const DIA = 86400000;
const aUTC = iso => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const dias = (a, b) => Math.round((aUTC(b) - aUTC(a)) / DIA);

/**
 * @param {import('./tipos.js').Datos} datos @param {string} hoy
 * @returns {{vencido:Cobro[], hoy:Cobro[], proximos:Cobro[], siguiente:{fecha:string, nombre:string}|null,
 *            totales:{capital:number, interesMes:number, vencido:number}, contador:number}}
 *   Excluye préstamos cerrados o pagados. contador = vencido.length + hoy.length. interesMes = Σ cuotaActual.
 */
export function agruparCobros(datos, hoy) {
  const diasAviso = Number(datos?.config?.diasAviso ?? 3);
  const deudores = datos?.deudores || {};
  const movsPor = {};
  for (const m of Object.values(datos?.movimientos || {})) (movsPor[m.prestamoId] ||= []).push(m);

  const res = { vencido: [], hoy: [], proximos: [], siguiente: null, totales: { capital: 0, interesMes: 0, vencido: 0 }, contador: 0 };
  for (const p of Object.values(datos?.prestamos || {})) {
    if (p.cerrado) continue;
    const deudor = deudores[p.deudorId];
    const estado = estadoPrestamo(p, movsPor[p.id] || [], hoy, { diasAviso });
    if (estado.estado === "pagado") continue;

    res.totales.capital += estado.capitalPendiente;
    res.totales.interesMes += estado.cuotaActual;
    res.totales.vencido += estado.interesVencido;

    const nombre = (deudor?.nombre || "Sin nombre") + (p.nombre ? " · " + p.nombre : "");
    const base = { prestamoId: p.id, deudorId: p.deudorId, nombre, diasAtraso: estado.diasAtraso, diasParaVencer: 0, estado };

    if (estado.proximoCobro && (!res.siguiente || estado.proximoCobro.fecha < res.siguiente.fecha)) {
      res.siguiente = { fecha: estado.proximoCobro.fecha, nombre };
    }

    if (estado.estado === "en-mora") {
      const masAntiguo = estado.periodos.find(x => x.saldo > 0 && x.fecha < hoy);
      res.vencido.push({ ...base, fecha: masAntiguo ? masAntiguo.fecha : hoy, valor: estado.interesPendiente });
    } else if (estado.estado === "vence-hoy") {
      res.hoy.push({ ...base, fecha: hoy, valor: estado.interesPendiente });
    } else if (estado.estado === "vence-pronto" && estado.proximoCobro) {
      res.proximos.push({ ...base, fecha: estado.proximoCobro.fecha, valor: estado.proximoCobro.porPagar,
        diasParaVencer: dias(hoy, estado.proximoCobro.fecha) });
    }
  }
  res.vencido.sort((a, b) => b.diasAtraso - a.diasAtraso || a.nombre.localeCompare(b.nombre));
  res.hoy.sort((a, b) => a.nombre.localeCompare(b.nombre));
  res.proximos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
  res.contador = res.vencido.length + res.hoy.length;
  return res;
}

/** Reemplaza {nombre} {periodo} {valor} {pendiente} {fecha} en la plantilla. Variables desconocidas se dejan igual. */
export function mensajeCobro(plantilla, vars) {
  return String(plantilla ?? "").replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? String(vars[k]) : m));
}

/** https://wa.me/<digitos>?text=... (sin teléfono: https://wa.me/?text=...) */
export function enlaceWhatsApp(telefono, texto) {
  const dig = String(telefono ?? "").replace(/\D/g, "");
  return `https://wa.me/${dig}?text=${encodeURIComponent(texto ?? "")}`;
}

/** "febrero 2026", "febrero y marzo 2026", "diciembre 2025 y enero 2026", "enero, febrero y marzo 2026" */
function listaMeses(fechas) {
  const unicos = [...new Set(fechas.map(f => f.slice(0, 7)))].sort();
  if (!unicos.length) return "";
  const mismoAnio = unicos.every(m => m.slice(0, 4) === unicos[0].slice(0, 4));
  const nombres = unicos.map(m => {
    const t = fmtMes(m + "-01");
    return mismoAnio ? t.split(" ")[0] : t;
  });
  const unidos = nombres.length === 1 ? nombres[0] : nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1];
  return mismoAnio ? `${unidos} ${unicos[0].slice(0, 4)}` : unidos;
}

/** Variables de la plantilla para un cobro. */
export function varsCobro(cobro, deudor, prestamo) {
  const e = cobro.estado;
  let fechas, valor, pendiente;
  if (cobro.diasParaVencer > 0 || (e?.interesPendiente || 0) === 0) {
    // Cobro próximo: el periodo es el del próximo cobro.
    fechas = [cobro.fecha];
    valor = cobro.valor;
    pendiente = (e?.interesPendiente || 0) + cobro.valor;
  } else {
    const pend = (e?.periodos || []).filter(x => x.saldo > 0);
    fechas = pend.length ? pend.map(x => x.fecha) : [cobro.fecha];
    valor = e.interesPendiente;
    pendiente = e.interesPendiente;
  }
  return {
    nombre: deudor?.nombre || cobro.nombre.split(" · ")[0],
    periodo: listaMeses(fechas),
    valor: money(valor),
    pendiente: money(pendiente),
    fecha: fmtFecha(cobro.fecha),
    prestamo: prestamo?.nombre || "",
  };
}

const icsTexto = s => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/**
 * Contenido .ics con un evento mensual de día completo, el día de cobro del préstamo.
 * La regla imita el recorte de fin de mes de motor.sumarMeses:
 *  - día 1–28: BYMONTHDAY=<día>
 *  - día 29 o 30: BYMONTHDAY=28,29(,30);BYSETPOS=-1 → el día pedido o el último del mes si es más corto
 *  - día 31: BYMONTHDAY=-1 (último día de cada mes)
 * Incluye una alarma a las 9:00 del día del cobro.
 */
export function generarICS(prestamo, deudor) {
  const inicio = prestamo.fechaPrimerCobro || prestamo.fechaDesembolso;
  const dia = Number(inicio.slice(8, 10));
  let rrule = "FREQ=MONTHLY;";
  if (dia <= 28) rrule += `BYMONTHDAY=${dia}`;
  else if (dia === 31) rrule += "BYMONTHDAY=-1";
  else rrule += `BYMONTHDAY=${Array.from({ length: dia - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`;

  const ymd = inicio.replace(/-/g, "");
  const [y, m, d] = inicio.split("-").map(Number);
  const fin = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const nombre = deudor?.nombre || "deudor";
  const titulo = `Cobro de intereses: ${nombre}${prestamo.nombre ? " · " + prestamo.nombre : ""}`;
  const desc = `Préstamo de ${money(prestamo.capitalInicial)} al ${String(prestamo.tasaMensual).replace(".", ",")} % mensual.`;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ManejoCredito//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:credito-${prestamo.id || ymd}@manejocredito`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd}`,
    `DTEND;VALUE=DATE:${fin}`,
    `RRULE:${rrule}`,
    `SUMMARY:${icsTexto(titulo)}`,
    `DESCRIPTION:${icsTexto(desc)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTexto(titulo)}`, "TRIGGER:PT9H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
