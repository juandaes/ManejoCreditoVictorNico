// Pruebas del backend en memoria de js/datos.js (sin red).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as datos from "../js/datos.js";
import { DEMO } from "../js/demo.js";

let ultimo = null;
const tick = () => new Promise(r => setTimeout(r, 5));

beforeEach(async () => {
  ultimo = null;
  await datos.conectar({ demo: true, onDatos: d => { ultimo = d; }, onError: () => {}, onConexion: () => {} });
  await tick();
});

test("conectar en demo entrega los datos de ejemplo con id y config", () => {
  assert.ok(ultimo);
  assert.equal(Object.keys(ultimo.deudores).length, 2);
  assert.equal(ultimo.deudores.d1.id, "d1");
  assert.equal(ultimo.prestamos.p2.capitalInicial, 5000000);
  assert.equal(ultimo.config.diasAviso, 3);
});

test("la demo trabaja sobre una copia (no muta DEMO)", async () => {
  await datos.guardarDeudor({ id: "d1", nombre: "Cambiado" });
  await tick();
  assert.equal(DEMO.deudores.d1.nombre, "Victor");
});

test("crear y editar deudor conserva createdAt y no guarda id dentro", async () => {
  const id = await datos.guardarDeudor({ nombre: "Ana", telefono: "+573000000000" });
  await tick();
  assert.equal(ultimo.deudores[id].nombre, "Ana");
  assert.equal(ultimo.deudores[id].id, id);
  const creado = ultimo.deudores[id].createdAt;
  assert.ok(creado > 0);
  await datos.guardarDeudor({ ...ultimo.deudores[id], nombre: "Ana María", createdAt: undefined });
  await tick();
  assert.equal(ultimo.deudores[id].nombre, "Ana María");
  assert.equal(ultimo.deudores[id].createdAt, creado);
});

test("guardarPrestamo usa la fecha de desembolso como primer cobro por defecto", async () => {
  const id = await datos.guardarPrestamo({ deudorId: "d1", capitalInicial: 1000000, tasaMensual: 2, fechaDesembolso: "2026-03-01" });
  await tick();
  assert.equal(ultimo.prestamos[id].fechaPrimerCobro, "2026-03-01");
});

test("eliminar deudor borra en cascada y restaurar lo devuelve", async () => {
  const snap = await datos.eliminarDeudor("d2");
  await tick();
  assert.equal(ultimo.deudores.d2, undefined);
  assert.equal(ultimo.prestamos.p2, undefined);
  assert.equal(ultimo.prestamos.p3, undefined);
  assert.equal(ultimo.movimientos.m5, undefined);
  assert.equal(ultimo.movimientos.m7, undefined);
  assert.ok(ultimo.prestamos.p1 && ultimo.movimientos.m1, "no toca lo de otros deudores");
  assert.equal(Object.keys(snap).length, 1 + 2 + 3);
  await datos.restaurar(snap);
  await tick();
  assert.equal(ultimo.deudores.d2.nombre, "Nico");
  assert.equal(ultimo.prestamos.p3.nombre, "Moto");
  assert.equal(ultimo.movimientos.m6.nota, "parcial");
});

test("eliminar préstamo borra sus movimientos y se puede deshacer", async () => {
  const snap = await datos.eliminarPrestamo("p1");
  await tick();
  assert.equal(ultimo.prestamos.p1, undefined);
  for (const m of ["m1", "m2", "m3", "m4"]) assert.equal(ultimo.movimientos[m], undefined);
  assert.ok(ultimo.movimientos.m5);
  await datos.restaurar(snap);
  await tick();
  assert.equal(ultimo.movimientos.m2.valor, 4000000);
});

test("pago mixto crea dos movimientos con el mismo grupoId", async () => {
  const ids = await datos.guardarMovimientos([
    { prestamoId: "p2", tipo: "interes", fecha: "2026-03-20", valor: 250000 },
    { prestamoId: "p2", tipo: "capital", fecha: "2026-03-20", valor: 1000000 },
  ]);
  await tick();
  assert.equal(ids.length, 2);
  const [a, b] = ids.map(id => ultimo.movimientos[id]);
  assert.ok(a.grupoId);
  assert.equal(a.grupoId, b.grupoId);
  assert.equal(a.tipo, "interes");
  assert.equal(b.valor, 1000000);
});

test("un solo movimiento queda sin grupo; editar conserva grupoId y createdAt", async () => {
  const [id] = await datos.guardarMovimientos([{ prestamoId: "p3", tipo: "interes", fecha: "2026-03-22", valor: 50000 }]);
  await tick();
  assert.equal(ultimo.movimientos[id].grupoId, null);
  await datos.guardarMovimientos([{ ...ultimo.movimientos.m3, valor: 130000, grupoId: undefined, createdAt: undefined }]);
  await tick();
  assert.equal(ultimo.movimientos.m3.valor, 130000);
  assert.equal(ultimo.movimientos.m3.grupoId, "g1");
  assert.equal(ultimo.movimientos.m3.createdAt, 3);
});

test("eliminar movimiento y deshacer", async () => {
  const snap = await datos.eliminarMovimiento("m2");
  await tick();
  assert.equal(ultimo.movimientos.m2, undefined);
  await datos.restaurar(snap);
  await tick();
  assert.equal(ultimo.movimientos.m2.tipo, "capital");
});

test("guardarConfig mezcla con lo existente", async () => {
  await datos.guardarConfig({ diasAviso: 5 });
  await tick();
  assert.equal(ultimo.config.diasAviso, 5);
  assert.equal(ultimo.config.prestamista, "Juan");
});

test("eliminarMovimientos borra un pago mixto en una escritura y se puede restaurar", async () => {
  const D = await import("../js/datos.js");
  let ultimo; await D.conectar({ demo: true, onDatos: d => (ultimo = d), onError() {}, onConexion() {} });
  const snap = await D.eliminarMovimientos(["m2", "m3"]);
  await new Promise(r => setTimeout(r, 5));
  assert.ok(!ultimo.movimientos.m2 && !ultimo.movimientos.m3);
  await D.restaurar(snap); await new Promise(r => setTimeout(r, 5));
  assert.ok(ultimo.movimientos.m2 && ultimo.movimientos.m3);
});

// ---- Caja ----
test("demo entrega cuentas y caja con id", () => {
  assert.equal(ultimo.cuentas.c1.nombre, "Bancolombia ahorros");
  assert.equal(ultimo.cuentas.c1.id, "c1");
  assert.equal(ultimo.caja.o1.tipo, "traslado");
  assert.equal(ultimo.caja.o1.id, "o1");
  assert.equal(ultimo.movimientos.m1.cuentaId, "c1");
});

test("guardarCuenta: crear con valores por defecto y principal exclusiva", async () => {
  const id = await datos.guardarCuenta({ nombre: "Nequi", tipo: "banco", fechaSaldoInicial: "2026-03-01", principal: true });
  await tick();
  const c = ultimo.cuentas[id];
  assert.equal(c.saldoInicial, 0);
  assert.equal(c.archivada, false);
  assert.equal(c.principal, true);
  assert.equal(ultimo.cuentas.c1.principal, false);
  assert.equal(ultimo.cuentas.c1.nombre, "Bancolombia ahorros");
  assert.ok(c.createdAt > 0);
});

test("guardarCuenta: editar conserva createdAt y permite archivar", async () => {
  await datos.guardarCuenta({ ...ultimo.cuentas.c2, archivada: true });
  await tick();
  assert.equal(ultimo.cuentas.c2.archivada, true);
  assert.equal(ultimo.cuentas.c2.createdAt, 2);
});

test("eliminarCuenta en uso lanza error; sin uso se borra y se puede restaurar", async () => {
  await assert.rejects(datos.eliminarCuenta("c1"), /archívala/);
  const id = await datos.guardarCuenta({ nombre: "Sin uso", tipo: "efectivo", fechaSaldoInicial: "2026-03-01" });
  await tick();
  const snap = await datos.eliminarCuenta(id);
  await tick();
  assert.equal(ultimo.cuentas[id], undefined);
  await datos.restaurar(snap);
  await tick();
  assert.equal(ultimo.cuentas[id].nombre, "Sin uso");
});

test("eliminarCuenta: en uso solo como destino de traslado también lanza error", async () => {
  const id = await datos.guardarCuenta({ nombre: "Destino", tipo: "banco", fechaSaldoInicial: "2026-03-01" });
  await datos.guardarOperacion({ tipo: "traslado", fecha: "2026-03-05", valor: 1000, cuentaId: "c1", cuentaDestinoId: id });
  await tick();
  await assert.rejects(datos.eliminarCuenta(id), /archívala/);
});

test("guardarOperacion y eliminarOperacion con deshacer", async () => {
  const id = await datos.guardarOperacion({ tipo: "retiro", fecha: "2026-03-12", valor: 50000, cuentaId: "c2", concepto: "Taxi", cuentaDestinoId: "c1" });
  await tick();
  assert.equal(ultimo.caja[id].valor, 50000);
  assert.equal(ultimo.caja[id].cuentaDestinoId, undefined, "solo los traslados guardan destino");
  const snap = await datos.eliminarOperacion(id);
  await tick();
  assert.equal(ultimo.caja[id], undefined);
  await datos.restaurar(snap);
  await tick();
  assert.equal(ultimo.caja[id].concepto, "Taxi");
});

test("cuentaId null o ausente en movimientos y préstamos no rompe", async () => {
  const [a, b] = await datos.guardarMovimientos([
    { prestamoId: "p1", tipo: "interes", fecha: "2026-03-20", valor: 1000, cuentaId: null },
    { prestamoId: "p1", tipo: "capital", fecha: "2026-03-20", valor: 1000, cuentaId: undefined },
  ]);
  const pid = await datos.guardarPrestamo({ deudorId: "d1", capitalInicial: 1000, tasaMensual: 1, fechaDesembolso: "2026-03-01", cuentaId: undefined });
  await tick();
  assert.ok(!ultimo.movimientos[a].cuentaId);
  assert.ok(!("cuentaId" in ultimo.movimientos[b]));
  assert.ok(!("cuentaId" in ultimo.prestamos[pid]));
});

test("eliminarDeudor no toca cuentas ni caja", async () => {
  await datos.eliminarDeudor("d1");
  await tick();
  assert.ok(ultimo.cuentas.c1);
  assert.equal(Object.keys(ultimo.caja).length, 2);
});

test("restaurar una cuenta principal desmarca la principal actual", async () => {
  const D = await import("../js/datos.js");
  let ultimo; await D.conectar({ demo: true, onDatos: d => (ultimo = d), onError() {}, onConexion() {} });
  const id = await D.guardarCuenta({ nombre: "Temporal", tipo: "efectivo", saldoInicial: 0, fechaSaldoInicial: "2026-01-01", principal: true });
  await new Promise(r => setTimeout(r, 5));
  const snap = await D.eliminarCuenta(id);
  await D.guardarCuenta({ ...ultimo.cuentas.c1, principal: true });
  await D.restaurar(snap); await new Promise(r => setTimeout(r, 5));
  const principales = Object.values(ultimo.cuentas).filter(c => c.principal).map(c => c.id);
  assert.deepEqual(principales, [id]);
});
