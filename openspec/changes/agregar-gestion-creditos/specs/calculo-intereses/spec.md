## ADDED Requirements

### Requirement: Periodos con interés anticipado
La app SHALL generar un periodo mensual por cada fecha de cobro (fecha del primer cobro + k meses) hasta hoy, y el interés de cada periodo SHALL vencer el día en que empieza el periodo.

#### Scenario: Primer cobro el día del desembolso
- **WHEN** un préstamo de $10.000.000 al 2 % se desembolsa el 15/01/2026 y hoy es 20/03/2026
- **THEN** hay tres periodos con cobros el 15/01, 15/02 y 15/03 de $200.000 cada uno
- **AND** el próximo cobro es el 15/04/2026

#### Scenario: Día de cobro que no existe en el mes
- **WHEN** el primer cobro es el 31/01/2026
- **THEN** los siguientes cobros son 28/02/2026, 31/03/2026 y 30/04/2026

### Requirement: Interés sobre el capital vigente
La cuota de cada periodo SHALL ser `round(capital vigente en la fecha de cobro × tasa mensual)`, donde el capital vigente descuenta todos los abonos a capital con fecha igual o anterior a la fecha de cobro.

#### Scenario: Abono antes del cobro baja la cuota de inmediato
- **WHEN** el préstamo de $10.000.000 al 2 % recibe un abono de $4.000.000 el 15/02/2026, antes de pagar el interés de ese día
- **THEN** la cuota del periodo del 15/02 es $120.000 y no $200.000

#### Scenario: Abono a mitad de periodo
- **WHEN** se abonan $4.000.000 el 01/03/2026, con cobros el día 15
- **THEN** la cuota del 15/02 sigue siendo $200.000 y la del 15/03 es $120.000

#### Scenario: Vista previa del abono
- **WHEN** el usuario escribe un abono a capital en el formulario de pago
- **THEN** antes de guardar ve "Nueva cuota mensual: $X (antes $Y)"

### Requirement: Interés no pagado se acumula sin capitalizar
El interés no pagado SHALL quedar como vencido y no SHALL generar intereses adicionales ni sumarse al capital.

#### Scenario: Dos meses sin pagar
- **WHEN** no se pagan los cobros del 15/02 ni del 15/03 de $200.000
- **THEN** hoy (20/03) el interés pendiente es $400.000, el capital sigue en $10.000.000 y los días de atraso cuentan desde el 15/02

### Requirement: Aplicación de pagos de interés en orden
Los pagos de interés SHALL aplicarse al periodo pendiente más antiguo primero, permitiendo pagos parciales, y el excedente SHALL quedar como saldo a favor para los cobros siguientes.

#### Scenario: Pago parcial
- **WHEN** hay dos periodos pendientes de $200.000 y se pagan $300.000
- **THEN** el más antiguo queda pagado y el siguiente queda parcial con $100.000 pendientes

#### Scenario: Pago adelantado
- **WHEN** no hay nada pendiente y se pagan $200.000 de interés
- **THEN** queda un saldo a favor de $200.000 que se aplica al próximo cobro

#### Scenario: Saldo a favor por abono el día del cobro
- **WHEN** el 15/02 se pagan $200.000 de interés y ese mismo día se abonan $4.000.000 al préstamo de $10.000.000 al 2 %
- **THEN** la cuota del 15/02 queda en $120.000 y sobran $80.000 a favor
- **AND** el próximo cobro (15/03) muestra $40.000 por pagar, en la app, en WhatsApp y en la imagen

### Requirement: Validaciones del cálculo
La app SHALL rechazar abonos mayores que el capital vigente en su fecha, movimientos con fecha anterior al desembolso y valores que no sean enteros positivos.

#### Scenario: Abono excesivo
- **WHEN** el capital vigente es $6.000.000 y se intenta abonar $7.000.000
- **THEN** la app no guarda y propone abonar el máximo, $6.000.000
