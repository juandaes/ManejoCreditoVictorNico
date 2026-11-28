import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  sumarMeses, diasEntre, sumarDias, esFechaValida, capitalEn, generarPeriodos, estadoPrestamo,
  simularAbono, proponerMixto, validarMovimiento, validarPrestamo, validarDeudor, normalizarTelefono, aplicacionPago,
} from "../js/motor.js";
import { DEMO, HOY_DEMO } from "../js/demo.js";

const P = (extra = {}) => ({ id: "p", deudorId: "d", capitalInicial: 10000000, tasaMensual: 2,
  fechaDesembolso: "2026-01-15", fechaPrimerCobro: "2026-01-15", createdAt: 0, ...extra });
let seq = 0;
const M = (tipo, fecha, valor, extra = {}) => ({ id: "m" + ++seq, prestamoId: "p", tipo, fecha, valor, createdAt: seq, ...extra });
const movsDe = id => Object.values(DEMO.movimientos).filter(m => m.prestamoId === id);
const demo = id => estadoPrestamo(DEMO.prestamos[id], movsDe(id), HOY_DEMO, { diasAviso: DEMO.config.diasAviso });

describe("fechas", () => {
  test("sumarMeses recorta al último día del mes", () => {
    assert.equal(sumarMeses("2026-01-31", 1, 31), "2026-02-28");
    assert.equal(sumarMeses("2026-01-31", 2, 31), "2026-03-31");
    assert.equal(sumarMeses("2026-01-31", 3, 31), "2026-04-30");
    assert.equal(sumarMeses("2028-01-31", 1, 31), "2028-02-29"); // bisiesto
    assert.equal(sumarMeses("2026-01-30", 1), "2026-02-28");
    assert.equal(sumarMeses("2026-11-15", 2, 15), "2027-01-15");
    assert.equal(sumarMeses("2026-03-15", -3, 15), "2025-12-15");
  });
  test("diasEntre y sumarDias en UTC", () => {
    assert.equal(diasEntre("2026-02-10", "2026-03-20"), 38);
    assert.equal(diasEntre("2026-03-20", "2026-03-18"), -2);
    assert.equal(diasEntre("2027-12-31", "2028-03-01"), 61);
    assert.equal(sumarDias("2028-02-28", 1), "2028-02-29");
    assert.equal(sumarDias("2026-03-01", -1), "2026-02-28");
  });
  test("esFechaValida", () => {
    assert.ok(esFechaValida("2028-02-29"));
    assert.ok(!esFechaValida("2026-02-29"));
    assert.ok(!esFechaValida("2026-13-01"));
    assert.ok(!esFechaValida("15/01/2026"));
  });
});

describe("periodos con interés anticipado (spec)", () => {
  test("primer cobro el día del desembolso", () => {
    const e = estadoPrestamo(P(), [], "2026-03-20");
    assert.deepEqual(e.periodos.map(p => [p.fecha, p.cuota]),
      [["2026-01-15", 200000], ["2026-02-15", 200000], ["2026-03-15", 200000]]);
    assert.equal(e.proximoCobro.fecha, "2026-04-15");
    assert.equal(e.periodos[0].fin, "2026-02-14");
  });
  test("día de cobro que no existe en el mes", () => {
    const ps = generarPeriodos(P({ fechaDesembolso: "2026-01-31", fechaPrimerCobro: "2026-01-31" }), [], "2026-04-30");
    assert.deepEqual(ps.map(p => p.fecha), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
    assert.equal(ps[1].fin, "2026-03-30");
  });
  test("fin de mes en año bisiesto", () => {
    const ps = generarPeriodos(P({ fechaDesembolso: "2028-01-31", fechaPrimerCobro: "2028-01-31" }), [], "2028-03-31");
    assert.deepEqual(ps.map(p => p.fecha), ["2028-01-31", "2028-02-29", "2028-03-31"]);
  });
  test("cobro el mismo día de hoy queda pendiente, no vencido", () => {
    const e = estadoPrestamo(P(), [], "2026-01-15");
    assert.equal(e.periodos.length, 1);
    assert.equal(e.periodos[0].estado, "pendiente");
    assert.equal(e.interesHoy, 200000);
    assert.equal(e.interesVencido, 0);
    assert.equal(e.estado, "vence-hoy");
  });
  test("sin periodos antes del primer cobro", () => {
    const e = estadoPrestamo(P({ fechaPrimerCobro: "2026-02-15" }), [], "2026-01-20");
    assert.equal(e.periodos.length, 0);
    assert.deepEqual(e.proximoCobro, { fecha: "2026-02-15", cuota: 200000, porPagar: 200000 });
  });
});

describe("interés sobre el capital vigente (spec)", () => {
  test("abono antes del cobro baja la cuota de inmediato", () => {
    const movs = [M("interes", "2026-01-15", 200000), M("capital", "2026-02-15", 4000000)];
    const ps = generarPeriodos(P(), movs, "2026-02-15");
    assert.equal(ps[1].cuota, 120000);
    assert.equal(ps[1].capitalBase, 6000000);
  });
  test("abono a mitad de periodo baja la cuota desde el siguiente cobro", () => {
    const movs = [M("capital", "2026-03-01", 4000000)];
    const ps = generarPeriodos(P(), movs, "2026-03-20");
    assert.equal(ps[1].cuota, 200000);
    assert.equal(ps[2].cuota, 120000);
  });
  test("capitalEn cuenta abonos con fecha ≤ fecha", () => {
    const movs = [M("capital", "2026-02-15", 1000000), M("capital", "2026-03-01", 500000)];
    assert.equal(capitalEn(P(), movs, "2026-02-14"), 10000000);
    assert.equal(capitalEn(P(), movs, "2026-02-15"), 9000000);
    assert.equal(capitalEn(P(), movs, "2026-03-20"), 8500000);
  });
  test("simularAbono: vista previa de la nueva cuota", () => {
    const s = simularAbono(P(), [], 4000000, "2026-03-01");
    assert.deepEqual(s, { capitalAntes: 10000000, capitalDespues: 6000000, cuotaAntes: 200000, cuotaDespues: 120000, error: null });
    assert.ok(simularAbono(P(), [], 11000000, "2026-03-01").error);
  });
  test("redondeo de la cuota con aritmética entera", () => {
    assert.equal(generarPeriodos(P({ capitalInicial: 333333, tasaMensual: 1.5 }), [], "2026-01-15")[0].cuota, 5000);
    assert.equal(generarPeriodos(P({ capitalInicial: 2000000, tasaMensual: 2.5 }), [], "2026-01-15")[0].cuota, 50000);
  });
});

describe("interés no pagado se acumula sin capitalizar (spec)", () => {
  test("dos meses sin pagar", () => {
    const e = estadoPrestamo(P(), [M("interes", "2026-01-15", 200000)], "2026-03-20");
    assert.equal(e.interesPendiente, 400000);
    assert.equal(e.interesVencido, 400000);
    assert.equal(e.capitalPendiente, 10000000);
    assert.equal(e.periodos[2].cuota, 200000);
    assert.equal(e.diasAtraso, diasEntre("2026-02-15", "2026-03-20"));
    assert.equal(e.estado, "en-mora");
  });
});

describe("aplicación de pagos en orden (spec)", () => {
  test("pago parcial", () => {
    const movs = [M("interes", "2026-01-15", 200000), M("interes", "2026-03-20", 300000)];
    const ps = generarPeriodos(P(), movs, "2026-03-20");
    assert.deepEqual(ps.map(p => [p.estado, p.saldo]), [["pagado", 0], ["pagado", 0], ["parcial", 100000]]);
  });
  test("pago adelantado queda como saldo a favor y cubre el próximo cobro", () => {
    const movs = [M("interes", "2026-01-15", 200000), M("interes", "2026-01-20", 200000)];
    const e = estadoPrestamo(P(), movs, "2026-02-13");
    assert.equal(e.saldoFavor, 200000);
    assert.equal(e.estado, "al-dia"); // el cobro del 15/02 ya está cubierto
    const e2 = estadoPrestamo(P(), movs, "2026-02-15");
    assert.equal(e2.saldoFavor, 0);
    assert.equal(e2.periodos[1].estado, "pagado");
  });
  test("pagos se aplican por fecha y luego createdAt, no por orden del arreglo", () => {
    const a = M("interes", "2026-02-15", 100000, { createdAt: 50 });
    const b = M("interes", "2026-01-15", 200000, { createdAt: 60 });
    const ps = generarPeriodos(P(), [a, b], "2026-02-15");
    assert.deepEqual(ps[0].pagos, [{ movId: b.id, valor: 200000 }]);
    assert.deepEqual(ps[1].pagos, [{ movId: a.id, valor: 100000 }]);
  });
  test("ignora movimientos de otros préstamos", () => {
    const e = estadoPrestamo(P(), [M("capital", "2026-01-15", 5000000, { prestamoId: "otro" })], "2026-01-15");
    assert.equal(e.capitalPendiente, 10000000);
  });
  test("aplicacionPago incluye cobros futuros y el sobrante", () => {
    const m1 = M("interes", "2026-02-20", 500000);
    const r = aplicacionPago(P(), [m1], m1.id, "2026-02-20");
    assert.deepEqual(r, [{ fecha: "2026-01-15", valor: 200000 }, { fecha: "2026-02-15", valor: 200000 }, { fecha: "2026-03-15", valor: 100000 }]);
    const pagado = P({ capitalInicial: 1000000 });
    const c = M("capital", "2026-01-15", 1000000), i = M("interes", "2026-01-15", 5000);
    assert.deepEqual(aplicacionPago(pagado, [c, i], i.id, "2026-01-20"), [{ fecha: null, valor: 5000 }]);
    assert.deepEqual(aplicacionPago(P(), [c], c.id, "2026-01-20"), []);
  });
});

describe("préstamo pagado", () => {
  test("capital 0 deja de generar periodos y queda pagado", () => {
    const movs = [M("interes", "2026-01-15", 200000), M("capital", "2026-02-15", 10000000)];
    const e = estadoPrestamo(P(), movs, "2026-06-01");
    assert.equal(e.periodos.length, 1);
    assert.equal(e.capitalPendiente, 0);
    assert.equal(e.proximoCobro, null);
    assert.equal(e.estado, "pagado");
  });
  test("capital 0 con interés pendiente sigue en mora", () => {
    const e = estadoPrestamo(P(), [M("capital", "2026-02-15", 10000000)], "2026-06-01");
    assert.equal(e.interesVencido, 200000);
    assert.equal(e.estado, "en-mora");
  });
});

describe("estados", () => {
  test("vence-pronto respeta diasAviso", () => {
    const movs = [M("interes", "2026-01-15", 200000)];
    assert.equal(estadoPrestamo(P(), movs, "2026-02-12", { diasAviso: 3 }).estado, "vence-pronto");
    assert.equal(estadoPrestamo(P(), movs, "2026-02-11", { diasAviso: 3 }).estado, "al-dia");
    assert.equal(estadoPrestamo(P(), movs, "2026-02-11", { diasAviso: 5 }).estado, "vence-pronto");
  });
  test("tasa 0: cuotas en 0 y al día", () => {
    const e = estadoPrestamo(P({ tasaMensual: 0 }), [], "2026-03-20");
    assert.equal(e.interesPendiente, 0);
    assert.ok(e.periodos.every(p => p.estado === "pagado"));
  });
});

describe("datos de ejemplo (js/demo.js)", () => {
  test("p1: al día con abono el día del cobro", () => {
    const e = demo("p1");
    assert.equal(e.capitalPendiente, 6000000);
    assert.equal(e.cuotaActual, 120000);
    assert.equal(e.estado, "al-dia");
    assert.deepEqual(e.proximoCobro, { fecha: "2026-04-15", cuota: 120000, porPagar: 120000 });
    assert.equal(e.saldoFavor, 0);
  });
  test("p2: en mora con pago parcial", () => {
    const e = demo("p2");
    assert.deepEqual(e.periodos.map(p => p.cuota), [150000, 150000, 150000]);
    assert.deepEqual(e.periodos.map(p => p.estado), ["pagado", "parcial", "vencido"]);
    assert.equal(e.interesVencido, 250000);
    assert.equal(e.diasAtraso, 38);
    assert.equal(e.estado, "en-mora");
  });
  test("p3: vence pronto", () => {
    const e = demo("p3");
    assert.equal(e.estado, "vence-pronto");
    assert.deepEqual(e.proximoCobro, { fecha: "2026-03-22", cuota: 50000, porPagar: 50000 });
  });
});

describe("pago mixto", () => {
  test("cubre primero el interés pendiente y el resto a capital", () => {
    const movs = [M("interes", "2026-01-15", 200000)];
    assert.deepEqual(proponerMixto(P(), movs, 1200000, "2026-02-20", "2026-02-20"), { interes: 200000, capital: 1000000, sobrante: 0 });
  });
  test("si el abono cae el día del cobro, la cuota de ese día baja", () => {
    const movs = [M("interes", "2026-01-15", 200000)];
    // Abono de 4.000.000 el 15/02 → cuota del día = 120.000
    assert.deepEqual(proponerMixto(P(), movs, 4120000, "2026-02-15", "2026-02-15"), { interes: 120000, capital: 4000000, sobrante: 0 });
  });
  test("total menor que el interés pendiente", () => {
    assert.deepEqual(proponerMixto(P(), [], 50000, "2026-01-20", "2026-01-20"), { interes: 50000, capital: 0, sobrante: 0 });
  });
  test("sobrante cuando excede interés + capital", () => {
    const r = proponerMixto(P({ capitalInicial: 1000000 }), [], 1500000, "2026-01-20", "2026-01-20");
    assert.equal(r.capital, 1000000);
    assert.equal(r.interes + r.capital + r.sobrante, 1500000);
    assert.ok(r.sobrante > 0);
  });
});

describe("validaciones (spec)", () => {
  test("abono excesivo propone el máximo", () => {
    const movs = [M("capital", "2026-02-15", 4000000)];
    const err = validarMovimiento(P(), movs, { tipo: "capital", fecha: "2026-03-01", valor: 7000000 });
    assert.match(err, /6\.000\.000/);
    assert.equal(validarMovimiento(P(), movs, { tipo: "capital", fecha: "2026-03-01", valor: 6000000 }), null);
  });
  test("abono que no cabe por abonos posteriores", () => {
    const movs = [M("capital", "2026-05-01", 8000000)];
    assert.match(validarMovimiento(P(), movs, { tipo: "capital", fecha: "2026-03-01", valor: 3000000 }), /2\.000\.000/);
  });
  test("editar un abono no se cuenta dos veces", () => {
    const a = M("capital", "2026-02-15", 4000000);
    assert.equal(validarMovimiento(P(), [a], { ...a, valor: 10000000 }), null);
  });
  test("fecha anterior al desembolso, valores no enteros y tipo inválido", () => {
    assert.ok(validarMovimiento(P(), [], { tipo: "interes", fecha: "2026-01-14", valor: 1000 }));
    assert.ok(validarMovimiento(P(), [], { tipo: "interes", fecha: "2026-01-20", valor: 10.5 }));
    assert.ok(validarMovimiento(P(), [], { tipo: "interes", fecha: "2026-01-20", valor: 0 }));
    assert.ok(validarMovimiento(P(), [], { tipo: "otro", fecha: "2026-01-20", valor: 1000 }));
    assert.ok(validarMovimiento(P(), [], { tipo: "interes", fecha: "2026-02-30", valor: 1000 }));
    assert.equal(validarMovimiento(P(), [], { tipo: "interes", fecha: "2026-01-15", valor: 1000 }), null);
  });
  test("validarPrestamo", () => {
    assert.deepEqual(validarPrestamo(P()), {});
    assert.match(validarPrestamo(P({ tasaMensual: 35 })).tasaMensual, /entre 0 y 20/);
    assert.ok(validarPrestamo(P({ tasaMensual: -1 })).tasaMensual);
    assert.ok(validarPrestamo(P({ capitalInicial: 0 })).capitalInicial);
    assert.ok(validarPrestamo(P({ deudorId: "" })).deudorId);
    assert.ok(validarPrestamo(P({ fechaPrimerCobro: "2026-01-01" })).fechaPrimerCobro);
    assert.deepEqual(validarPrestamo(P({ fechaPrimerCobro: "" })), {});
  });
  test("validarDeudor", () => {
    assert.ok(validarDeudor({ nombre: "  " }).nombre);
    assert.deepEqual(validarDeudor({ nombre: "Victor", telefono: "3001234567" }), {});
    assert.ok(validarDeudor({ nombre: "Victor", telefono: "123" }).telefono);
  });
});

describe("normalizarTelefono", () => {
  test("casos", () => {
    assert.equal(normalizarTelefono("3001234567"), "+573001234567");
    assert.equal(normalizarTelefono("300 123 4567"), "+573001234567");
    assert.equal(normalizarTelefono("573001234567"), "+573001234567");
    assert.equal(normalizarTelefono("+57 300-123-4567"), "+573001234567");
    assert.equal(normalizarTelefono("+1 (305) 555-1234"), "+13055551234");
    assert.equal(normalizarTelefono("0034 612 345 678"), "+34612345678");
    assert.equal(normalizarTelefono(""), "");
    assert.equal(normalizarTelefono(null), "");
  });
});

import { impactoPago, cuotaDe } from "../js/motor.js";
test("impactoPago: pago mixto del demo p1 (abono 4M el 15/02)", async () => {
  const { DEMO } = await import("../js/demo.js");
  const p = DEMO.prestamos.p1, movs = Object.values(DEMO.movimientos);
  assert.deepEqual(impactoPago(p, movs, ["m2", "m3"], "2026-02-15"),
    { capitalAntes: 10000000, capitalDespues: 6000000, cuotaAntes: 200000, cuotaDespues: 120000 });
  assert.equal(cuotaDe(2000000, 2.5), 50000);
});

import { estadoPrestamo as est2, validarPrestamo as valP2 } from "../js/motor.js";
const PX = { id: "x", deudorId: "d", capitalInicial: 10000000, tasaMensual: 2, fechaDesembolso: "2026-01-15", fechaPrimerCobro: "2026-01-15" };
const mv = (id, tipo, fecha, valor, c) => ({ id, prestamoId: "x", tipo, fecha, valor, createdAt: c });
test("proximoCobro.porPagar descuenta el saldo a favor", () => {
  // Interés 200k pagado el 15/02 y luego abono 4M el mismo día → cuota 120k, 80k a favor.
  const movs = [mv("a", "interes", "2026-01-15", 200000, 1), mv("b", "interes", "2026-02-15", 200000, 2), mv("c", "capital", "2026-02-15", 4000000, 3)];
  const e = est2(PX, movs, "2026-03-13");
  assert.equal(e.proximoCobro.cuota, 120000);
  assert.equal(e.proximoCobro.porPagar, 40000);
  assert.equal(est2(PX, movs, "2026-03-15").interesHoy, 40000);
});
test("validarPrestamo con movimientos: capital menor que abonos y desembolso posterior a pagos", () => {
  const movs = [mv("a", "interes", "2026-01-15", 200000, 1), mv("c", "capital", "2026-02-15", 4000000, 2)];
  assert.ok(valP2({ ...PX, capitalInicial: 3000000 }, movs).capitalInicial);
  assert.ok(valP2({ ...PX, fechaDesembolso: "2026-02-01", fechaPrimerCobro: "2026-02-01" }, movs).fechaDesembolso);
  assert.deepEqual(valP2(PX, movs), {});
});

import { excesoPorAbono, estadoPrestamo as est3 } from "../js/motor.js";
describe("excesoPorAbono (abono el día del cobro ya pagado)", () => {
  const p = { id: "y", deudorId: "d", capitalInicial: 1000, tasaMensual: 1, fechaDesembolso: "2026-01-15", fechaPrimerCobro: "2026-01-15" };
  const mv = (id, tipo, fecha, valor, c) => ({ id, prestamoId: "y", tipo, fecha, valor, createdAt: c });
  const base = [mv("a", "interes", "2026-01-15", 10, 1), mv("b", "interes", "2026-02-15", 10, 2)];
  test("ejemplo del usuario: pagó $10, abona $100 → sobra $1 y se corrige el pago a $9", () => {
    const r = excesoPorAbono(p, base, [mv("__n", "capital", "2026-02-15", 100, 3)]);
    assert.deepEqual(r, { fecha: "2026-02-15", cuotaAntes: 10, cuotaDespues: 9, pagado: 10, exceso: 1,
      ajustes: [{ id: "b", valorAntes: 10, valorNuevo: 9 }],
      capital: { extra: 1, ajustes: [{ id: "b", valorAntes: 10, valorNuevo: 9 }] } });
    const corregido = [base[0], { ...base[1], valor: 9 }, mv("c", "capital", "2026-02-15", 100, 3)];
    const e = est3(p, corregido, "2026-02-15");
    assert.equal(e.saldoFavor, 0); assert.equal(e.interesPendiente, 0); assert.equal(e.proximoCobro.porPagar, 9);
  });
  test("pago mixto bien repartido ($9 + $100) no genera exceso", () => {
    assert.equal(excesoPorAbono(p, [base[0]], [mv("__i", "interes", "2026-02-15", 9, 3), mv("__c", "capital", "2026-02-15", 100, 3)]), null);
  });
  test("mixto mal repartido ($10 + $100) ajusta el interés nuevo", () => {
    const r = excesoPorAbono(p, [base[0]], [mv("__i", "interes", "2026-02-15", 10, 3), mv("__c", "capital", "2026-02-15", 100, 3)]);
    assert.deepEqual(r.ajustes, [{ id: "__i", valorAntes: 10, valorNuevo: 9 }]);
  });
  test("abono a mitad de periodo no genera exceso", () => {
    assert.equal(excesoPorAbono(p, base, [mv("__n", "capital", "2026-03-01", 100, 3)]), null);
  });
  test("abono de todo el capital el día del cobro: el interés pagado sobra completo", () => {
    const r = excesoPorAbono(p, base, [mv("__n", "capital", "2026-02-15", 1000, 3)]);
    assert.equal(r.cuotaDespues, 0); assert.equal(r.exceso, 10);
    assert.deepEqual(r.ajustes, [{ id: "b", valorAntes: 10, valorNuevo: 0 }]);
  });
});

test("excesoPorAbono: sumar al abono no deja saldo a favor (demo p1, abono 1M el 15/03)", async () => {
  const { DEMO } = await import("../js/demo.js");
  const p = DEMO.prestamos.p1, movs = Object.values(DEMO.movimientos);
  const r = excesoPorAbono(p, movs, [{ id: "__n", prestamoId: "p1", tipo: "capital", fecha: "2026-03-15", valor: 1000000, createdAt: 99 }]);
  assert.equal(r.exceso, 20000);
  const abono = 1000000 + r.capital.extra;
  const ajustados = movs.map(m => { const a = r.capital.ajustes.find(x => x.id === m.id); return a ? { ...m, valor: a.valorNuevo } : m; });
  const e = est3(p, [...ajustados, { id: "n", prestamoId: "p1", tipo: "capital", fecha: "2026-03-15", valor: abono, createdAt: 99 }], "2026-03-20");
  assert.equal(e.saldoFavor, 0); assert.equal(e.interesPendiente, 0);
  assert.equal(abono + r.capital.ajustes[0].valorNuevo, 1000000 + 120000);
});
