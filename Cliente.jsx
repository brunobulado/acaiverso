import {useEffect,useState} from 'react';
import {doc,onSnapshot,updateDoc} from 'firebase/firestore';
import {db} from './firebase';
import Header from './Header';
import OrderForm from './OrderForm';
import PixPay from './PixPay';
import {useConfig} from './hooks.jsx';
import {createOrder} from './orders';
import {EM,LB,MS,ST,brl,desc,waLink} from './lib';
const KEY='acaiverso:pedido';

export default function Cliente(){
  const cfg=useConfig();
  const [id,setId]=useState(()=>localStorage.getItem(KEY)),[order,setOrder]=useState(null);
  useEffect(()=>{ if(!id){setOrder(null);return}
    return onSnapshot(doc(db,'orders',id),s=>setOrder(s.exists()?{id:s.id,...s.data()}:null)); },[id]);
  const novo=()=>{localStorage.removeItem(KEY);setId(null)};
  useEffect(()=>{ if(order?.status==='entregue'){const t=setTimeout(novo,5000);return()=>clearTimeout(t)} },[order?.status]);
  // Cliente avisa que pagou: o pedido vai para "Aguardando aprovação" no Caixa.
  const avisar=()=>updateDoc(doc(db,'orders',order.id),{status:'aprovacao'}).catch(console.error);

  if(order){
    const fin=order.status==='cancelado';
    const pixOk=order.pay==='Pix'&&cfg.pix?.active&&cfg.pix?.key;
    return <><Header/><main>
      <div className="card hero"><div className="em">{EM[order.status]}</div>
        <h2 style={{justifyContent:'center'}}>Pedido #{order.num} — {order.name} ({order.turma})</h2>
        <p className="st">{LB[order.status]}</p><p>{MS[order.status]}</p>
        {fin?<button className="btn" style={{background:'#fff',color:'var(--pr)'}} onClick={novo}>Fazer novo pedido</button>
          :<div className="steps">{ST.map((s,i)=><div key={s} className={i<=ST.indexOf(order.status)?'on':''}>{EM[s]}<br/>{LB[s]}</div>)}</div>}
      </div>
      {order.status==='pagamento'&&pixOk&&<PixPay pix={cfg.pix} total={order.total} wa={cfg.whatsapp} order={order} onPaid={avisar}/>}
      {order.status==='pagamento'&&!pixOk&&<div className="card"><b>Pagamento no Caixa</b>
        <p className="mu">Vá ao Caixa do quiosque e informe o número do seu pedido (#{order.num}) para pagar e liberar o preparo.</p></div>}
      {order.status==='aprovacao'&&cfg.whatsapp&&<div className="card" style={{textAlign:'center'}}>
        <h2 style={{justifyContent:'center'}}>📲 Comprovante</h2>
        <p className="mu">Envie o comprovante do Pix para o financeiro agilizar a aprovação (anexe o print na conversa).</p>
        <a className="btn" style={{display:'inline-block',textDecoration:'none',background:'#128C7E'}} target="_blank" rel="noreferrer" href={waLink(cfg.whatsapp,order)}>📲 Enviar comprovante por WhatsApp</a></div>}
      <div className="card"><b>Seu pedido</b><p>{desc(order)}</p>
        <p><b>{brl(order.total)}</b> — pagamento: {order.pay}</p>
        <p className="mu">{order.status==='entregue'?'Voltando ao início para um novo pedido…':'Esta tela atualiza sozinha.'}</p></div>
    </main></>;
  }

  return <><Header/><main>
    <OrderForm welcome actions={[{label:'Enviar pedido 🕷️',run:async d=>{
      const {id:nid}=await createOrder(d,{status:'pagamento',paid:false,origem:'cliente'});
      localStorage.setItem(KEY,nid);setId(nid);
    }}]}/>
  </main></>;
}
