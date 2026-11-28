# Tareas: agregar gestión de créditos

> Estrategia con subagentes: la fase 1 fija los contratos (modelo de datos y API de `motor.js`). Las fases 2A–2D
> se hacen **en paralelo**, cada subagente en su propio worktree y con sus propios archivos. La fase 3 integra y la
> fase 4 revisa.

## 1. Base (secuencial, agente principal)
- [x] 1.1 Crear la estructura: `index.html` mínimo, `js/`, `tests/`, `README.md`, `.nojekyll`
- [x] 1.2 Escribir los contratos: tipos JSDoc del modelo (§2 de design.md) y las firmas de `motor.js` con stubs
- [x] 1.3 Datos de ejemplo (`js/demo.js`): 2 deudores, 3 préstamos, abonos, mora y pagos parciales

## 2A. Motor de cálculo + pruebas (subagente "motor")
- [x] 2A.1 `sumarMeses` con días 29/30/31 y años bisiestos
- [x] 2A.2 `capitalEn`, `generarPeriodos` (interés anticipado, para cuando el capital llega a 0)
- [x] 2A.3 Aplicación FIFO de pagos de interés, parciales y saldo a favor
- [x] 2A.4 `estadoPrestamo` (vencido, días de atraso, próximo cobro, estado) y `simularAbono`
- [x] 2A.5 Validaciones (abono mayor que el capital, fechas anteriores al desembolso, tasa fuera de rango)
- [x] 2A.6 `tests/motor.test.js` con todos los escenarios de `specs/calculo-intereses` (`node --test` en verde)

## 2B. Interfaz y sistema de diseño (subagente "ui")
- [x] 2B.1 Tokens de color claro/oscuro, tipografía, componentes (tarjeta, chip, lista, hoja inferior, toast, barra de pestañas)
- [x] 2B.2 Vistas: Por cobrar, Deudores, Detalle de deudor, Detalle de préstamo (línea de tiempo), Ajustes
- [x] 2B.3 Formularios: deudor, préstamo, registrar pago (Interés/Capital/Mixto) con vista previa de la nueva cuota
- [x] 2B.4 Estados vacíos, esqueleto de carga, aviso sin conexión, deshacer, accesibilidad
- [x] 2B.5 Funciona con datos de ejemplo en memoria (`?demo`) mientras se conecta Firebase

## 2C. Persistencia Firebase (subagente "datos")
- [x] 2C.1 `datos.js`: inicializar, login anónimo, `onValue` sobre `config`, `deudores`, `prestamos` y `movimientos`
- [x] 2C.2 CRUD con `push`/`update`/`remove`, borrado en cascada atómico y pago mixto con `grupoId`
- [x] 2C.3 Manejo de errores (reglas, permisos) con aviso como en ControlDeCargas; indicador `.info/connected`

## 2D. Compartir y recordatorios (subagente "compartir")
- [x] 2D.1 `compartir.js`: imagen del estado de cuenta y del recibo en canvas (claro, 1080 px) + `navigator.share` con alternativa
- [x] 2D.2 `recordatorios.js`: agrupar Vencido / Hoy / Próximos, plantilla con variables, enlace `wa.me`
- [x] 2D.3 Contador en la pestaña y en `document.title`; `.ics` opcional (`generarICS` listo; sin botón en la UI todavía)

## 3. Integración (agente principal)
- [x] 3.1 Conectar la UI con `datos.js` y `motor.js`; quitar el modo demo del flujo normal
- [x] 3.2 Prueba E2E con Playwright en tamaño de teléfono: crear deudor → préstamo → pago de interés → abono → ver que la cuota baja → compartir
- [x] 3.3 README: uso, publicación en GitHub Pages y reglas de Firebase

## 4. Revisión (subagentes)
- [x] 4.1 Revisión de código centrada en cálculos y fechas (4 hallazgos corregidos)
- [x] 4.2 Revisión de UX/accesibilidad con capturas claro/oscuro en 375 px (12 mejoras aplicadas)
- [ ] 4.3 `openspec validate agregar-gestion-creditos --strict` y archivar el cambio

## 5. Opcional / después
- [ ] 5.1 Enlace de solo lectura para el deudor
- [ ] 5.2 Respaldo e importación JSON
- [ ] 5.3 Incrustar los módulos en un solo `index.html`
