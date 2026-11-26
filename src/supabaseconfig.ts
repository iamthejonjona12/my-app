// Configuración del cliente de Supabase (se usa para guardar archivos multimedia).

// Polyfill necesario para que la URL funcione en React Native.
import 'react-native-url-polyfill/auto';
// Almacenamiento local para guardar la sesión de Supabase.
import AsyncStorage from '@react-native-async-storage/async-storage';
// Función para crear el cliente de Supabase.
import { createClient } from '@supabase/supabase-js';
// AppState: estado de la app (activa/en segundo plano). Platform: sistema operativo.
import { AppState, Platform } from 'react-native';

// URL y clave pública de Supabase (se pueden sobrescribir con variables de entorno).
const supabaseUrl =
  // Usa la variable de entorno o, si no existe, la URL fija.
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://aixzivrdomjxoqwvwwqt.supabase.co';

// Clave pública (anon) de Supabase.
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpeHppdnJkb21qeG9xd3Z3d3F0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyNzMwOTcsImV4cCI6MjEwOTg0OTA5N30.NPtAFde55xFhDB0LYdlxyfjV6Gv7NYhICLTGly9bH_Y';

// Crea el cliente; en móvil guarda la sesión en AsyncStorage.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // En móvil la sesión se guarda en AsyncStorage.
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    // Renueva el token automáticamente.
    autoRefreshToken: true,
    // Mantiene la sesión guardada.
    persistSession: true,
    // No busca la sesión en la URL (solo útil en web).
    detectSessionInUrl: false,
  },
});

// En móvil, renueva el token solo mientras la app está en primer plano.
if (Platform.OS !== 'web') {
  // Escucha cuando la app pasa a primer o segundo plano.
  AppState.addEventListener('change', (state) => {
    // Si la app está activa, renueva el token automáticamente.
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      // Si está en segundo plano, deja de renovarlo.
      supabase.auth.stopAutoRefresh();
    }
  });
}

// Exporta el cliente como valor por defecto.
export default supabase;
