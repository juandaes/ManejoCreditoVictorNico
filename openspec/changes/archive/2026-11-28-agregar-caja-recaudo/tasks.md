# Tareas: caja y balance de recaudo

## 1. Base (agente principal)
- [x] 1.1 Propuesta, diseño y specs (`openspec validate --strict`)
- [x] 1.2 Contratos: tipos (`js/tipos.js`), stubs de `js/caja.js`, nuevas firmas en `datos.js` y `compartir.js`
- [x] 1.3 Datos de ejemplo: cuentas, `cuentaId` en pagos/préstamos, operaciones de caja

## 2. En paralelo (subagentes)
- [x] 2A Motor de caja (`js/caja.js`) + `tests/caja.test.js`
- [x] 2B Persistencia (`datos.js`): cuentas (crear/editar/archivar/borrar si no se usa), operaciones de caja + pruebas
- [x] 2C Compartir: `imagenBalance`, `textoBalance`, "Recibido en" en recibo
- [x] 2D Interfaz: pestaña Caja, detalle de cuenta, formularios (cuenta, traslado, retiro, ingreso), "Recibido en" y "Sale de"

## 3. Integración y revisión
- [x] 3.1 E2E: crear cuenta → pago recibido en ella → traslado → retiro → balance → compartir
- [x] 3.2 Revisión de código y UX
- [x] 3.3 README
