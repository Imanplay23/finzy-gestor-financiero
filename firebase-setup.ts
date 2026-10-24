// firebase-setup.ts
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "your-app.firebaseapp.com",
  projectId: "finzy-project",
  storageBucket: "finzy-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Colecciones que se crean automáticamente
export async function initializeFirestore() {
  console.log("✓ Firestore inicializado");
  // Las colecciones se crean al insertar el primer documento
  // Usuarios, Transacciones, Periodos, Metas, Pasivos
}