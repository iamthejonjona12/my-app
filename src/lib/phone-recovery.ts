// Capa genérica para recuperar la cuenta con el número de teléfono (código por SMS).
// Todavía no hay ningún servicio conectado: cuando se elija uno, solo hay que crear
// un objeto que cumpla con "ProveedorRecuperacionTelefono" y pasarlo a "configurarProveedorTelefono".

// Lo que debe saber hacer cualquier servicio de SMS que se conecte más adelante.
export interface ProveedorRecuperacionTelefono {
  // Envía un código por SMS al número indicado.
  enviarCodigo(telefono: string): Promise<void>;
  // Comprueba el código que escribió el usuario. Devuelve un token que demuestra que el número es suyo.
  verificarCodigo(telefono: string, codigo: string): Promise<string>;
  // Con el token anterior, cambia la contraseña de la cuenta ligada a ese número.
  restablecerContrasena(token: string, nuevaContrasena: string): Promise<void>;
}

// Error que se lanza mientras no haya un servicio configurado.
export class ProveedorNoConfiguradoError extends Error {
  constructor() {
    // Mensaje que verá el usuario.
    super('La recuperación por teléfono todavía no está disponible.');
    // Nombre del error, para poder reconocerlo.
    this.name = 'ProveedorNoConfiguradoError';
  }
}

// Servicio que se usa ahora mismo. Empieza vacío (null) porque aún no se eligió ninguno.
let proveedorActual: ProveedorRecuperacionTelefono | null = null;

// Conecta el servicio de SMS elegido (se llamará una sola vez al iniciar la app).
export function configurarProveedorTelefono(proveedor: ProveedorRecuperacionTelefono) {
  // Guarda el servicio para usarlo en las funciones de abajo.
  proveedorActual = proveedor;
}

// Indica si ya hay un servicio conectado (sirve para mostrar u ocultar avisos en la pantalla).
export function recuperacionTelefonoDisponible() {
  // true si hay servicio, false si no.
  return proveedorActual !== null;
}

// Devuelve el servicio actual o lanza el error si todavía no hay ninguno.
function obtenerProveedor() {
  // Si no hay servicio, avisa con el error.
  if (!proveedorActual) throw new ProveedorNoConfiguradoError();
  // Si hay, lo devuelve.
  return proveedorActual;
}

// Deja el número solo con "+" y dígitos (quita espacios, guiones y paréntesis).
export function normalizarTelefono(telefono: string) {
  // Quita todo lo que no sea número o "+".
  return telefono.replace(/[^\d+]/g, '');
}

// Revisa que el número tenga formato internacional: "+" y entre 8 y 15 dígitos (ej. +5491122334455).
export function telefonoValido(telefono: string) {
  // Prueba el número ya limpio contra el patrón.
  return /^\+\d{8,15}$/.test(normalizarTelefono(telefono));
}

// Paso 1: pide al servicio que envíe el código por SMS.
export async function enviarCodigoRecuperacion(telefono: string) {
  // Usa el servicio configurado con el número limpio.
  await obtenerProveedor().enviarCodigo(normalizarTelefono(telefono));
}

// Paso 2: verifica el código y devuelve el token de verificación.
export async function verificarCodigoRecuperacion(telefono: string, codigo: string) {
  // Usa el servicio configurado con el número limpio y el código sin espacios.
  return obtenerProveedor().verificarCodigo(normalizarTelefono(telefono), codigo.trim());
}

// Paso 3: cambia la contraseña usando el token del paso 2.
export async function restablecerContrasenaConTelefono(token: string, nuevaContrasena: string) {
  // Usa el servicio configurado.
  await obtenerProveedor().restablecerContrasena(token, nuevaContrasena);
}
