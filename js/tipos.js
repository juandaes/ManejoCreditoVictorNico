/**
 * Contratos compartidos (solo JSDoc). Ver openspec/changes/agregar-gestion-creditos/design.md §2.
 * Fechas: string "YYYY-MM-DD" (fecha local). Dinero: entero en pesos COP.
 *
 * @typedef {Object} Config
 * @property {string} titulo
 * @property {string} prestamista
 * @property {number} diasAviso            Próximo a vencer = vence en ≤ diasAviso días (por defecto 3)
 * @property {string} plantillaCobro       Variables: {nombre} {periodo} {valor} {pendiente} {fecha}
 *
 * @typedef {Object} Deudor
 * @property {string} id
 * @property {string} nombre
 * @property {string} [telefono]           Formato "+57..." (normalizado)
 * @property {string} [notas]
 * @property {number} createdAt
 *
 * @typedef {Object} Prestamo
 * @property {string} id
 * @property {string} deudorId
 * @property {number} capitalInicial
 * @property {number} tasaMensual          En %, p. ej. 2.5
 * @property {string} fechaDesembolso
 * @property {string} fechaPrimerCobro     Por defecto = fechaDesembolso
 * @property {string} [nombre]
 * @property {string} [notas]
 * @property {boolean} [cerrado]           Archivado manualmente
 * @property {string|null} [cuentaId]     Cuenta de donde salió el desembolso (null = no se registra salida)
 * @property {number} createdAt
 *
 * @typedef {Object} Movimiento
 * @property {string} id
 * @property {string} prestamoId
 * @property {"interes"|"capital"} tipo
 * @property {string} fecha
 * @property {number} valor
 * @property {string} [referencia]
 * @property {string} [nota]
 * @property {string|null} [grupoId]       Une las partes de un pago mixto
 * @property {string|null} [cuentaId]      Cuenta donde se recibió el pago (null/ausente = sin asignar)
 * @property {number} createdAt
 *
 * @typedef {Object} Datos                 Estado completo que entrega datos.js (objetos indexados por id; cada valor incluye su id)
 * @property {Config} config
 * @property {Object<string,Deudor>} deudores
 * @property {Object<string,Prestamo>} prestamos
 * @property {Object<string,Movimiento>} movimientos
 * @property {Object<string,Cuenta>} cuentas
 * @property {Object<string,OperacionCaja>} caja
 *
 * @typedef {Object} Cuenta
 * @property {string} id
 * @property {string} nombre               "Bancolombia ahorros", "Efectivo casa"
 * @property {"banco"|"efectivo"} tipo
 * @property {string} [detalle]            Banco: entidad / nº; efectivo: dónde se guarda
 * @property {number} saldoInicial         Entero, puede ser 0
 * @property {string} fechaSaldoInicial    Desde cuándo cuenta el saldo inicial
 * @property {boolean} [principal]
 * @property {boolean} [archivada]
 * @property {number} createdAt
 *
 * @typedef {Object} OperacionCaja
 * @property {string} id
 * @property {"retiro"|"ingreso"|"traslado"} tipo
 * @property {string} fecha
 * @property {number} valor
 * @property {string} cuentaId             Origen (retiro, traslado) o destino (ingreso)
 * @property {string} [cuentaDestinoId]    Solo traslado
 * @property {string} [concepto]
 * @property {number} createdAt
 *
 * @typedef {Object} Periodo
 * @property {number} k                    0, 1, 2…
 * @property {string} fecha                Fecha de cobro (inicio del periodo, vence ese día)
 * @property {string} fin                  Último día del periodo (fecha de cobro siguiente − 1 día)
 * @property {number} capitalBase          Capital vigente en `fecha`
 * @property {number} cuota                round(capitalBase × tasa / 100)
 * @property {number} aplicado             Lo pagado aplicado a este periodo (FIFO)
 * @property {number} saldo                cuota − aplicado
 * @property {"pagado"|"parcial"|"pendiente"|"vencido"} estado
 *           pendiente = vence hoy sin pagar del todo; vencido = fecha < hoy con saldo > 0;
 *           parcial = aplicado > 0 y saldo > 0 (se usa también si fecha < hoy; la UI puede mostrar "parcial · vencido" con `fecha < hoy`)
 * @property {{movId:string, valor:number}[]} pagos   Pagos de interés aplicados a este periodo
 *
 * @typedef {Object} EstadoPrestamo
 * @property {number} capitalPendiente     capital(hoy)
 * @property {number} cuotaActual          round(capital(hoy) × tasa / 100)
 * @property {number} interesVencido       Σ saldo de periodos con fecha < hoy
 * @property {number} interesHoy           Saldo del periodo que vence hoy (0 si no hay)
 * @property {number} interesPendiente     interesVencido + interesHoy
 * @property {number} saldoFavor           Interés pagado de más que aún no se ha aplicado
 * @property {number} diasAtraso           Días desde el periodo con saldo más antiguo (fecha < hoy); 0 si no hay
 * @property {{fecha:string, cuota:number, porPagar:number}|null} proximoCobro   Primer cobro con fecha > hoy (null si capital = 0); cuota ya descontando saldoFavor NO (cuota bruta)
 * @property {"al-dia"|"vence-pronto"|"vence-hoy"|"en-mora"|"pagado"} estado
 *           Prioridad: pagado (capital 0 y pendiente 0) > en-mora > vence-hoy > vence-pronto (próximo cobro en ≤ diasAviso días) > al-dia
 * @property {Periodo[]} periodos
 */
export {};
