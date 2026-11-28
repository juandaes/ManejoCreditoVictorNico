# Especificación: caja

## Purpose

Saber dónde está el dinero (cuentas de banco o efectivo), registrar traslados, retiros e ingresos, y obtener el balance de lo recaudado en intereses y capital por periodo.

## Requirements

### Requirement: Cuentas donde se guarda el dinero
La app SHALL permitir registrar cuentas de tipo banco (entidad y número o alias de la cuenta) o efectivo (nombre y lugar donde se guarda), con saldo inicial y fecha, y marcar una como principal. Puede haber varias cuentas del mismo banco; entre las cuentas activas no SHALL repetirse la combinación banco + número o alias, y cada cuenta SHALL mostrarse como "Banco · número o alias".

#### Scenario: Crear cuenta bancaria
- **WHEN** el usuario crea la cuenta "Bancolombia ahorros" tipo banco con saldo inicial $0
- **THEN** la cuenta aparece en Caja y en el campo "Recibido en" de los pagos

#### Scenario: Archivar cuenta con movimientos
- **WHEN** el usuario quiere eliminar una cuenta que tiene pagos u operaciones
- **THEN** la app ofrece archivarla: deja de aparecer en los selectores pero su historial sigue en el balance

#### Scenario: Dos cuentas del mismo banco
- **WHEN** ya existe "Davivienda · Ahorros 1111" y el usuario crea "Davivienda · Nómina"
- **THEN** la cuenta se crea y ambas aparecen por separado en Caja y en "Recibido en"

#### Scenario: Cuenta repetida
- **WHEN** el usuario crea "davivienda · nómina" y ya existe "Davivienda · Nómina" activa
- **THEN** la app no la guarda y explica en el campo "Número o alias" que ya hay una cuenta con ese banco y ese número o alias

### Requirement: Operaciones de caja
La app SHALL registrar retiros o gastos, ingresos y traslados entre cuentas con fecha, valor y concepto. Los traslados SHALL restar del origen y sumar al destino sin contar como recaudo.

#### Scenario: Traslado de efectivo al banco
- **WHEN** hay $500.000 en "Efectivo casa" y se trasladan $400.000 a "Bancolombia"
- **THEN** "Efectivo casa" queda en $100.000, "Bancolombia" sube $400.000 y el recaudado del periodo no cambia

#### Scenario: Retiro que deja saldo negativo
- **WHEN** se registra un retiro mayor que el saldo de la cuenta
- **THEN** la app advierte que el saldo quedará negativo y permite guardarlo si el usuario confirma

### Requirement: Desembolso desde una cuenta
Un préstamo SHALL poder indicar de qué cuenta salió el dinero; su capital inicial SHALL restarse de esa cuenta en la fecha de desembolso.

#### Scenario: Préstamo desde el banco
- **WHEN** se crea un préstamo de $2.000.000 que sale de "Bancolombia"
- **THEN** el balance de "Bancolombia" muestra una salida "Desembolso a <deudor>" de $2.000.000

### Requirement: Balance por periodo
La app SHALL mostrar, para un periodo elegible (este mes por defecto, mes anterior, este año, todo o un rango), lo recaudado en intereses y en capital, y por cada cuenta el saldo anterior, entradas, salidas y saldo final. Los pagos sin cuenta SHALL aparecer como "Sin asignar".

#### Scenario: Balance del mes
- **WHEN** en marzo se recibieron $120.000 de interés en "Bancolombia" y un abono de $1.000.000 en "Efectivo casa"
- **THEN** el balance de marzo muestra intereses $120.000, capital $1.000.000, total $1.120.000, y cada cuenta con su entrada

#### Scenario: Pagos sin lugar
- **WHEN** hay pagos registrados antes de existir las cuentas
- **THEN** el balance muestra "Sin asignar" con su total y, al tocarlo, la lista de esos pagos para editarlos
