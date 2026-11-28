## ADDED Requirements

### Requirement: Lugar donde se recibe el pago
Cada pago (interés, capital o mixto) SHALL indicar en qué cuenta se recibió, con la última cuenta usada en ese préstamo (o la principal) como valor por defecto, y la opción "Sin asignar".

#### Scenario: Pago recibido en efectivo
- **WHEN** el usuario registra un pago de interés de $120.000 y elige "Efectivo casa"
- **THEN** el pago queda asociado a esa cuenta y suma $120.000 a su saldo

#### Scenario: Pago mixto
- **WHEN** se registra un pago mixto
- **THEN** las dos partes (interés y capital) quedan en la misma cuenta elegida
