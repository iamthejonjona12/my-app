// Versión web del hook de esquema de color.

import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  // Indica si el componente ya se montó en el navegador.
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const colorScheme = useRNColorScheme();

  // Antes de montar se devuelve "light" para que coincida con el render estático.
  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
