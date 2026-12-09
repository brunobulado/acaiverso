import {initializeApp} from 'firebase/app';
import {getFirestore} from 'firebase/firestore';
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

// Aplicação principal: autenticação por e-mail e senha do Caixa e do Preparo.
const app = initializeApp(firebaseConfig);

// Aplicação Firebase separada para o cliente.
// Isso evita que o login anônimo do cliente substitua o login da equipe
// quando as telas forem abertas em abas diferentes do mesmo navegador.
const clientApp = initializeApp(firebaseConfig, 'acaiverso-client');

export const db = getFirestore(app);

// O login da equipe continua isolado por aba.
export const auth = initializeAuth(app, {
  persistence: browserSessionPersistence,
});

// A autenticação anônima do cliente usa uma instância independente.
export const clientAuth = initializeAuth(clientApp, {
  persistence: browserLocalPersistence,
});

function waitForClientAuth() {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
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

// Garante uma identidade anônima estável para o cliente nesta aba.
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
