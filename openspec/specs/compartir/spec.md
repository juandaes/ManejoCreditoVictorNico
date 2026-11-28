# Especificación: compartir

## Purpose

Generar imágenes del estado de cuenta, de los recibos de pago y del balance de caja, y compartirlas por WhatsApp.

## Requirements

### Requirement: Imagen del estado de cuenta
La app SHALL generar una imagen PNG con el estado de cuenta de un préstamo (deudor, capital pendiente, tasa, cuota actual, periodos recientes con su estado, vencido y total pendiente) y compartirla.

#### Scenario: Compartir en el teléfono
- **WHEN** el usuario toca "Compartir estado de cuenta" en un navegador que permite compartir archivos
- **THEN** se abre la hoja de compartir del sistema con la imagen y un texto de resumen

#### Scenario: Navegador sin compartir archivos
- **WHEN** el navegador no permite `navigator.share` con archivos
- **THEN** la imagen se descarga y se abre WhatsApp con el texto de resumen

### Requirement: Recibo de pago
La app SHALL generar una imagen de recibo de cada pago con la fecha, el valor, cómo se aplicó (interés de qué periodos o abono a capital) y el capital que queda.

#### Scenario: Recibo de abono
- **WHEN** el usuario comparte el recibo de un abono de $4.000.000
- **THEN** la imagen muestra el capital anterior, el abono, el nuevo capital y la nueva cuota mensual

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
