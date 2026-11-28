# Especificación: recordatorios

## Purpose

Mostrar qué cobros están vencidos, vencen hoy o están próximos, y enviar el mensaje de cobro por WhatsApp.

## Requirements

### Requirement: Panel Por cobrar
La pantalla inicial SHALL mostrar los cobros agrupados en Vencido, Hoy y Próximos (vencen en los siguientes `diasAviso` días, 3 por defecto), con totales de capital prestado, interés del mes e interés vencido.

#### Scenario: Cobro vencido
- **WHEN** un periodo del 15/02 sigue sin pagar y hoy es 20/02
- **THEN** aparece en "Vencido" con "5 días de atraso" y un chip rojo

#### Scenario: Sin cobros
- **WHEN** no hay nada vencido ni próximo
- **THEN** se muestra un estado vacío "Todo al día" con la fecha del siguiente cobro

### Requirement: Contador de pendientes
La app SHALL mostrar en la pestaña Por cobrar y en el título del documento el número de cobros vencidos o del día.

#### Scenario: Contador
- **WHEN** hay 2 cobros vencidos y 1 de hoy
- **THEN** la pestaña muestra "3" y el título empieza por "(3)"

### Requirement: Mensaje de cobro por WhatsApp
La app SHALL abrir WhatsApp (`wa.me`) con un mensaje armado desde la plantilla de Ajustes, reemplazando `{nombre}`, `{periodo}`, `{valor}`, `{pendiente}` y `{fecha}`.

#### Scenario: Enviar recordatorio
- **WHEN** el usuario toca "WhatsApp" en el cobro de Victor
- **THEN** se abre `https://wa.me/573001234567?text=...` con el mensaje lleno

#### Scenario: Deudor sin teléfono
- **WHEN** el deudor no tiene teléfono
- **THEN** se abre WhatsApp sin destinatario para que el usuario lo elija, o se copia el mensaje
