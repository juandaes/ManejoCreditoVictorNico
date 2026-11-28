# Diseño técnico: gestión de créditos

## 1. Arquitectura
Se mantiene la idea de ControlDeCargas (sitio estático en GitHub Pages + Firebase RTDB), con una diferencia:
la lógica se separa en módulos ES para poder probarla con Node.

```
index.html          UI: estructura, estilos, vistas y eventos
js/motor.js         Motor de cálculo PURO (sin DOM ni Firebase): periodos, cuotas, saldos, mora
js/datos.js         Conexión a Firebase: login anónimo, suscripción con onValue, escrituras
js/compartir.js     Imagen del estado de cuenta / recibo en <canvas> + navigator.share
js/recordatorios.js "Por cobrar", mensajes de WhatsApp (wa.me)
tests/motor.test.js Pruebas con `node --test` (sin dependencias)
```
GitHub Pages sirve los módulos sin build. Si se prefiere un solo archivo como en ControlDeCargas,
al final se pueden incrustar los módulos en `index.html` (tarea opcional 5.3).

## 2. Modelo de datos (`creditos/main`)
```jsonc
{
  "config": {
    "titulo": "Créditos",
    "prestamista": "Juan",                 // firma de los mensajes
    "diasAviso": 3,                        // "próximo a vencer" = vence en ≤ N días
    "plantillaCobro": "Hola {nombre}, te recuerdo el pago de intereses de {periodo}: {valor}. Total pendiente: {pendiente}."
  },
  "deudores": {
    "<id>": { "nombre": "Victor", "telefono": "+573001234567", "notas": "", "createdAt": 0 }
  },
  "prestamos": {
    "<id>": {
      "deudorId": "<id>",
      "capitalInicial": 10000000,          // pesos, entero
      "tasaMensual": 2.5,                  // % mensual
      "fechaDesembolso": "2026-01-15",
      "fechaPrimerCobro": "2026-01-15",    // por defecto = desembolso (interés anticipado)
      "nombre": "Préstamo carro",          // opcional
      "notas": "",
      "cerrado": false,                    // cierre manual (archivar)
      "createdAt": 0
    }
  },
  "movimientos": {
    "<id>": {
      "prestamoId": "<id>",
      "tipo": "interes" | "capital",
      "fecha": "2026-02-15",
      "valor": 250000,
      "referencia": "Nequi 123",           // opcional
      "nota": "",
      "grupoId": "<id>" | null,            // une las partes de un pago mixto
      "createdAt": 0
    }
  }
}
```
- Los periodos, cuotas, saldos y moras **no se guardan**: `motor.js` los recalcula. Así, editar o borrar
  un movimiento siempre deja todo consistente.
- Al borrar un deudor o un préstamo se borran en cascada sus préstamos y movimientos, con una sola
  llamada `update()` y un toast para deshacer.

Reglas de Firebase que hay que agregar:
```json
"creditos": { ".read": "auth != null", ".write": "auth != null" }
```

## 3. Motor de cálculo (interés anticipado)
**Periodos.** El periodo *k* (k = 0, 1, 2…) empieza en `fechaCobro(k) = fechaPrimerCobro + k meses`.
Si el mes no tiene ese día (p. ej. el 31), se usa el último día del mes. El periodo va de
`fechaCobro(k)` a `fechaCobro(k+1) − 1 día`. Su interés **vence el día que empieza** (anticipado).

**Capital vigente.** `capital(f) = capitalInicial − Σ abonos de capital con fecha ≤ f`.

**Cuota del periodo.** `cuota(k) = round(capital(fechaCobro(k)) × tasaMensual / 100)`.
- Un abono hecho el mismo día del cobro, o antes, ya baja la cuota de ese periodo
  ("al abonar, el interés baja de inmediato").
- Un abono a mitad de periodo baja la cuota desde el siguiente cobro. El interés ya cobrado de ese
  periodo no se recalcula ni se devuelve (decisión 7.1).

- Si el interés de ese día **ya se había pagado** con la cuota anterior y luego se registra el abono, `excesoPorAbono`
  detecta lo que sobra y el formulario ofrece: corregir el pago a la cuota nueva (por defecto), dejarlo a favor, o
  sumarlo al abono (resuelto para que abono + interés = lo entregado).

**Generación.** Se generan periodos mientras `fechaCobro(k) ≤ hoy` y el capital vigente sea mayor que 0.
También se calcula el **próximo cobro** (el primer periodo con fecha mayor que hoy) para mostrarlo.

**Aplicación de pagos de interés.** Los pagos de interés se suman en orden de fecha y se aplican a los
periodos del más antiguo al más reciente (FIFO). Cada periodo queda `pagado`, `parcial` o `pendiente`.
Si sobra dinero, queda como **saldo a favor** y se aplica a los siguientes cobros.

**Estado del préstamo.**
| Dato | Cálculo |
|---|---|
| Capital pendiente | `capital(hoy)` |
| Cuota actual | `round(capital(hoy) × tasa)` |
| Interés vencido | Σ (cuota − aplicado) de los periodos con fecha de cobro anterior a hoy |
| Interés del día | Saldo del periodo que vence hoy |
| Días de atraso | Días desde el periodo pendiente más antiguo |
| Estado | `al día` · `vence pronto` · `vence hoy` · `en mora` · `pagado` (capital 0 y sin interés pendiente) |

**Validaciones.** Un abono no puede superar el capital vigente en su fecha. Los valores son enteros mayores
que 0. La tasa va entre 0 y 20 % mensual. Ninguna fecha puede ser anterior al desembolso.

`motor.js` exporta funciones puras: `generarPeriodos(prestamo, movimientos, hoy)`,
`estadoPrestamo(...)`, `capitalEn(...)`, `sumarMeses(fecha, n)`, `simularAbono(prestamo, movs, valor, fecha)`.
Recibe `hoy` como parámetro para que las pruebas sean deterministas.

## 4. UX (mejoras frente a ControlDeCargas)
Navegación con barra inferior de 3 pestañas: **Por cobrar** · **Deudores** · **Ajustes**.

- **Por cobrar (inicio):** tarjetas resumen (capital prestado, interés del mes, vencido total) y una lista
  agrupada en *Vencido*, *Hoy* y *Próximos N días*. Cada fila trae acciones rápidas: **Registrar pago**
  y **WhatsApp**.
- **Deudores:** lista con el capital y el estado (chip de color) de cada uno. Al tocar uno se ve su detalle
  y sus préstamos.
- **Detalle de préstamo:** encabezado grande con el capital pendiente, la cuota actual, el próximo cobro y el
  vencido. Una línea de tiempo une periodos y movimientos (✓ pagado, ◐ parcial, ! vencido), con un botón
  principal fijo **Registrar pago** y la opción de compartir el estado de cuenta.
- **Registrar pago (hoja inferior):** un solo formulario con selector *Interés / Capital / Mixto*.
  - En *Mixto*, la app propone cubrir primero el interés pendiente y abonar el resto a capital, y deja ajustarlo.
  - En *Capital*, muestra antes de guardar: "Nueva cuota mensual: $X (antes $Y)".
  - Campo de valor con separador de miles al escribir y teclado numérico (`inputmode="numeric"`).
  - Botones de valor rápido: "Cuota", "Todo lo pendiente".
- **Calidad:** estados vacíos que guían el primer uso, esqueleto mientras carga, indicador sin conexión
  (`.info/connected`), toasts con **Deshacer** al eliminar, confirmación antes de borrar en cascada,
  modo oscuro, `prefers-reduced-motion`, foco visible y etiquetas accesibles.

## 5. Compartir
- **Imagen del estado de cuenta** (préstamo): deudor, capital, tasa, cuota, periodos recientes con su estado,
  vencido y total pendiente. **Recibo** (pago): fecha, valor, a qué se aplicó y el nuevo capital.
- Se dibuja en `<canvas>` (1080 px de ancho, fuentes del sistema) y se exporta a PNG. Se comparte con
  `navigator.share({files})` cuando el navegador lo permite; si no, se descarga la imagen y se abre
  `wa.me` con el texto.

## 6. Recordatorios
- Sin backend: los recordatorios se calculan al abrir la app. La pestaña muestra un **contador** de cobros
  vencidos o del día (también en `document.title`).
- Mensaje de WhatsApp desde la plantilla de Ajustes (`{nombre}`, `{periodo}`, `{valor}`, `{pendiente}`,
  `{fecha}`), abierto con `https://wa.me/<telefono>?text=...`.
- Opcional: botón **Agregar al calendario** que genera un `.ics` con un evento mensual repetido (RRULE).

## 7. Decisiones confirmadas
1. **Abono a mitad de periodo:** el interés ya cobrado no se devuelve ni se descuenta; la cuota baja desde el siguiente cobro.
2. **Primer cobro:** el mismo día del desembolso (`fechaPrimerCobro = fechaDesembolso`; el formulario no lo pide, solo se puede cambiar en "Opciones avanzadas").
3. **Desembolsos adicionales:** no se manejan; se crea otro préstamo.

## 8. Riesgos
- Datos accesibles con el enlace (igual que en ControlDeCargas). Mitigación: el README lo explica y la ruta de la
  app no es pública.
- Errores de fechas por zona horaria. Mitigación: solo se usan fechas `YYYY-MM-DD` locales, y las pruebas cubren
  fin de mes y años bisiestos.
