## ADDED Requirements

### Requirement: Compartir el balance de recaudo
La app SHALL generar una imagen del balance del periodo elegido (recaudado en intereses y capital, saldos por cuenta, salidas y "Sin asignar") y compartirla por WhatsApp con un texto de resumen.

#### Scenario: Compartir balance del mes
- **WHEN** el usuario toca "Compartir balance" en Caja con el periodo "Este mes"
- **THEN** se abre la hoja de compartir con la imagen del balance y un texto con el total recaudado y el saldo por cuenta

### Requirement: Lugar en el recibo
El recibo de un pago SHALL mostrar en qué cuenta se recibió.

#### Scenario: Recibo con cuenta
- **WHEN** se comparte el recibo de un pago recibido en "Bancolombia ahorros"
- **THEN** la imagen muestra "Recibido en: Bancolombia ahorros"
