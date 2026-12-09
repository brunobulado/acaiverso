import {addDoc,collection,doc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {db} from './firebase';
// Cria um pedido com número sequencial. Usado pelo cliente (portal) e pelo Caixa (balcão).
export async function createOrder(data,extra){
  const num=await runTransaction(db,async tx=>{
    const r=doc(db,'counters','orders'),s=await tx.get(r),n=(s.exists()?s.data().n:0)+1;
    tx.set(r,{n});return n;
  });
  const o={num,...data,...extra,createdAt:serverTimestamp()};
  if(extra.paid) o.paidAt=serverTimestamp();
  const ref=await addDoc(collection(db,'orders'),o);
  return {id:ref.id,num};
}
