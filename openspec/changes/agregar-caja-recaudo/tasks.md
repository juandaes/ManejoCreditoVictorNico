# Tareas: caja y balance de recaudo

## 1. Base (agente principal)
- [ ] 1.1 Propuesta, diseño y specs (`openspec validate --strict`)
- [ ] 1.2 Contratos: tipos (`js/tipos.js`), stubs de `js/caja.js`, nuevas firmas en `datos.js` y `compartir.js`
- [ ] 1.3 Datos de ejemplo: cuentas, `cuentaId` en pagos/préstamos, operaciones de caja

## 2. En paralelo (subagentes)
- [ ] 2A Motor de caja (`js/caja.js`) + `tests/caja.test.js`
- [ ] 2B Persistencia (`datos.js`): cuentas (crear/editar/archivar/borrar si no se usa), operaciones de caja + pruebas
- [ ] 2C Compartir: `imagenBalance`, `textoBalance`, "Recibido en" en recibo
- [ ] 2D Interfaz: pestaña Caja, detalle de cuenta, formularios (cuenta, traslado, retiro, ingreso), "Recibido en" y "Sale de"

## 3. Integración y revisión
- [ ] 3.1 E2E: crear cuenta → pago recibido en ella → traslado → retiro → balance → compartir
- [ ] 3.2 Revisión de código y UX
- [ ] 3.3 README
