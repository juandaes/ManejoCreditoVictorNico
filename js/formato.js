// Utilidades de formato compartidas por todos los módulos.
const nf = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/** 1234567 → "$ 1.234.567" */
export const money = n => "$\u00A0" + nf.format(Math.round(n || 0));
/** "2026-01-15" → "15/01/2026" */
export const fmtFecha = iso => (iso ? iso.split("-").reverse().join("/") : "—");
const MESES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const MESES_L = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
/** "2026-01-15" → "15 ene 2026" */
export const fmtFechaCorta = iso => { if (!iso) return "—"; const [y,m,d] = iso.split("-"); return `${+d} ${MESES[+m-1]} ${y}`; };
/** "2026-01-15" → "enero 2026" */
export const fmtMes = iso => { if (!iso) return "—"; const [y,m] = iso.split("-"); return `${MESES_L[+m-1]} ${y}`; };
/** Fecha local de hoy "YYYY-MM-DD" */
export const hoyISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
/** "1.234.567" / "$1,234,567" → 1234567 (solo dígitos) */
export const parseMoney = s => { const d = String(s ?? "").replace(/\D/g, ""); return d ? parseInt(d, 10) : 0; };
/** 2.5 → "2,5 %" */
export const fmtTasa = t => `${String(t).replace(".", ",")} %`;
export const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
/** Nombre visible de una cuenta: "Bancolombia · Ahorros ****1234" (el detalle distingue cuentas del mismo banco). */
export const etiquetaCuenta = c => (!c ? "" : c.detalle ? `${c.nombre} · ${c.detalle}` : c.nombre || "");
