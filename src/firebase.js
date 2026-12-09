
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
  initializeAuth,
  browserSessionPersistence,
  browserLocalPersistence,
  signInAnonymously,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Aplicação principal: Caixa e Preparo.
const app = initializeApp(firebaseConfig);

// Aplicação independente: clientes.
const clientApp = initializeApp(firebaseConfig, 'acaiverso-client');

// Firestore principal: utilizado pela equipe.
export const db = getFirestore(app);

// Firestore do cliente: utiliza a autenticação anônima.
export const clientDb = getFirestore(clientApp);

// Autenticação da equipe.
export const auth = initializeAuth(app, {
  persistence: browserSessionPersistence,
});

// Autenticação dos clientes.
export const clientAuth = initializeAuth(clientApp, {
  persistence: browserLocalPersistence,
});

function waitForClientAuth() {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};

    unsubscribe = onAuthStateChanged(
      clientAuth,
      user => {
        unsubscribe();
        resolve(user);
      },
      error => {
        unsubscribe();
        reject(error);
      },
    );
  });
}

// Garante uma identidade anônima para o cliente.
export async function ensureClientUser() {
  const currentUser = await waitForClientAuth();

  if (currentUser?.isAnonymous) {
    return currentUser;
  }

  if (currentUser) {
    await signOut(clientAuth);
  }

  const credential = await signInAnonymously(clientAuth);
  return credential.user;
}
