import { test } from "node:test";
import assert from "node:assert/strict";
import { agruparCobros, mensajeCobro, enlaceWhatsApp, varsCobro, generarICS } from "../js/recordatorios.js";
import { DEMO, HOY_DEMO } from "../js/demo.js";

const clon = o => JSON.parse(JSON.stringify(o));

/* ---- funciones puras (no dependen de motor.js) ---- */
test("mensajeCobro reemplaza variables y deja las desconocidas", () => {
  const m = mensajeCobro("Hola {nombre}: {valor} de {periodo}. Total {pendiente} ({fecha}) {otra}",
    { nombre: "Victor", valor: "$ 120.000", periodo: "marzo 2026", pendiente: "$ 120.000", fecha: "15/03/2026" });
  assert.equal(m, "Hola Victor: $ 120.000 de marzo 2026. Total $ 120.000 (15/03/2026) {otra}");
});

test("enlaceWhatsApp con y sin teléfono", () => {
  assert.equal(enlaceWhatsApp("+57 300 123 4567", "Hola & más"), "https://wa.me/573001234567?text=Hola%20%26%20m%C3%A1s");
  assert.equal(enlaceWhatsApp("", "Hola"), "https://wa.me/?text=Hola");
  assert.equal(enlaceWhatsApp(undefined, "Hola"), "https://wa.me/?text=Hola");
});

const rrule = ics => ics.split("\r\n").find(l => l.startsWith("RRULE:"));
test("generarICS: día normal", () => {
  const ics = generarICS({ ...DEMO.prestamos.p1 }, DEMO.deudores.d1);
  assert.equal(rrule(ics), "RRULE:FREQ=MONTHLY;BYMONTHDAY=15");
  assert.match(ics, /DTSTART;VALUE=DATE:20260115\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20260116\r\n/);
  assert.match(ics, /SUMMARY:Cobro de intereses: Victor · Préstamo carro/);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.includes("END:VCALENDAR"));
});
test("generarICS: días 29, 30 y 31 se recortan a fin de mes", () => {
  const p = d => ({ ...DEMO.prestamos.p3, fechaPrimerCobro: `2026-01-${d}` });
  assert.equal(rrule(generarICS(p(31), DEMO.deudores.d2)), "RRULE:FREQ=MONTHLY;BYMONTHDAY=-1");
  assert.equal(rrule(generarICS(p(30), DEMO.deudores.d2)), "RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1");
  assert.equal(rrule(generarICS(p(29), DEMO.deudores.d2)), "RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1");
  assert.equal(rrule(generarICS(p(28), DEMO.deudores.d2)), "RRULE:FREQ=MONTHLY;BYMONTHDAY=28");
});
test("generarICS escapa comas y punto y coma", () => {
  const ics = generarICS({ ...DEMO.prestamos.p1, nombre: "Casa, lote; 2" }, DEMO.deudores.d1);
  assert.ok(ics.includes(String.raw`SUMMARY:Cobro de intereses: Victor · Casa\, lote\; 2`));
});

/* ---- dependen de motor.js ---- */
test("agruparCobros con los datos de ejemplo", () => {
  const r = agruparCobros(DEMO, HOY_DEMO);
  assert.equal(r.vencido.length, 1);
  assert.equal(r.vencido[0].prestamoId, "p2");
  assert.equal(r.vencido[0].valor, 250000);
  assert.equal(r.vencido[0].diasAtraso, 38);
  assert.equal(r.vencido[0].fecha, "2026-02-10");
  assert.equal(r.vencido[0].nombre, "Nico");
  assert.equal(r.hoy.length, 0);
  assert.equal(r.proximos.length, 1);
  assert.equal(r.proximos[0].prestamoId, "p3");
  assert.equal(r.proximos[0].nombre, "Nico · Moto");
  assert.equal(r.proximos[0].fecha, "2026-03-22");
  assert.equal(r.proximos[0].diasParaVencer, 2);
  assert.equal(r.proximos[0].valor, 50000);
  assert.deepEqual(r.totales, { capital: 13000000, interesMes: 320000, vencido: 250000 });
  assert.equal(r.contador, 1);
  assert.deepEqual(r.siguiente, { fecha: "2026-03-22", nombre: "Nico · Moto" });
});

test("agruparCobros: cobro que vence hoy y préstamos cerrados", () => {
  const d = clon(DEMO);
  const r = agruparCobros(d, "2026-03-22");
  assert.equal(r.hoy.length, 1);
  assert.equal(r.hoy[0].prestamoId, "p3");
  assert.equal(r.hoy[0].valor, 50000);
  assert.equal(r.contador, 2);
  d.prestamos.p2.cerrado = true;
  const r2 = agruparCobros(d, HOY_DEMO);
  assert.equal(r2.vencido.length, 0);
  assert.equal(r2.totales.capital, 8000000);
});

test("agruparCobros: diasAviso de la config", () => {
  const d = clon(DEMO);
  d.config.diasAviso = 1;
  assert.equal(agruparCobros(d, HOY_DEMO).proximos.length, 0);
});

test("agruparCobros: préstamo pagado se excluye", () => {
  const d = clon(DEMO);
  d.movimientos.m9 = { id: "m9", prestamoId: "p1", tipo: "capital", fecha: "2026-03-18", valor: 6000000, referencia: "", nota: "", grupoId: null, createdAt: 9 };
  const r = agruparCobros(d, HOY_DEMO);
  assert.equal(r.totales.capital, 7000000);
});

test("varsCobro: vencido y próximo", () => {
  const r = agruparCobros(DEMO, HOY_DEMO);
  const v = varsCobro(r.vencido[0], DEMO.deudores.d2, DEMO.prestamos.p2);
  assert.equal(v.nombre, "Nico");
  assert.equal(v.periodo, "febrero y marzo 2026");
  assert.equal(v.valor, "$\u00A0250.000");
  assert.equal(v.pendiente, "$\u00A0250.000");
  assert.equal(v.fecha, "10/02/2026");
  const p = varsCobro(r.proximos[0], DEMO.deudores.d2, DEMO.prestamos.p3);
  assert.equal(p.periodo, "marzo 2026");
  assert.equal(p.valor, "$\u00A050.000");
  assert.equal(p.fecha, "22/03/2026");
  const msg = mensajeCobro(DEMO.config.plantillaCobro, v);
  assert.equal(msg, "Hola Nico, te recuerdo el pago de intereses de febrero y marzo 2026: $\u00A0250.000. Total pendiente: $\u00A0250.000.");
});

test("generarICS escapa ';' en el nombre", async () => {
  const { generarICS } = await import("../js/recordatorios.js");
  const ics = generarICS({ id: "x", nombre: "Moto; casa", capitalInicial: 1000000, tasaMensual: 2, fechaDesembolso: "2026-01-15", fechaPrimerCobro: "2026-01-15" }, { nombre: "Nico" });
  assert.ok(ics.includes(String.raw`Moto\; casa`));
});
