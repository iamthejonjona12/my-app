// Fondo de las pantallas elegido por el usuario y guardado en el dispositivo:
// un color, o una imagen propia (con velo para que el texto se lea y desenfoque opcional).

// React y sus hooks.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
// Plataforma (en web la imagen se guarda distinto).
import { Platform } from 'react-native';
// Almacenamiento local para recordar el fondo entre aperturas de la app.
import AsyncStorage from '@react-native-async-storage/async-storage';
// Archivos del dispositivo: la imagen se copia a una carpeta que el sistema no borra.
import { File, Paths } from 'expo-file-system';

// Color de fondo original de la app.
export const FONDO_PREDETERMINADO = '#fafafa';

// Intensidad del velo blanco sobre la imagen (para que el texto se lea bien).
export type Velo = 'ninguno' | 'suave' | 'medio' | 'fuerte';
export const OPACIDAD_VELO: Record<Velo, number> = { ninguno: 0, suave: 0.2, medio: 0.42, fuerte: 0.65 };

// Claves con las que se guarda cada dato en el dispositivo.
const CLAVE_COLOR = 'fichavet:color-fondo';
const CLAVE_IMAGEN = 'fichavet:imagen-fondo';
const CLAVE_VELO = 'fichavet:velo-fondo';
const CLAVE_DESENFOQUE = 'fichavet:desenfoque-fondo';

// Lo que ofrece el contexto.
interface FondoContextValue {
  // Color de fondo actual (se ve si no hay imagen, o mientras carga).
  colorFondo: string;
  // Cambia (y guarda) el color de fondo. Quita la imagen para que el color se vea.
  cambiarColorFondo: (color: string) => void;
  // Imagen de fondo actual (ruta local o data URI en web), o null.
  imagenFondo: string | null;
  // Guarda una imagen elegida de la galería como fondo.
  cambiarImagenFondo: (uriTemporal: string) => Promise<void>;
  // Quita la imagen de fondo.
  quitarImagenFondo: () => void;
  // Velo sobre la imagen.
  velo: Velo;
  cambiarVelo: (velo: Velo) => void;
  // Desenfoque de la imagen.
  desenfoque: boolean;
  cambiarDesenfoque: (activo: boolean) => void;
}

// Contexto con valores por defecto.
const FondoContext = createContext<FondoContextValue>({
  colorFondo: FONDO_PREDETERMINADO,
  cambiarColorFondo: () => {},
  imagenFondo: null,
  cambiarImagenFondo: async () => {},
  quitarImagenFondo: () => {},
  velo: 'medio',
  cambiarVelo: () => {},
  desenfoque: false,
  cambiarDesenfoque: () => {},
});

// Comprueba que el texto sea un color hexadecimal válido (#rgb o #rrggbb).
export const esColorValido = (color: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim());

const esVelo = (v: string | null): v is Velo => v === 'ninguno' || v === 'suave' || v === 'medio' || v === 'fuerte';

// Borra del dispositivo una imagen de fondo anterior (solo las que copió la app).
function borrarImagenLocal(uri: string | null) {
  if (!uri || Platform.OS === 'web') return;
  try {
    if (!uri.startsWith(Paths.document.uri)) return;
    const archivo = new File(uri);
    if (archivo.exists) archivo.delete();
  } catch {
    // Si no se puede borrar, queda ocupando espacio pero no afecta a la app.
  }
}

// Guarda algo en el dispositivo sin interrumpir si falla.
const guardar = (clave: string, valor: string | null) =>
  (valor === null ? AsyncStorage.removeItem(clave) : AsyncStorage.setItem(clave, valor)).catch(() => {});

// Proveedor: carga el fondo guardado y lo comparte con las pantallas.
export function FondoProvider({ children }: { children: React.ReactNode }) {
  const [colorFondo, setColorFondo] = useState(FONDO_PREDETERMINADO);
  const [imagenFondo, setImagenFondo] = useState<string | null>(null);
  const [velo, setVelo] = useState<Velo>('medio');
  const [desenfoque, setDesenfoque] = useState(false);

  // Al iniciar, lee lo guardado en el dispositivo.
  useEffect(() => {
    AsyncStorage.multiGet([CLAVE_COLOR, CLAVE_IMAGEN, CLAVE_VELO, CLAVE_DESENFOQUE])
      .then((pares) => {
        const datos = Object.fromEntries(pares);
        const color = datos[CLAVE_COLOR];
        if (color && esColorValido(color)) setColorFondo(color);
        const veloGuardado = datos[CLAVE_VELO];
        if (esVelo(veloGuardado)) setVelo(veloGuardado);
        setDesenfoque(datos[CLAVE_DESENFOQUE] === '1');
        const imagen = datos[CLAVE_IMAGEN];
        if (imagen) {
          // En el teléfono comprueba que el archivo siga existiendo.
          let existe = true;
          if (Platform.OS !== 'web') {
            try {
              existe = new File(imagen).exists;
            } catch {
              existe = false;
            }
          }
          if (existe) setImagenFondo(imagen);
          else guardar(CLAVE_IMAGEN, null);
        }
      })
      .catch(() => {
        // Si no se puede leer, se queda el fondo predeterminado.
      });
  }, []);

  // Cambia el color y lo guarda; quita la imagen para que el color se vea.
  const cambiarColorFondo = useCallback((color: string) => {
    if (!esColorValido(color)) return;
    setColorFondo(color);
    guardar(CLAVE_COLOR, color);
    setImagenFondo((anterior) => {
      borrarImagenLocal(anterior);
      return null;
    });
    guardar(CLAVE_IMAGEN, null);
  }, []);

  // Copia la imagen elegida a la carpeta de la app y la pone de fondo.
  const cambiarImagenFondo = useCallback(async (uriTemporal: string) => {
    let definitiva = uriTemporal;
    if (Platform.OS !== 'web') {
      // La ruta que da la galería es temporal: se copia a "documentos" para que no se pierda.
      const extension = (uriTemporal.split('?')[0].match(/\.(jpe?g|png|webp|heic)$/i)?.[1] ?? 'jpg').toLowerCase();
      const destino = new File(Paths.document, `fondo-${Date.now()}.${extension}`);
      await new File(uriTemporal).copy(destino);
      definitiva = destino.uri;
    }
    setImagenFondo((anterior) => {
      if (anterior !== definitiva) borrarImagenLocal(anterior);
      return definitiva;
    });
    await guardar(CLAVE_IMAGEN, definitiva);
  }, []);

  // Quita la imagen de fondo (y la borra del dispositivo).
  const quitarImagenFondo = useCallback(() => {
    setImagenFondo((anterior) => {
      borrarImagenLocal(anterior);
      return null;
    });
    guardar(CLAVE_IMAGEN, null);
  }, []);

  const cambiarVelo = useCallback((nuevo: Velo) => {
    setVelo(nuevo);
    guardar(CLAVE_VELO, nuevo);
  }, []);

  const cambiarDesenfoque = useCallback((activo: boolean) => {
    setDesenfoque(activo);
    guardar(CLAVE_DESENFOQUE, activo ? '1' : '0');
  }, []);

  return (
    <FondoContext.Provider
      value={{
        colorFondo,
        cambiarColorFondo,
        imagenFondo,
        cambiarImagenFondo,
        quitarImagenFondo,
        velo,
        cambiarVelo,
        desenfoque,
        cambiarDesenfoque,
      }}
    >
      {children}
    </FondoContext.Provider>
  );
}

// Hook para leer o cambiar el fondo.
export const useFondo = () => useContext(FondoContext);
