import { test } from "node:test";
import assert from "node:assert/strict";
import { textoBalance } from "../js/compartir.js";
import { DEMO } from "../js/demo.js";

// Balance de marzo 2026 construido a mano con los valores esperados de js/demo.js.
export const BALANCE_MARZO = {
  desde: "2026-03-01", hasta: "2026-03-31",
  cuentas: [
    { cuenta: DEMO.cuentas.c1, saldoAnterior: 9320000, entradas: { interes: 0, capital: 0, ingresos: 0, trasladosEntrada: 400000 },
      salidas: { desembolsos: 0, retiros: 300000, trasladosSalida: 0 }, saldoFinal: 9420000, flujos: [] },
    { cuenta: DEMO.cuentas.c2, saldoAnterior: 1200000, entradas: { interes: 120000, capital: 0, ingresos: 0, trasladosEntrada: 0 },
      salidas: { desembolsos: 0, retiros: 0, trasladosSalida: 400000 }, saldoFinal: 920000, flujos: [] },
  ],
  sinAsignar: { interes: 0, capital: 0, n: 0, movimientos: [] },
  totales: { interes: 120000, capital: 0, recaudado: 120000, desembolsos: 0, retiros: 300000, ingresos: 0, saldo: 10340000 },
};

test("textoBalance: resumen de marzo para WhatsApp", () => {
  const t = textoBalance({ balance: BALANCE_MARZO, etiqueta: "Marzo 2026", config: { prestamista: "Juan" }, hoy: "2026-03-20" });
  assert.match(t, /^\*Balance de recaudo\* — Marzo 2026/);
  assert.ok(t.includes("Recaudado: *$ 120.000*"));
  assert.ok(t.includes("• Bancolombia ahorros · Cta. ahorros ****1234 (Banco): *$ 9.420.000* (+$ 400.000 / −$ 300.000)"));
  assert.ok(t.includes("• Efectivo casa · Caja fuerte (Efectivo): *$ 920.000*"));
  assert.ok(t.includes("Total en cuentas: *$ 10.340.000*"));
  assert.ok(t.includes("Salidas del periodo: retiros y gastos $ 300.000"));
  assert.ok(!t.includes("Sin asignar"));
  assert.ok(t.endsWith("— Juan"));
});

test("textoBalance: sin asignar y saldo negativo", () => {
  const b = structuredClone(BALANCE_MARZO);
  b.sinAsignar = { interes: 50000, capital: 0, n: 1, movimientos: [] };
  b.cuentas[1].saldoFinal = -80000;
  const t = textoBalance({ balance: b, etiqueta: "", config: {}, hoy: "2026-03-20" });
  assert.ok(t.includes("• Sin asignar: $ 50.000 (1 pago)"));
  assert.ok(t.includes("*−$ 80.000*"));
});

test("textoBalance: periodo pasado muestra saldo al cierre", () => {
  const b = { ...BALANCE_MARZO, desde: "2026-02-01", hasta: "2026-02-28" };
  const t = textoBalance({ balance: b, etiqueta: "Febrero 2026", config: {}, hoy: "2026-03-20" });
  assert.ok(t.includes("*Saldo por cuenta al 28/02/2026*"));
});
