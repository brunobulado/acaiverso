import {addDoc,collection,doc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {clientAuth,db} from './firebase';

// Cria pedidos do portal e do Caixa com numeração sequencial.
// Pedidos feitos pelo cliente recebem o UID da autenticação anônima.
export async function createOrder(data,extra={}){
  let ownerUid;

  if(extra.origem==='cliente'){
    const user=clientAuth.currentUser;
    if(!user || !user.isAnonymous){
      throw new Error('Não foi possível identificar o cliente. Atualize a página e tente novamente.');
    }
    ownerUid=user.uid;
  }

  const num=await runTransaction(db,async tx=>{
    const r=doc(db,'counters','orders'),s=await tx.get(r),n=(s.exists()?s.data().n:0)+1;
    tx.set(r,{n});return n;
  });

  const o={num,...data,...extra,createdAt:serverTimestamp()};
  if(ownerUid) o.ownerUid=ownerUid;
  if(extra.paid) o.paidAt=serverTimestamp();

  const ref=await addDoc(collection(db,'orders'),o);
  return {id:ref.id,num};
}
