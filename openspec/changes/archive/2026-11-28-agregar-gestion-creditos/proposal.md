# Propuesta: agregar gestión de créditos

## Por qué
Hoy los préstamos a Victor y Nico se llevan a mano. Es difícil saber cuánto interés toca cobrar
cada mes, sobre todo después de un abono a capital, y qué meses quedaron sin pagar.
ControlDeCargas ya probó un esquema simple (un solo HTML + Firebase) que funciona bien en el teléfono.
Lo reutilizamos con una UX más clara, centrada en "¿quién me debe qué y cuándo?".

## Qué cambia
- **Deudores y préstamos**: varios deudores, cada uno con uno o más préstamos (capital, tasa mensual,
  fecha de desembolso, día de pago).
- **Cálculo de intereses anticipados**: cada periodo mensual se cobra al inicio, sobre el capital vigente
  ese día. Un abono a capital baja la cuota desde el siguiente cobro. El interés no pagado se acumula
  como vencido y no genera más interés (no se capitaliza).
- **Pagos**: registrar pagos de intereses (se aplican al periodo más antiguo pendiente) y abonos a capital,
  o un pago mixto que se reparte entre los dos. Se pueden editar y anular.
- **Recordatorios**: un panel "Por cobrar" con lo que vence hoy, lo próximo y lo vencido, y un botón
  que abre WhatsApp con el mensaje de cobro ya escrito.
- **Compartir**: una imagen del estado de cuenta del préstamo o del recibo de un pago, para enviar por WhatsApp.
- **Almacenamiento**: Firebase Realtime Database con login anónimo en `creditos/main`, igual que ControlDeCargas.

## Fuera de alcance (por ahora)
- Enlace de solo lectura para el deudor y respaldo/importación JSON (no se pidieron; se pueden agregar después).
- Recargos por mora, capitalización de intereses, amortización con cuota fija.
- Notificaciones push o automáticas (requieren backend).
- Multiusuario con permisos.

## Impacto
- Capacidades nuevas: `deudores-prestamos`, `calculo-intereses`, `pagos`, `recordatorios`, `compartir`, `almacenamiento`.
- Archivos nuevos: `index.html`, `README.md`, `tests/` (pruebas del motor de cálculo).
- Firebase: agregar la regla para la ruta `creditos` (ver `design.md`).
