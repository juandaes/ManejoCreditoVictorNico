# Propuesta: caja y balance de recaudo

## Por qué
Al validar la app faltó algo importante: saber **dónde está el dinero** que se recauda (cuenta en un banco o efectivo
guardado en un lugar) y tener un **balance** de lo recaudado en intereses y en capital, que se pueda compartir por WhatsApp.

## Qué cambia
- **Cuentas (lugares del dinero):** banco (entidad y tipo de cuenta) o efectivo (dónde se guarda), con saldo inicial.
- **Cada pago indica dónde se recibió.** Los pagos que ya existen quedan "Sin asignar" y se pueden editar.
- **Cada préstamo puede indicar de dónde salió el dinero** (salida de esa cuenta en la fecha de desembolso).
- **Operaciones de caja:** retiros o gastos, ingresos (aportes) y **traslados** entre cuentas (no cuentan como recaudo).
- **Balance:** por periodo elegible (este mes por defecto, mes anterior, este año, todo o rango): recaudado en intereses
  y capital, y por cada cuenta saldo anterior, entradas, salidas y saldo actual.
- **Compartir:** imagen del balance y texto para WhatsApp. Los recibos muestran dónde se recibió el pago.

## Fuera de alcance
- Conciliación con extractos bancarios, varias monedas, categorías de gastos.

## Impacto
- Capacidad nueva `caja`; requisitos nuevos en `pagos` y `compartir`.
- Datos nuevos en Firebase: `cuentas`, `caja` y el campo `cuentaId` en `movimientos` y `prestamos` (opcional,
  compatible con lo existente: no hace falta migración).
- Archivos: `js/caja.js` (nuevo, puro), `js/datos.js`, `js/compartir.js`, `js/demo.js`, `index.html` (pestaña **Caja**).
