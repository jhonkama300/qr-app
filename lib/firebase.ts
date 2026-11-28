import { initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore"

// Configuración de Firebase - Reemplaza con tus credenciales
const firebaseConfig = {
  apiKey: "AIzaSyCs6WeOtOh6cxjyBYTXmO4zaaNNnAzJ8-w",
  authDomain: "qr-access-a29ad.firebaseapp.com",
  projectId: "qr-access-a29ad",
  storageBucket: "qr-access-a29ad.firebasestorage.app",
  messagingSenderId: "172471519148",
  appId: "1:172471519148:web:2404efb1cdf871bec0dc09",
}

// Inicializar Firebase
const app = initializeApp(firebaseConfig)

// Inicializar Firebase Auth
export const auth = getAuth(app)

// Firestore con caché persistente (IndexedDB) en el navegador:
// - Permite seguir leyendo si la red falla (evento con wifi inestable).
// - Las lecturas servidas desde caché NO consumen la cuota de Firestore.
// En el servidor (SSR) se usa Firestore normal para evitar acceso a IndexedDB.
export const db =
  typeof window === "undefined"
    ? getFirestore(app)
    : initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })

export default app
