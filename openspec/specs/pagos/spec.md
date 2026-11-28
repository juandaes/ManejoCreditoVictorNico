# Especificación: pagos

## Purpose

Registrar los pagos de intereses y los abonos a capital (o ambos en un pago mixto), indicando en qué cuenta se recibieron, con edición, anulación e historial.

## Requirements

### Requirement: Registrar pagos
La app SHALL registrar pagos de tipo Interés, Capital o Mixto con fecha (por defecto hoy), valor, referencia y nota opcionales.

#### Scenario: Pago de interés
- **WHEN** el usuario registra un pago de interés de $200.000 el 15/02/2026
- **THEN** el periodo del 15/02 queda marcado como pagado en la línea de tiempo

#### Scenario: Pago mixto
- **WHEN** hay $200.000 de interés pendiente y el usuario registra un pago mixto de $1.200.000
- **THEN** la app propone $200.000 a interés y $1.000.000 a capital, y deja ajustar la repartición
- **AND** al guardar se crean dos movimientos con el mismo `grupoId`

#### Scenario: Valores rápidos
- **WHEN** el usuario abre el formulario de pago
- **THEN** tiene botones para llenar el valor con "Cuota" o "Todo lo pendiente"

### Requirement: Editar y anular pagos
La app SHALL permitir editar o eliminar un movimiento, y después SHALL recalcular periodos, cuotas y saldos.

#### Scenario: Eliminar un abono
- **WHEN** el usuario elimina un abono a capital de $4.000.000
- **THEN** el capital y las cuotas posteriores vuelven a calcularse sin ese abono, y aparece un toast con "Deshacer"

### Requirement: Historial del préstamo
El detalle del préstamo SHALL mostrar una línea de tiempo con los periodos (pagado, parcial, pendiente o vencido) y los movimientos, ordenados por fecha.

#### Scenario: Ver historial
- **WHEN** el usuario abre un préstamo con 3 periodos y 2 pagos
- **THEN** ve los 5 eventos en orden y cada uno indica su valor y su estado

### Requirement: Lugar donde se recibe el pago
Cada pago (interés, capital o mixto) SHALL indicar en qué cuenta se recibió, con la última cuenta usada en ese préstamo (o la principal) como valor por defecto, y la opción "Sin asignar".

#### Scenario: Pago recibido en efectivo
- **WHEN** el usuario registra un pago de interés de $120.000 y elige "Efectivo casa"
- **THEN** el pago queda asociado a esa cuenta y suma $120.000 a su saldo

#### Scenario: Pago mixto
- **WHEN** se registra un pago mixto
- **THEN** las dos partes (interés y capital) quedan en la misma cuenta elegida
