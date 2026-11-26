// Color de fondo de las pantallas, elegido por el usuario y guardado en el dispositivo.

// React y sus hooks.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
// Almacenamiento local para recordar el color entre aperturas de la app.
import AsyncStorage from '@react-native-async-storage/async-storage';

// Color de fondo original de la app.
export const FONDO_PREDETERMINADO = '#fafafa';

// Clave con la que se guarda el color en el dispositivo.
const CLAVE = 'fichavet:color-fondo';

// Lo que ofrece el contexto.
interface FondoContextValue {
  // Color de fondo actual.
  colorFondo: string;
  // Cambia (y guarda) el color de fondo.
  cambiarColorFondo: (color: string) => void;
}

// Contexto con valores por defecto.
const FondoContext = createContext<FondoContextValue>({
  colorFondo: FONDO_PREDETERMINADO,
  cambiarColorFondo: () => {},
});

// Comprueba que el texto sea un color hexadecimal válido (#rgb o #rrggbb).
export const esColorValido = (color: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim());

// Proveedor: carga el color guardado y lo comparte con las pantallas.
export function FondoProvider({ children }: { children: React.ReactNode }) {
  // Color actual (empieza con el predeterminado mientras se lee el guardado).
  const [colorFondo, setColorFondo] = useState(FONDO_PREDETERMINADO);

  // Al iniciar, lee el color guardado en el dispositivo.
  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((guardado) => {
        if (guardado && esColorValido(guardado)) setColorFondo(guardado);
      })
      .catch(() => {
        // Si no se puede leer, se queda el color predeterminado.
      });
  }, []);

  // Cambia el color en pantalla y lo guarda para la próxima vez.
  const cambiarColorFondo = useCallback((color: string) => {
    // Ignora colores mal escritos.
    if (!esColorValido(color)) return;
    setColorFondo(color);
    AsyncStorage.setItem(CLAVE, color).catch(() => {
      // Si no se puede guardar, el color dura solo esta sesión.
    });
  }, []);

  return (
    <FondoContext.Provider value={{ colorFondo, cambiarColorFondo }}>{children}</FondoContext.Provider>
  );
}

// Hook para leer o cambiar el color de fondo.
export const useFondo = () => useContext(FondoContext);
