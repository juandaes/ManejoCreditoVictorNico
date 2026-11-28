// Datos de ejemplo para el modo ?demo y para las pruebas. Hoy de referencia: 2026-03-20.
export const HOY_DEMO = "2026-03-20";
export const DEMO = {
  config: { titulo: "Créditos", prestamista: "Juan", diasAviso: 3,
    plantillaCobro: "Hola {nombre}, te recuerdo el pago de intereses de {periodo}: {valor}. Total pendiente: {pendiente}." },
  deudores: {
    d1: { id: "d1", nombre: "Victor", telefono: "+573001234567", notas: "", createdAt: 1 },
    d2: { id: "d2", nombre: "Nico", telefono: "+573109876543", notas: "", createdAt: 2 },
  },
  prestamos: {
    // Al día, con un abono a capital el día del cobro (cuota 200.000 → 120.000)
    p1: { id: "p1", deudorId: "d1", capitalInicial: 10000000, tasaMensual: 2, fechaDesembolso: "2026-01-15",
          fechaPrimerCobro: "2026-01-15", nombre: "Préstamo carro", notas: "", cerrado: false, cuentaId: "c1", createdAt: 1 },
    // En mora: dos meses sin pagar y un pago parcial
    p2: { id: "p2", deudorId: "d2", capitalInicial: 5000000, tasaMensual: 3, fechaDesembolso: "2026-01-10",
          fechaPrimerCobro: "2026-01-10", nombre: "", notas: "", cerrado: false, cuentaId: "c1", createdAt: 2 },
    // Vence pronto (día 22), día 31 → fin de mes
    p3: { id: "p3", deudorId: "d2", capitalInicial: 2000000, tasaMensual: 2.5, fechaDesembolso: "2026-02-22",
          fechaPrimerCobro: "2026-02-22", nombre: "Moto", notas: "", cerrado: false, cuentaId: "c2", createdAt: 3 },
  },
  movimientos: {
    m1: { id: "m1", prestamoId: "p1", tipo: "interes", fecha: "2026-01-15", valor: 200000, referencia: "Nequi", nota: "", grupoId: null, cuentaId: "c1", createdAt: 1 },
    m2: { id: "m2", prestamoId: "p1", tipo: "capital", fecha: "2026-02-15", valor: 4000000, referencia: "Bancolombia", nota: "", grupoId: "g1", cuentaId: "c1", createdAt: 2 },
    m3: { id: "m3", prestamoId: "p1", tipo: "interes", fecha: "2026-02-15", valor: 120000, referencia: "Bancolombia", nota: "", grupoId: "g1", cuentaId: "c1", createdAt: 3 },
    m4: { id: "m4", prestamoId: "p1", tipo: "interes", fecha: "2026-03-15", valor: 120000, referencia: "", nota: "", grupoId: null, cuentaId: "c2", createdAt: 4 },
    m5: { id: "m5", prestamoId: "p2", tipo: "interes", fecha: "2026-01-10", valor: 150000, referencia: "", nota: "", grupoId: null, cuentaId: "c2", createdAt: 5 },
    m6: { id: "m6", prestamoId: "p2", tipo: "interes", fecha: "2026-02-20", valor: 50000, referencia: "", nota: "parcial", grupoId: null, cuentaId: null, createdAt: 6 },
    m7: { id: "m7", prestamoId: "p3", tipo: "interes", fecha: "2026-02-22", valor: 50000, referencia: "", nota: "", grupoId: null, cuentaId: "c2", createdAt: 7 },
  },
  cuentas: {
    c1: { id: "c1", nombre: "Bancolombia ahorros", tipo: "banco", detalle: "Cta. ahorros ****1234", saldoInicial: 20000000,
          fechaSaldoInicial: "2026-01-01", principal: true, archivada: false, createdAt: 1 },
    c2: { id: "c2", nombre: "Efectivo casa", tipo: "efectivo", detalle: "Caja fuerte", saldoInicial: 3000000,
          fechaSaldoInicial: "2026-01-01", principal: false, archivada: false, createdAt: 2 },
  },
  caja: {
    o1: { id: "o1", tipo: "traslado", fecha: "2026-03-01", valor: 400000, cuentaId: "c2", cuentaDestinoId: "c1", concepto: "Consignación", createdAt: 1 },
    o2: { id: "o2", tipo: "retiro", fecha: "2026-03-10", valor: 300000, cuentaId: "c1", concepto: "Gastos", createdAt: 2 },
  },
};
// Caja esperada, periodo marzo 2026 (2026-03-01 a 2026-03-31):
// c1: saldoAnterior 9.320.000 (20M − 5M p2 − 10M p1 + 200k m1 + 4M m2 + 120k m3); entradas traslado 400k; salidas retiro 300k → saldoFinal 9.420.000
// c2: saldoAnterior 1.200.000 (3M + 150k m5 − 2M p3 + 50k m7); entradas interés 120k (m4); salidas traslado 400k → saldoFinal 920.000
// Recaudado marzo: interés 120.000, capital 0. Sin asignar en marzo: 0. Todo el historial: sin asignar interés 50.000 (m6, 1 pago);
// recaudado total: interés 690.000 (200k+120k+120k+150k+50k+50k), capital 4.000.000.
// Resultados esperados con HOY_DEMO:
// p1: capital 6.000.000, cuota 120.000, al día, próximo cobro 2026-04-15.
// p2: periodos 10/01, 10/02, 10/03 de 150.000; pagado 200.000 → vencido 250.000, en mora, 38 días de atraso (desde 10/02).
// p3: cobro 22/02 pagado; próximo 2026-03-22 (en 2 días) → vence-pronto, cuota 50.000.
