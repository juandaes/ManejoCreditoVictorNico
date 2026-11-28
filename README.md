# Manejo de Créditos 💸

App web para llevar los préstamos a terceros (p. ej. Victor y Nico): capital prestado, tasa de interés mensual,
fecha de cobro, pagos de intereses y abonos a capital. El interés se cobra **anticipado** cada mes sobre el
capital vigente, así que cada abono baja la cuota desde el siguiente cobro.

Igual que ControlDeCargas: sitio estático en GitHub Pages + Firebase Realtime Database (mismo proyecto de
CuentasCompartidas, ruta `creditos/main`) con login anónimo.

## Qué hace
- **Por cobrar**: lo vencido, lo que vence hoy y lo próximo, con totales y un botón de **WhatsApp** que abre el mensaje de cobro ya escrito.
- **Deudores y préstamos**: varios deudores, cada uno con uno o más préstamos (capital, tasa mensual, fecha de desembolso).
  El primer interés se cobra el día del desembolso y luego el mismo día de cada mes (si el mes no tiene ese día, el último día del mes).
- **Registrar pago**: Interés, Capital o Mixto. El interés pagado se aplica al mes pendiente más antiguo; si no se paga,
  queda vencido sin generar más interés. Al abonar a capital la app muestra la nueva cuota antes de guardar.
- **Caja**: dónde está el dinero. Cada cuenta es un banco (entidad y número) o efectivo (dónde se guarda), con saldo inicial.
  Cada pago indica en qué cuenta se recibió, y cada préstamo puede indicar de qué cuenta salió. También se registran retiros,
  ingresos y traslados entre cuentas (los traslados no cuentan como recaudo). El balance muestra, por periodo (este mes,
  mes anterior, este año, todo o un rango), lo recaudado en intereses y en capital y el saldo de cada cuenta.
  Los pagos registrados antes de tener cuentas aparecen como "Sin asignar" y se pueden editar.
- **Compartir**: imagen del estado de cuenta del préstamo, del recibo de un pago (con la cuenta donde se recibió) o del balance de caja.
- **Ajustes**: título, nombre de quien presta, días de aviso y plantilla del mensaje de cobro
  (`{nombre}`, `{periodo}`, `{valor}`, `{pendiente}`, `{fecha}`).

Abre `?demo` para probar la app con datos de ejemplo en memoria (no escribe en Firebase).

## Desarrollo
```bash
npm test            # pruebas del motor de cálculo y de los datos (node --test, sin dependencias)
npm run serve       # http://localhost:8080/?demo
```
Estructura: `index.html` (interfaz) · `js/motor.js` (cálculos puros) · `js/datos.js` (Firebase / memoria) ·
`js/compartir.js` (imágenes) · `js/recordatorios.js` (por cobrar y WhatsApp) · `js/caja.js` (saldos y balance). El plan y las especificaciones
están en `openspec/`.

## Publicarla (GitHub Pages)
1. Une la rama con `main` (o publica directamente desde la rama).
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, elige la rama y la carpeta `/ (root)`.
3. Queda en `https://juandaes.github.io/ManejoCreditoVictorNico/`.

## Reglas de Firebase
Agrega la ruta `creditos` a las reglas de Realtime Database:
```json
{
  "rules": {
    "cuentas":  { ".read": "auth != null", ".write": "auth != null" },
    "cargas":   { ".read": "auth != null", ".write": "auth != null" },
    "creditos": { ".read": "auth != null", ".write": "auth != null" }
  }
}
```
Si las reglas no lo permiten, la app muestra un aviso con el error. Como en ControlDeCargas, cualquiera que tenga
el enlace de la app puede abrirla: no compartas el enlace con los deudores. Envíales las imágenes.
