## ADDED Requirements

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
