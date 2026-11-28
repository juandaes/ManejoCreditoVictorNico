# Propuesta: varias cuentas del mismo banco

## Por qué
Al usar la app se vio que el campo **Nombre** es la entidad bancaria y **Detalle** el número o alias de la cuenta. Se puede
tener más de una cuenta en el mismo banco, pero la app no dejaba crear otra cuenta con el mismo nombre de banco.

## Qué cambia
- Lo que no se puede repetir entre cuentas activas es **banco + número o alias** (sin distinguir mayúsculas ni espacios).
- En el formulario, para banco los campos se llaman **Banco** y **Número o alias**; para efectivo, **Nombre** y **Lugar**.
- En toda la app (selectores, listas, balance, mensajes, imágenes y textos de WhatsApp) la cuenta se muestra como
  `Banco · número o alias`, para distinguir cuentas del mismo banco.

## Impacto
- `js/formato.js` (`etiquetaCuenta`), `js/caja.js` (`validarCuenta`, descripciones), `js/compartir.js`, `index.html`, pruebas.
- Sin cambios en los datos guardados.
