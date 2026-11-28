# Especificación: deudores-prestamos

## Purpose

Registrar a las personas a quienes se presta dinero y sus préstamos (capital, tasa mensual y fecha de desembolso), y su cierre cuando quedan saldados.

## Requirements

### Requirement: Registro de deudores
La app SHALL permitir crear, editar y eliminar deudores con nombre (obligatorio), teléfono para WhatsApp (opcional, formato internacional) y notas.

#### Scenario: Crear un deudor
- **WHEN** el usuario crea el deudor "Victor" con teléfono "3001234567"
- **THEN** el deudor aparece en la lista con el teléfono guardado como "+573001234567"

#### Scenario: Nombre vacío
- **WHEN** el usuario intenta guardar un deudor sin nombre
- **THEN** la app no lo guarda y marca el campo con un mensaje de error

#### Scenario: Eliminar un deudor con préstamos
- **WHEN** el usuario elimina un deudor que tiene préstamos
- **THEN** la app pide confirmación indicando cuántos préstamos y movimientos se borrarán
- **AND** al confirmar se borra todo en una sola escritura y aparece un toast con "Deshacer"

### Requirement: Registro de préstamos
La app SHALL permitir crear préstamos asociados a un deudor con capital inicial (entero > 0), tasa de interés mensual (0–20 %), fecha de desembolso y fecha del primer cobro (por defecto la del desembolso), con nombre y notas opcionales.

#### Scenario: Crear un préstamo
- **WHEN** el usuario crea un préstamo de $10.000.000 al 2,5 % mensual desembolsado el 15/01/2026
- **THEN** el préstamo muestra capital pendiente $10.000.000, cuota mensual $250.000 y cobro el día 15 de cada mes

#### Scenario: Varios préstamos por deudor
- **WHEN** un deudor tiene dos préstamos activos
- **THEN** su detalle muestra los dos por separado y un total de capital y de vencido

#### Scenario: Editar un préstamo que ya tiene pagos
- **WHEN** el préstamo tiene abonos por $4.000.000 y el usuario cambia el capital inicial a $3.000.000, o pone una fecha de desembolso posterior al primer pago
- **THEN** la app no guarda y explica en el campo por qué

#### Scenario: Tasa fuera de rango
- **WHEN** el usuario escribe una tasa de 35 %
- **THEN** la app no guarda y explica que la tasa mensual debe estar entre 0 y 20 %

### Requirement: Cierre de préstamos
La app SHALL marcar un préstamo como "Pagado" cuando el capital pendiente sea 0 y no tenga interés pendiente, y SHALL permitir archivarlo para ocultarlo de las listas activas.

#### Scenario: Préstamo saldado
- **WHEN** se registra un abono que deja el capital en 0 y no hay intereses pendientes
- **THEN** el préstamo pasa a "Pagado" y deja de generar cobros
