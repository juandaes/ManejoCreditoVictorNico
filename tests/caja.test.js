import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { balanceCaja, saldoCuenta, periodosPredefinidos, etiquetaPeriodo, validarCuenta, validarOperacion,
  cuentaEnUso, cuentaPorDefecto } from "../js/caja.js";
import { DEMO } from "../js/demo.js";

const copia = () => structuredClone(DEMO);
const cuentaDe = (b, id) => b.cuentas.find(c => c.cuenta.id === id);

describe("balanceCaja con datos de ejemplo", () => {
  test("marzo 2026 (valores comentados en js/demo.js)", () => {
    const b = balanceCaja(DEMO, "2026-03-01", "2026-03-31");
    const c1 = cuentaDe(b, "c1"), c2 = cuentaDe(b, "c2");
    assert.equal(c1.saldoAnterior, 9320000);
    assert.deepEqual(c1.entradas, { interes: 0, capital: 0, ingresos: 0, trasladosEntrada: 400000 });
    assert.deepEqual(c1.salidas, { desembolsos: 0, retiros: 300000, trasladosSalida: 0 });
    assert.equal(c1.saldoFinal, 9420000);
    assert.equal(c2.saldoAnterior, 1200000);
    assert.deepEqual(c2.entradas, { interes: 120000, capital: 0, ingresos: 0, trasladosEntrada: 0 });
    assert.deepEqual(c2.salidas, { desembolsos: 0, retiros: 0, trasladosSalida: 400000 });
    assert.equal(c2.saldoFinal, 920000);
    assert.equal(b.totales.interes, 120000);
    assert.equal(b.totales.capital, 0);
    assert.equal(b.totales.recaudado, 120000);
    assert.equal(b.totales.retiros, 300000);
    assert.equal(b.totales.saldo, 9420000 + 920000);
    assert.deepEqual({ ...b.sinAsignar, movimientos: b.sinAsignar.movimientos.length }, { interes: 0, capital: 0, n: 0, movimientos: 0 });
    // principal primero
    assert.equal(b.cuentas[0].cuenta.id, "c1");
  });

  test("flujos del rango con descripciones y orden por fecha desc", () => {
    const b = balanceCaja(DEMO, "2026-03-01", "2026-03-31");
    const c1 = cuentaDe(b, "c1"), c2 = cuentaDe(b, "c2");
    assert.deepEqual(c1.flujos.map(f => [f.fecha, f.tipo, f.valor, f.ref]), [
      ["2026-03-10", "retiro", -300000, "caja:o2"],
      ["2026-03-01", "traslado-entrada", 400000, "caja:o1"],
    ]);
    assert.equal(c1.flujos[0].descripcion, "Gastos");
    assert.equal(c1.flujos[1].descripcion, "Traslado desde Efectivo casa · Caja fuerte · Consignación");
    assert.equal(c2.flujos[0].descripcion, "Interés · Victor · Préstamo carro");
    assert.equal(c2.flujos[1].descripcion, "Traslado a Bancolombia ahorros · Cta. ahorros ****1234 · Consignación");
  });

  test("todo el historial", () => {
    const b = balanceCaja(DEMO, null, null);
    assert.equal(b.totales.interes, 690000);
    assert.equal(b.totales.capital, 4000000);
    assert.equal(b.totales.recaudado, 4690000);
    assert.equal(b.totales.desembolsos, 17000000);
    assert.equal(b.sinAsignar.interes, 50000);
    assert.equal(b.sinAsignar.capital, 0);
    assert.equal(b.sinAsignar.n, 1);
    assert.equal(b.sinAsignar.movimientos[0].id, "m6");
    const c1 = cuentaDe(b, "c1"), c2 = cuentaDe(b, "c2");
    assert.equal(c1.saldoAnterior, 0);
    assert.equal(c1.saldoFinal, 9420000);
    assert.equal(c2.saldoFinal, 920000);
    assert.ok(c1.flujos.some(f => f.tipo === "saldo-inicial" && f.valor === 20000000));
    assert.equal(cuentaDe(b, "c2").flujos.find(f => f.tipo === "desembolso").descripcion, "Desembolso · Nico · Moto");
  });

  test("saldoCuenta a una fecha", () => {
    assert.equal(saldoCuenta(DEMO, "c1", "2026-02-28"), 9320000);
    assert.equal(saldoCuenta(DEMO, "c2", "2026-03-20"), 920000);
    assert.equal(saldoCuenta(DEMO, "c1", "2025-12-31"), 0);
  });
});

describe("reglas de caja", () => {
  test("los traslados no cuentan como recaudo", () => {
    const d = copia();
    const antes = balanceCaja(d, "2026-03-01", "2026-03-31").totales.recaudado;
    d.caja.o3 = { id: "o3", tipo: "traslado", fecha: "2026-03-12", valor: 1000000, cuentaId: "c1", cuentaDestinoId: "c2", concepto: "", createdAt: 3 };
    const b = balanceCaja(d, "2026-03-01", "2026-03-31");
    assert.equal(b.totales.recaudado, antes);
    assert.equal(b.totales.saldo, 9420000 + 920000);
    assert.equal(cuentaDe(b, "c2").saldoFinal, 1920000);
  });

  test("ingreso suma a la cuenta pero no al recaudado", () => {
    const d = copia();
    d.caja.o3 = { id: "o3", tipo: "ingreso", fecha: "2026-03-05", valor: 250000, cuentaId: "c2", concepto: "Aporte", createdAt: 3 };
    const b = balanceCaja(d, "2026-03-01", "2026-03-31");
    assert.equal(cuentaDe(b, "c2").entradas.ingresos, 250000);
    assert.equal(b.totales.ingresos, 250000);
    assert.equal(b.totales.recaudado, 120000);
  });

  test("préstamo sin cuentaId no resta de ninguna cuenta", () => {
    const d = copia();
    d.prestamos.p1.cuentaId = null;
    const b = balanceCaja(d, null, null);
    assert.equal(cuentaDe(b, "c1").saldoFinal, 9420000 + 10000000);
    assert.equal(b.totales.desembolsos, 7000000);
  });

  test("pago con cuenta inexistente cuenta como sin asignar", () => {
    const d = copia();
    d.movimientos.m4.cuentaId = "borrada";
    const b = balanceCaja(d, "2026-03-01", "2026-03-31");
    assert.equal(b.sinAsignar.interes, 120000);
    assert.equal(b.totales.interes, 120000);
  });

  test("cuenta archivada: aparece solo si tiene flujos en el rango o saldo distinto de 0", () => {
    const d = copia();
    d.cuentas.c3 = { id: "c3", nombre: "Nequi", tipo: "banco", saldoInicial: 0, fechaSaldoInicial: "2026-01-01", archivada: true, createdAt: 3 };
    assert.equal(cuentaDe(balanceCaja(d, "2026-03-01", "2026-03-31"), "c3"), undefined);
    d.cuentas.c2.archivada = true;
    const b = balanceCaja(d, "2026-03-01", "2026-03-31");
    assert.ok(cuentaDe(b, "c2"), "c2 archivada con saldo sigue en el balance");
    assert.equal(b.cuentas.at(-1).cuenta.id, "c2", "archivadas al final");
  });

  test("saldo inicial dentro del rango suma al saldo final pero no a las entradas", () => {
    const d = copia();
    d.cuentas.c3 = { id: "c3", nombre: "Nequi", tipo: "banco", saldoInicial: 500000, fechaSaldoInicial: "2026-03-05", createdAt: 3 };
    const c3 = cuentaDe(balanceCaja(d, "2026-03-01", "2026-03-31"), "c3");
    assert.equal(c3.saldoAnterior, 0);
    assert.equal(c3.saldoFinal, 500000);
    assert.deepEqual(c3.entradas, { interes: 0, capital: 0, ingresos: 0, trasladosEntrada: 0 });
  });
});

describe("validaciones", () => {
  const ok = { nombre: "Nequi", tipo: "banco", saldoInicial: 0, fechaSaldoInicial: "2026-03-01" };
  test("validarCuenta", () => {
    assert.deepEqual(validarCuenta(ok, DEMO.cuentas), {});
    assert.ok(validarCuenta({ ...ok, nombre: "  " }, DEMO.cuentas).nombre);
    assert.ok(validarCuenta({ ...ok, nombre: "bancolombia AHORROS", detalle: "cta. AHORROS ****1234" }, DEMO.cuentas).detalle, "duplicado (banco + número) sin distinguir mayúsculas");
    assert.deepEqual(validarCuenta({ ...ok, nombre: "Bancolombia ahorros", detalle: "Nómina" }, DEMO.cuentas), {}, "mismo banco con otro número o alias sí se permite");
    assert.ok(validarCuenta({ ...ok, nombre: "Bancolombia ahorros", detalle: "" }, { x: { id: "x", nombre: "Bancolombia ahorros", tipo: "banco" } }).detalle, "mismo banco sin detalle pide diferenciarla");
    assert.deepEqual(validarCuenta({ ...DEMO.cuentas.c1 }, DEMO.cuentas), {}, "editar la misma cuenta no es duplicado");
    const d = copia(); d.cuentas.c2.archivada = true;
    assert.deepEqual(validarCuenta({ ...ok, nombre: "Efectivo casa" }, d.cuentas), {}, "nombre de una archivada se puede reutilizar");
    assert.ok(validarCuenta({ ...ok, tipo: "tarjeta" }, DEMO.cuentas).tipo);
    assert.ok(validarCuenta({ ...ok, saldoInicial: -5 }, DEMO.cuentas).saldoInicial);
    assert.ok(validarCuenta({ ...ok, saldoInicial: 1.5 }, DEMO.cuentas).saldoInicial);
    assert.ok(validarCuenta({ ...ok, fechaSaldoInicial: "2026-02-30" }, DEMO.cuentas).fechaSaldoInicial);
  });

  test("validarOperacion: errores", () => {
    const base = { tipo: "traslado", fecha: "2026-03-15", valor: 100000, cuentaId: "c1", cuentaDestinoId: "c2" };
    assert.deepEqual(validarOperacion(base, DEMO), { errores: {}, advertencia: null });
    assert.ok(validarOperacion({ ...base, cuentaDestinoId: "c1" }, DEMO).errores.cuentaDestinoId);
    assert.ok(validarOperacion({ ...base, cuentaDestinoId: "" }, DEMO).errores.cuentaDestinoId);
    assert.ok(validarOperacion({ ...base, valor: 0 }, DEMO).errores.valor);
    assert.ok(validarOperacion({ ...base, cuentaId: "x" }, DEMO).errores.cuentaId);
    assert.ok(validarOperacion({ ...base, tipo: "otro" }, DEMO).errores.tipo);
    assert.ok(validarOperacion({ ...base, fecha: "15/03/2026" }, DEMO).errores.fecha);
  });

  test("validarOperacion: saldo negativo da advertencia, no error", () => {
    const saldo = saldoCuenta(DEMO, "c2", "2026-03-15");
    const r = validarOperacion({ tipo: "retiro", fecha: "2026-03-15", valor: saldo + 1000, cuentaId: "c2" }, DEMO);
    assert.deepEqual(r.errores, {});
    assert.match(r.advertencia, /Efectivo casa · Caja fuerte quedará con saldo negativo/);
    assert.match(r.advertencia, /1\.000/);
    assert.equal(validarOperacion({ tipo: "retiro", fecha: "2026-03-15", valor: saldo, cuentaId: "c2" }, DEMO).advertencia, null);
    assert.equal(validarOperacion({ tipo: "ingreso", fecha: "2026-03-15", valor: 99999999, cuentaId: "c2" }, DEMO).advertencia, null);
  });

  test("validarOperacion: al editar no cuenta la operación anterior", () => {
    // o2 retira 300.000 de c1; editarla a 9.720.000 deja c1 en 0 el 10/03 (no negativo)
    const saldoSin = saldoCuenta(DEMO, "c1", "2026-03-10") + 300000;
    const r = validarOperacion({ ...DEMO.caja.o2, valor: saldoSin }, DEMO);
    assert.equal(r.advertencia, null);
  });
});

describe("cuentaEnUso y cuentaPorDefecto", () => {
  test("cuentaEnUso", () => {
    assert.equal(cuentaEnUso(DEMO, "c1"), true);
    assert.equal(cuentaEnUso(DEMO, "c2"), true);
    const d = copia();
    d.cuentas.c3 = { id: "c3", nombre: "Nequi", tipo: "banco", saldoInicial: 0, fechaSaldoInicial: "2026-01-01", createdAt: 3 };
    assert.equal(cuentaEnUso(d, "c3"), false);
    d.caja.o3 = { id: "o3", tipo: "traslado", fecha: "2026-03-12", valor: 1, cuentaId: "c1", cuentaDestinoId: "c3", createdAt: 3 };
    assert.equal(cuentaEnUso(d, "c3"), true, "destino de traslado cuenta como uso");
  });

  test("cuentaPorDefecto: último pago del préstamo, luego principal, luego null", () => {
    assert.equal(cuentaPorDefecto(DEMO, "p1"), "c2", "último pago de p1 (m4, 15/03) fue en c2");
    assert.equal(cuentaPorDefecto(DEMO, "p3"), "c2");
    assert.equal(cuentaPorDefecto(DEMO, "nuevo"), "c1", "sin pagos → principal");
    const d = copia();
    d.cuentas.c2.archivada = true;
    assert.equal(cuentaPorDefecto(d, "p1"), "c1", "cuenta del último pago archivada → principal");
    d.cuentas.c1.principal = false;
    assert.equal(cuentaPorDefecto(d, "nuevo"), null);
    // p2: último pago m6 sin cuenta; el último CON cuenta es m5 (c2)
    assert.equal(cuentaPorDefecto(DEMO, "p2"), "c2");
  });
});

describe("periodos", () => {
  test("periodosPredefinidos en marzo", () => {
    assert.deepEqual(periodosPredefinidos("2026-03-20"), [
      { id: "mes", etiqueta: "Este mes", desde: "2026-03-01", hasta: "2026-03-31" },
      { id: "mes-anterior", etiqueta: "Mes anterior", desde: "2026-02-01", hasta: "2026-02-28" },
      { id: "anio", etiqueta: "Este año", desde: "2026-01-01", hasta: "2026-12-31" },
      { id: "todo", etiqueta: "Todo", desde: null, hasta: null },
    ]);
  });
  test("en enero el mes anterior es diciembre del año previo", () => {
    const [mes, ant] = periodosPredefinidos("2027-01-05");
    assert.deepEqual([mes.desde, mes.hasta], ["2027-01-01", "2027-01-31"]);
    assert.deepEqual([ant.desde, ant.hasta], ["2026-12-01", "2026-12-31"]);
  });
  test("febrero bisiesto", () => {
    assert.equal(periodosPredefinidos("2028-02-10")[0].hasta, "2028-02-29");
  });
  test("etiquetaPeriodo", () => {
    assert.equal(etiquetaPeriodo(null, null), "Todo el historial");
    assert.equal(etiquetaPeriodo("2026-03-01", "2026-03-31"), "Marzo 2026");
    assert.equal(etiquetaPeriodo("2026-01-01", "2026-12-31"), "Año 2026");
    assert.equal(etiquetaPeriodo("2026-03-01", "2026-03-20"), "1 mar – 20 mar 2026");
    assert.equal(etiquetaPeriodo("2025-12-15", "2026-01-10"), "15 dic 2025 – 10 ene 2026");
    assert.equal(etiquetaPeriodo("2026-03-05", "2026-03-05"), "5 mar 2026");
    assert.equal(etiquetaPeriodo("2026-03-05", null), "Desde el 5 mar 2026");
  });
});

test("validarOperacion avisa si la salida deja negativa una fecha posterior", async () => {
  const { validarOperacion } = await import("../js/caja.js");
  const { DEMO } = await import("../js/demo.js");
  const r = validarOperacion({ tipo: "retiro", fecha: "2026-02-25", valor: 1100000, cuentaId: "c2" }, DEMO);
  assert.match(r.advertencia, /300\.000\) el 1 mar 2026/);
});

test("balanceCaja: una cuenta archivada va al final aunque siga marcada como principal", async () => {
  const { balanceCaja } = await import("../js/caja.js");
  const { DEMO } = await import("../js/demo.js");
  const datos = { ...DEMO, cuentas: { ...DEMO.cuentas, c1: { ...DEMO.cuentas.c1, archivada: true, principal: true } } };
  assert.deepEqual(balanceCaja(datos, "2026-03-01", "2026-03-31").cuentas.map(x => x.cuenta.id), ["c2", "c1"]);
});
