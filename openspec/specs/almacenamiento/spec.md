# Especificación: almacenamiento

## Purpose

Guardar los datos de la app en Firebase Realtime Database (ruta `creditos/main`, login anónimo), sincronizados en tiempo real entre dispositivos, con escrituras atómicas y funcionamiento sin conexión.

## Requirements

### Requirement: Persistencia en Firebase
La app SHALL guardar los datos en Firebase Realtime Database en la ruta `creditos/main` del proyecto de CuentasCompartidas, autenticándose con login anónimo, y SHALL sincronizar los cambios en tiempo real con `onValue`.

#### Scenario: Sincronización entre dispositivos
- **WHEN** se registra un pago en un teléfono
- **THEN** otro dispositivo con la app abierta lo ve sin recargar

#### Scenario: Reglas no configuradas
- **WHEN** Firebase rechaza la lectura por las reglas
- **THEN** la app muestra un aviso con el código de error y cómo agregar la regla `creditos` (ver README)

### Requirement: Escrituras atómicas
Las operaciones que tocan varias rutas (borrado en cascada, pago mixto, deshacer) SHALL hacerse con una sola llamada `update()` sobre la raíz.

#### Scenario: Borrado en cascada
- **WHEN** se elimina un préstamo con movimientos
- **THEN** el préstamo y sus movimientos se borran en la misma escritura

### Requirement: Estado de conexión
La app SHALL mostrar un indicador cuando no hay conexión (`.info/connected`) y aun así SHALL dejar registrar datos, que se sincronizan al volver la conexión.

#### Scenario: Sin conexión
- **WHEN** el teléfono pierde la conexión y el usuario registra un pago
- **THEN** el pago aparece en la lista, se ve el aviso "Sin conexión, se sincronizará" y el pago se sube al volver la red
