import { Ionicons } from '@expo/vector-icons';
import { PaperProvider, Appbar } from 'react-native-paper';
import { Drawer } from 'expo-router/drawer';
import { signOut } from 'firebase/auth';
import { useLocalNotifications, scheduleLocalNotification } from '@/hooks/useNotifications';
import { auth } from '../../firebaseConfig';
import { useRouter } from 'expo-router';

export default function AppLayout() {
  useLocalNotifications();

  return (
    <PaperProvider>
      <Drawer
        screenOptions={{
          header: ({ navigation, route, options }) => (
            <Appbar.Header>
              <Appbar.Action
                icon="menu"
                onPress={() => navigation.toggleDrawer()}
              />
              <Appbar.Content
                title={options.title || route.name}
              />
              <Appbar.Action
                icon="bell"
                onPress={() => scheduleLocalNotification("Recordatorio Veterinario", "Tienes una cita pendiente pronto", 5)}
              />
              <Appbar.Action
                icon="logout"
                onPress={() => signOut(auth)}
              />
            </Appbar.Header>
          ),
          drawerActiveTintColor: '#0dd9ef',
          drawerInactiveTintColor: '#ccc',
        }}
      >
        <Drawer.Screen
          name="index"
          options={{
            title: "Inicio",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="home-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="consulta"
          options={{
            title: "Consulta",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="document-text-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="pacientes"
          options={{
            title: "Pacientes",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="people-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="historial"
          options={{
            title: "Historial",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="time-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="ia"
          options={{
            title: "IA",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="chatbubble-ellipses-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="reservas"
          options={{
            title: "Reservas",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="calendar-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="multimedia"
          options={{
            title: "Multimedia",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="images-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="mascota"
          options={{
            title: "Mascota",
            drawerItemStyle: { display: 'none' },
          }}
        />
        <Drawer.Screen
          name="mapa"
          options={{
            title: "Mapa",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="map-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        <Drawer.Screen
          name="notificaciones"
          options={{
            title: "Notificaciones",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="notifications-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
      </Drawer>
    </PaperProvider>
  );
}
