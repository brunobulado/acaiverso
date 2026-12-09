
import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';

import {
  db,
  clientDb,
  ensureClientUser,
} from './firebase';

// Cria pedidos do cliente ou do Caixa.
// Cada origem utiliza sua própria conexão Firebase.
export async function createOrder(data, extra = {}) {
  const isClient = extra.origem === 'cliente';

  const targetDb = isClient ? clientDb : db;

  let ownerUid = null;

  if (isClient) {
    const user = await ensureClientUser();

    if (!user || !user.isAnonymous) {
      throw new Error(
        'Não foi possível identificar o cliente. Atualize a página e tente novamente.'
      );
    }

    ownerUid = user.uid;
  }

  // Numeração sequencial no banco correspondente à origem.
  const num = await runTransaction(targetDb, async tx => {
    const counterRef = doc(targetDb, 'counters', 'orders');
    const snapshot = await tx.get(counterRef);

    const nextNumber = (
      snapshot.exists() ? snapshot.data().n : 0
    ) + 1;

    tx.set(counterRef, { n: nextNumber });

    return nextNumber;
  });

  const order = {
    num,
    ...data,
    ...extra,
    createdAt: serverTimestamp(),
  };

  if (isClient) {
    order.ownerUid = ownerUid;
  }

  if (extra.paid) {
    order.paidAt = serverTimestamp();
  }

  const orderRef = await addDoc(
    collection(targetDb, 'orders'),
    order
  );

  return {
    id: orderRef.id,
    num,
  };
}
