import { initializeApp, getApp, getApps } from "firebase/app";
import { getDatabase } from "firebase/database";
import { initializeAuth, getReactNativePersistence, getAuth } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBaFSLmSSg7iAqRrEKMzKuyYYs2mx7WUmA",
  authDomain: "ficha-clinica-2a7be.firebaseapp.com",
  projectId: "ficha-clinica-2a7be",
  storageBucket: "ficha-clinica-2a7be.firebasestorage.app",
  messagingSenderId: "293933500070",
  appId: "1:293933500070:web:e7c0a4df52783d9e881667",
  measurementId: "G-CMSNCBJV6N"
};

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const database = getDatabase(app);

/** @type {import('firebase/auth').Auth} */
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  auth = getAuth(app);
}

export { auth, database };
export default database;