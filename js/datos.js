// Persistencia con dos backends que comparten la misma interfaz:
//  - Firebase Realtime Database (por defecto), ruta BASE = "creditos/main", login anónimo.
//  - Memoria (?demo): copia de js/demo.js, sin red (también se usa en las pruebas con Node).
// Toda escritura se arma como un objeto de rutas {"coleccion/id": valor|null} y se aplica de una
// sola vez (update() sobre BASE en Firebase), así cascadas, pagos mixtos y deshacer son atómicos.
// Los nodos se guardan SIN el campo `id` (el id es la clave); Datos sí lo incluye en cada valor.
/** @typedef {import('./tipos.js').Datos} Datos */
/** @typedef {import('./tipos.js').Movimiento} Movimiento */
import { DEMO } from "./demo.js";

/* ============================================================
   CONFIGURACIÓN DE FIREBASE
   Mismo proyecto de CuentasCompartidas / ControlDeCargas; los
   datos de esta app van en su propia ruta (BASE).
   ============================================================ */
const firebaseConfig = {
  apiKey: "AIzaSyCF7x2Id9AdqzoCxOez_S6ETkms5m42P84",
  authDomain: "cuentas-compartidas-c8e5e.firebaseapp.com",
  databaseURL: "https://cuentas-compartidas-c8e5e-default-rtdb.firebaseio.com",
  projectId: "cuentas-compartidas-c8e5e",
  storageBucket: "cuentas-compartidas-c8e5e.firebasestorage.app",
  messagingSenderId: "897226912321",
  appId: "1:897226912321:web:4097b511bbe22b0f590cc0"
};
export const BASE = "creditos/main";
const SDK = "https://www.gstatic.com/firebasejs/12.16.0";
const COLECCIONES = ["deudores", "prestamos", "movimientos", "cuentas", "caja"];
const CONFIG_DEFECTO = { ...DEMO.config };

/* ---------- estado del módulo ---------- */
/** Árbol actual sin ids: {config, deudores, prestamos, movimientos, cuentas, caja} */
let arbol = vacio();
/** Backend activo: {aplicar(upd):Promise<void>, nuevoId(col):string} */
let backend = null;

function vacio() { return { config: {}, deudores: {}, prestamos: {}, movimientos: {}, cuentas: {}, caja: {} }; }
const clonar = o => (o == null ? o : JSON.parse(JSON.stringify(o)));

/** Quita `id` y los valores undefined (Firebase los rechaza). */
function limpiar(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) if (k !== "id" && v !== undefined) out[k] = v;
  return out;
}

/** Convierte el árbol en Datos (con id dentro de cada valor y config con valores por defecto). */
function aDatos(t) {
  const d = { config: { ...CONFIG_DEFECTO, ...(t.config || {}) } };
  for (const c of COLECCIONES) {
    d[c] = {};
    for (const [id, v] of Object.entries(t[c] || {})) d[c][id] = { ...clonar(v), id };
  }
  return d;
}

/** Aplica un objeto de rutas a un árbol en memoria (misma semántica que update() de Firebase). */
function aplicarEnArbol(t, upd) {
  for (const [ruta, valor] of Object.entries(upd)) {
    const partes = ruta.split("/");
    let nodo = t;
    for (let i = 0; i < partes.length - 1; i++) {
      if (nodo[partes[i]] == null || typeof nodo[partes[i]] !== "object") nodo[partes[i]] = {};
      nodo = nodo[partes[i]];
    }
    const hoja = partes[partes.length - 1];
    if (valor === null) delete nodo[hoja]; else nodo[hoja] = clonar(valor);
  }
}

function requerirBackend() {
  if (!backend) throw new Error("datos.js: llama a conectar() antes de escribir");
  return backend;
}

/** Snapshot para deshacer: el valor actual (o null) de cada ruta que se va a tocar. */
function snapshotDe(rutas) {
  const snap = {};
  for (const r of rutas) {
    const [col, id] = r.split("/");
    snap[r] = arbol[col]?.[id] != null ? clonar(arbol[col][id]) : null;
  }
  return snap;
}

/* ============================================================
   BACKEND MEMORIA (demo / pruebas)
   ============================================================ */
function backendMemoria(onDatos) {
  let n = 0;
  const notificar = () => setTimeout(() => onDatos(aDatos(arbol)), 0);
  arbol = clonar({ ...vacio(), ...DEMO });
  for (const c of COLECCIONES) for (const id in arbol[c]) delete arbol[c][id].id;
  notificar();
  return {
    async aplicar(upd) { aplicarEnArbol(arbol, upd); notificar(); },
    nuevoId(col) {
      const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${col}-${Date.now()}-${++n}`;
      return id;
    },
  };
}

/* ============================================================
   BACKEND FIREBASE
   ============================================================ */
async function backendFirebase({ onDatos, onError, onConexion }) {
  let app, auth, db, fdb;
  try {
    const [fapp, fauth] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`)]);
    fdb = await import(`${SDK}/firebase-database.js`);
    app = fapp.initializeApp(firebaseConfig);
    auth = fauth.getAuth(app);
    db = fdb.getDatabase(app);
    await fauth.signInAnonymously(auth);
  } catch (e) {
    onError?.({ code: e.code, message: e.message || String(e), tipo: "conexion" });
    throw e;
  }
  const { ref, onValue, update, push } = fdb;
  arbol = vacio();
  // Se notifica cuando todas las rutas han llegado al menos una vez (evita pintar datos a medias).
  const llegadas = new Set();
  const PARTES = ["config", ...COLECCIONES];
  const errorLectura = e => {
    const reglas = /permission[_ ]denied/i.test(`${e.code || ""} ${e.message || ""}`);
    onError?.({ code: e.code || (reglas ? "PERMISSION_DENIED" : undefined), message: e.message || String(e), tipo: reglas ? "reglas" : "conexion" });
  };
  for (const p of PARTES) {
    onValue(ref(db, `${BASE}/${p}`), snap => {
      arbol[p] = snap.val() || {};
      llegadas.add(p);
      if (llegadas.size === PARTES.length) onDatos(aDatos(arbol));
    }, errorLectura);
  }
  onValue(ref(db, ".info/connected"), snap => onConexion?.(snap.val() === true));
  return {
    // Firebase aplica el cambio en local al instante (onValue lo refleja) y lo sube cuando hay red.
    // Se espera la confirmación como máximo 2 s: si llega un error (reglas) se propaga; si no hay red,
    // se resuelve igual y un error posterior se avisa por onError.
    aplicar(upd) {
      const p = update(ref(db, BASE), upd);
      let esperando = true;
      p.catch(e => { if (!esperando) errorLectura(e); });
      return Promise.race([p, new Promise(r => setTimeout(r, 2000))]).finally(() => { esperando = false; });
    },
    nuevoId(col) { return push(ref(db, `${BASE}/${col}`)).key; },
  };
}

/* ============================================================
   API PÚBLICA
   ============================================================ */

/**
 * Conecta y se suscribe. Llama a onDatos con el estado completo cada vez que algo cambia.
 * @param {{demo?:boolean, onDatos:(d:Datos)=>void, onError:(e:{code?:string,message:string,tipo:"conexion"|"reglas"})=>void, onConexion:(online:boolean)=>void}} opts
 * @returns {Promise<void>}
 */
export async function conectar(opts) {
  const { demo = false, onDatos = () => {}, onConexion } = opts || {};
  backend = null;
  if (demo) {
    backend = backendMemoria(onDatos);
    setTimeout(() => onConexion?.(true), 0);
    return;
  }
  backend = await backendFirebase({ ...opts, onDatos });
}

/** Guarda un nodo nuevo (sin id) o editado (con id), conservando createdAt. */
async function guardarNodo(col, obj) {
  const b = requerirBackend();
  const id = obj.id || b.nuevoId(col);
  const previo = arbol[col]?.[id];
  const nodo = limpiar({ ...obj, createdAt: previo?.createdAt ?? obj.createdAt ?? Date.now() });
  await b.aplicar({ [`${col}/${id}`]: nodo });
  return id;
}

/** Aplica el borrado de las rutas dadas y devuelve el snapshot para deshacer. */
async function borrarRutas(rutas) {
  const snap = snapshotDe(rutas);
  const upd = {};
  for (const r of rutas) upd[r] = null;
  await requerirBackend().aplicar(upd);
  return snap;
}

const movsDe = prestamoId => Object.keys(arbol.movimientos || {}).filter(id => arbol.movimientos[id].prestamoId === prestamoId);

/** Crea (sin id) o actualiza (con id). @returns {Promise<string>} id */
export async function guardarDeudor(deudor) { return guardarNodo("deudores", deudor); }

/** Borra deudor + sus préstamos + movimientos en una sola update(). @returns {Promise<Object>} snapshot para deshacer */
export async function eliminarDeudor(id) {
  const prestamos = Object.keys(arbol.prestamos || {}).filter(pid => arbol.prestamos[pid].deudorId === id);
  const rutas = [`deudores/${id}`];
  for (const pid of prestamos) {
    rutas.push(`prestamos/${pid}`);
    for (const mid of movsDe(pid)) rutas.push(`movimientos/${mid}`);
  }
  return borrarRutas(rutas);
}

export async function guardarPrestamo(prestamo) {
  const p = { ...prestamo };
  if (!p.fechaPrimerCobro) p.fechaPrimerCobro = p.fechaDesembolso;
  return guardarNodo("prestamos", p);
}

/** Borra préstamo + movimientos. @returns {Promise<Object>} snapshot */
export async function eliminarPrestamo(id) {
  return borrarRutas([`prestamos/${id}`, ...movsDe(id).map(mid => `movimientos/${mid}`)]);
}

/** Guarda 1 o 2 movimientos (pago mixto: se asigna un grupoId común si son 2 nuevos). @param {Movimiento[]} movs @returns {Promise<string[]>} ids */
/** @param {string[]} [eliminar] ids de movimientos a borrar en la misma escritura (p. ej. un pago de interés que queda en 0). */
export async function guardarMovimientos(movs, eliminar = []) {
  const b = requerirBackend();
  const lista = Array.isArray(movs) ? movs : [movs];
  const nuevos = lista.filter(m => !m.id);
  const grupoComun = lista.length > 1 && nuevos.length === lista.length && !lista.some(m => m.grupoId)
    ? b.nuevoId("movimientos") : null;
  const ahora = Date.now();
  const upd = {}, ids = [];
  lista.forEach((m, i) => {
    const id = m.id || b.nuevoId("movimientos");
    const previo = arbol.movimientos?.[id];
    const grupoId = m.grupoId ?? grupoComun ?? previo?.grupoId ?? null;
    upd[`movimientos/${id}`] = limpiar({ ...m, grupoId, createdAt: previo?.createdAt ?? m.createdAt ?? ahora + i });
    ids.push(id);
  });
  for (const id of eliminar) upd[`movimientos/${id}`] = null;
  await b.aplicar(upd);
  return ids;
}

/** @returns {Promise<Object>} snapshot */
export async function eliminarMovimiento(id) { return borrarRutas([`movimientos/${id}`]); }
/** Borra varios movimientos (p. ej. un pago mixto completo) en una sola escritura. @returns {Promise<Object>} snapshot */
export async function eliminarMovimientos(ids) { return borrarRutas(ids.map(id => `movimientos/${id}`)); }

/** Restaura un snapshot devuelto por eliminar* (deshacer). */
export async function restaurar(snapshot) {
  if (!snapshot || !Object.keys(snapshot).length) return;
  const upd = clonar(snapshot);
  // Si se restaura una cuenta principal, las demás dejan de serlo (solo puede haber una).
  const principal = Object.keys(upd).find(k => /^cuentas\/[^/]+$/.test(k) && upd[k]?.principal);
  if (principal) {
    const pid = principal.split("/")[1];
    for (const [id, c] of Object.entries(arbol.cuentas || {})) if (id !== pid && c?.principal) upd[`cuentas/${id}/principal`] = false;
  }
  await requerirBackend().aplicar(upd);
}

export async function guardarConfig(config) {
  await requerirBackend().aplicar({ config: limpiar({ ...CONFIG_DEFECTO, ...arbol.config, ...config }) });
}

// ---- Caja: cuentas (lugares del dinero) y operaciones (retiro / ingreso / traslado) ----
// Datos incluye `cuentas` y `caja` (siempre objetos). guardarMovimientos/guardarPrestamo guardan `cuentaId`
// tal como venga (null o ausente = sin asignar).

/** ¿La cuenta aparece en pagos, préstamos u operaciones? (revisa el árbol local) */
function cuentaUsada(id) {
  const usa = o => Object.values(o || {}).some(v => v && (v.cuentaId === id || v.cuentaDestinoId === id));
  return usa(arbol.movimientos) || usa(arbol.prestamos) || usa(arbol.caja);
}

/** Crea o actualiza. Si principal=true, desmarca las demás en la misma escritura. @returns {Promise<string>} id */
export async function guardarCuenta(cuenta) {
  const b = requerirBackend();
  const id = cuenta.id || b.nuevoId("cuentas");
  const previo = arbol.cuentas?.[id];
  const nodo = limpiar({ saldoInicial: 0, principal: false, archivada: false, ...cuenta,
    createdAt: previo?.createdAt ?? cuenta.createdAt ?? Date.now() });
  const upd = { [`cuentas/${id}`]: nodo };
  if (nodo.principal) {
    for (const [otro, v] of Object.entries(arbol.cuentas || {})) if (otro !== id && v.principal) upd[`cuentas/${otro}/principal`] = false;
  }
  await b.aplicar(upd);
  return id;
}

/** Borra solo si no está en uso; si lo está lanza Error. @returns {Promise<Object>} snapshot */
export async function eliminarCuenta(id) {
  if (cuentaUsada(id)) throw new Error("La cuenta tiene movimientos; archívala en lugar de borrarla.");
  return borrarRutas([`cuentas/${id}`]);
}

/** @returns {Promise<string>} id */
export async function guardarOperacion(op) {
  const o = { ...op };
  if (o.tipo !== "traslado") delete o.cuentaDestinoId;
  return guardarNodo("caja", o);
}

/** @returns {Promise<Object>} snapshot */
export async function eliminarOperacion(id) { return borrarRutas([`caja/${id}`]); }
