# Contexto del proyecto: Manejo de Créditos

## Propósito
App web personal para llevar el control de dinero prestado a terceros (p. ej. Victor y Nico):
capital prestado, tasa de interés mensual, fecha de pago, pagos de intereses y abonos a capital.
El interés de cada mes se calcula sobre el capital pendiente, así que cada abono baja la cuota de interés.

## Stack (igual que ControlDeCargas)
- Un solo `index.html` (HTML + CSS + JS como módulo ES), sin paso de build.
- Publicada con GitHub Pages (`https://juandaes.github.io/ManejoCreditoVictorNico/`).
- Firebase Realtime Database (mismo proyecto `cuentas-compartidas-c8e5e`) con login anónimo,
  SDK modular 12.x desde `gstatic.com`. Ruta raíz de datos: `creditos/main`.
- Imagen para compartir generada con `<canvas>` nativo (sin librerías externas).

## Convenciones
- Idioma de la interfaz y del código (nombres de dominio): español.
- Moneda: COP, sin decimales, formato `$ 1.234.567` (`Intl.NumberFormat("es-CO")`).
- Fechas guardadas como `YYYY-MM-DD` (fecha local) y mostradas como `DD/MM/AAAA`.
- Dinero guardado como entero en pesos (nunca floats con centavos).
- Cálculos derivados (cuotas, saldos, mora) se calculan en el cliente a partir de los datos
  guardados; no se guardan totales que se puedan recalcular.
- Escrituras de varias rutas con `update(ref(db, BASE), {...})` para que sean atómicas.
- Diseño estilo iOS: tokens de color en `:root`, modo oscuro con `prefers-color-scheme`,
  contraste AA, objetivos táctiles de al menos 44 px, primero móvil.

## Restricciones
- Cualquiera con el enlace puede abrir la app (no hay control de acceso real). Se documenta en el README.
- Sin backend propio: los recordatorios son locales (en la app) y por mensaje de WhatsApp ya escrito.
