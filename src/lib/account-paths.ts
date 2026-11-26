// Utilidades para construir las rutas de datos de cada cuenta de usuario.
// Todo lo que guarda la app vive bajo "usuarios/{uid}/..." para separar los datos de cada usuario.

// Caracteres que Firebase Realtime Database no permite en las claves de una ruta.
const CARACTERES_INVALIDOS = /[.#$/\[\]]/g;

// Cuenta activa en memoria (se actualiza al iniciar o cerrar sesión).
let cuentaActual: string | null = null;

/** Limpia el uid para usarlo como clave segura; si no hay uid usa "anonimo". */
export function normalizarCuenta(uid: string | null | undefined) {
  // Si uid viene vacío usa "anonimo" y reemplaza los caracteres prohibidos por "_".
  return (uid || 'anonimo').replace(CARACTERES_INVALIDOS, '_');
}

/** Guarda la cuenta activa para módulos que no son componentes (storage). */
export function configurarCuentaActual(uid: string | null | undefined) {
  // Guarda en la variable global la cuenta ya normalizada.
  cuentaActual = normalizarCuenta(uid);
}

/** Devuelve la cuenta activa guardada o "anonimo" si no hay sesión. */
export function obtenerCuentaActual() {
  // Si no hay cuenta guardada (null) devuelve "anonimo".
  return cuentaActual ?? 'anonimo';
}

/** Raíz de la cuenta: usuarios/{uid} */
export function raizCuenta(uid: string | null | undefined) {
  // Construye la ruta base de la cuenta, por ejemplo "usuarios/abc123".
  return `usuarios/${normalizarCuenta(uid)}`;
}

/** Ruta dentro de la cuenta: usuarios/{uid}/{ruta} */
export function rutaCuenta(uid: string | null | undefined, ruta: string) {
  // Une la raíz de la cuenta con la ruta pedida, por ejemplo "usuarios/abc123/pacientes".
  return `${raizCuenta(uid)}/${ruta}`;
}
