import {useEffect,useState} from 'react';
import {deleteDoc,doc,setDoc,updateDoc,writeBatch} from 'firebase/firestore';
import {db} from './firebase';
import {useConfig,useOrders,useToast} from './hooks.jsx';
import {LB,PAGAMENTOS,brl} from './lib';
import {Btn,Card,Col,Tabs} from './OrderCard';
import MenuView from './MenuView';
import PixPay from './PixPay';
import {KEY_TYPES,displayKey,inferType,maskKey,validateKey} from './pix';

function Relatorio({orders}){
  const p=orders.filter(o=>o.paid),sum=p.reduce((a,o)=>a+o.total,0);
  const rank=f=>{const c={};p.forEach(o=>f(o).forEach(n=>c[n]=(c[n]||0)+1));return Object.entries(c).sort((a,b)=>b[1]-a[1])};
  const Rk=({t,l})=><div className="card"><h2>{t}</h2>{l.length?l.map(([n,q])=><div className="row" key={n}><span>{n}</span><b>{q}</b></div>):<p className="mu">Sem vendas ainda</p>}</div>;
  return <div className="grid"><div className="card"><h2>Total recebido</h2><div className="big">{brl(sum)}</div>
    <div className="mu">{p.length} pedido(s) pago(s) de {orders.length}</div>
    {PAGAMENTOS.map(m=><div className="row" key={m}><span>{m}</span><b>{brl(p.filter(o=>o.pay===m).reduce((a,o)=>a+o.total,0))}</b></div>)}</div>
    <Rk t="Tamanhos mais vendidos" l={rank(o=>[o.size])}/><Rk t="Complementos mais pedidos" l={rank(o=>o.tops)}/>
    <Rk t="Coberturas" l={rank(o=>o.covs)}/><Rk t="Opcionais pagos" l={rank(o=>o.extras)}/></div>;
}

function Config(){
  const cfg=useConfig(),[toast,show]=useToast();
  const up=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();
    r.onload=()=>{const im=new Image();im.onload=async()=>{
      const c=document.createElement('canvas');c.width=c.height=400;const s=Math.min(im.width,im.height);
      c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,400,400);
      await setDoc(doc(db,'config','main'),{logo:c.toDataURL('image/jpeg',.85)},{merge:true});show('Logo atualizada!')};im.src=r.result};r.readAsDataURL(f)};
  return <div className="grid">
    <div className="card"><h2>Logo do quiosque</h2><img className="biglogo" src={cfg.logo} alt=""/>
      <input type="file" accept="image/*" onChange={up}/>
      <div className="acts"><button className="btn sm g" onClick={()=>setDoc(doc(db,'config','main'),{logo:'/logo.jpg'},{merge:true})}>Restaurar logo original</button></div></div>
    <div className="card"><h2>Regras</h2><label>Máximo de complementos grátis{' '}
      <input type="number" className="pi" min="1" max="10" defaultValue={cfg.maxTops}
        onBlur={e=>setDoc(doc(db,'config','main'),{maxTops:Math.max(1,parseInt(e.target.value)||4)},{merge:true})}/></label></div>{toast}</div>;
}

function PixConfig(){
  const cfg=useConfig(),[toast,show]=useToast(),p=cfg.pix||{};
  const [f,setF]=useState({type:'telefone',key:'',name:'',city:'',active:true});
  useEffect(()=>{
    const t=p.type||(p.key?inferType(p.key):'telefone');
    setF({type:t,key:p.key?displayKey(t,p.key):'',name:p.name||'',city:p.city||'',active:p.active??true});
  },[p.type,p.key,p.name,p.city,p.active]);
  const set=o=>setF(s=>({...s,...o}));
  const t=KEY_TYPES.find(x=>x.id===f.type),v=validateKey(f.type,f.key);
  const ready=v.ok&&f.name.trim()&&f.city.trim();
  const save=async()=>{
    if(!v.ok)return show(v.msg||'Informe a chave Pix');
    if(!f.name.trim()||!f.city.trim())return show('Preencha nome e cidade');
    await setDoc(doc(db,'config','main'),{pix:{type:f.type,key:v.key,name:f.name.trim(),city:f.city.trim(),active:f.active}},{merge:true});
    show('Pix salvo!');
  };
  return <div className="grid">
    <div className="card"><h2>💠 Chave Pix do quiosque</h2>
      <p className="mu">1) Escolha o tipo da chave. 2) Digite: o formato é aplicado automaticamente.</p>
      <div className="opts" style={{marginBottom:10}}>{KEY_TYPES.map(x=><div key={x.id} className={`opt ${f.type===x.id?'on':''}`} onClick={()=>set({type:x.id,key:''})}>{x.label}</div>)}</div>
      <div style={{display:'flex',gap:6,alignItems:'center',marginBottom:6}}>
        {f.type==='telefone'&&<span className="opt on" style={{cursor:'default'}}>+55</span>}
        <input type="text" placeholder={t.ph} value={f.key} onChange={e=>set({key:maskKey(f.type,e.target.value)})}
          inputMode={f.type==='email'?'email':f.type==='aleatoria'?'text':'numeric'} autoComplete="off"/></div>
      {f.key&&(v.ok
        ?<p className="mu" style={{marginTop:0,color:'var(--ok)'}}>✔ Chave válida. Enviada ao banco como: {v.key}</p>
        :<p className="mu" style={{marginTop:0,color:'var(--pr)'}}>{v.msg}</p>)}
      <input type="text" placeholder="Nome do recebedor (até 25 letras)" maxLength={25} value={f.name} onChange={e=>set({name:e.target.value})} style={{marginBottom:8}}/>
      <input type="text" placeholder="Cidade (até 15 letras)" maxLength={15} value={f.city} onChange={e=>set({city:e.target.value})} style={{marginBottom:8}}/>
      <label style={{display:'block',marginBottom:10}}><input type="checkbox" checked={f.active} onChange={e=>set({active:e.target.checked})}/> Mostrar QR Code Pix para o cliente</label>
      <button className="btn" onClick={save}>Salvar Pix</button></div>
    {ready?<PixPay pix={{key:v.key,name:f.name,city:f.city}} total={1} preview/>:<div className="card"><h2>Prévia</h2><p className="mu">Preencha uma chave válida, o nome e a cidade para ver o QR Code de teste (R$ 1,00).</p></div>}
    {toast}</div>;
}

// Só o Caixa consegue apagar (as regras do Firestore garantem isso).
function Historico({orders}){
  const [sel,setSel]=useState([]),[ask,setAsk]=useState(''),[txt,setTxt]=useState(''),[toast,show]=useToast();
  const list=[...orders].sort((a,b)=>b.num-a.num);
  const all=list.length>0&&sel.length===list.length;
  const toggle=id=>setSel(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
  const del=async ids=>{
    for(let i=0;i<ids.length;i+=400){
      const b=writeBatch(db);ids.slice(i,i+400).forEach(id=>b.delete(doc(db,'orders',id)));await b.commit();
    }
    setSel(s=>s.filter(x=>!ids.includes(x)));
  };
  const delSel=async()=>{
    if(ask!=='sel')return setAsk('sel');
    await del(sel);setAsk('');show('Pedidos apagados');
  };
  const delOne=async o=>{
    if(ask!==o.id)return setAsk(o.id);
    await del([o.id]);setAsk('');show(`Pedido #${o.num} apagado`);
  };
  const wipe=async()=>{
    if(txt.trim().toUpperCase()!=='APAGAR')return show('Digite APAGAR para confirmar');
    await del(list.map(o=>o.id));
    try{await deleteDoc(doc(db,'counters','orders'));show('Tudo apagado. A numeração volta ao #1.')}
    catch{show('Pedidos apagados. Para zerar a numeração, publique as regras novas do Firestore.')}
    setTxt('');
  };
  const when=o=>o.createdAt?.toDate?.().toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})||'';
  return <div className="grid">
    <div className="card"><h2>🗂️ Histórico de pedidos ({list.length})</h2>
      <p className="mu">Marque os pedidos de teste e apague. Apagar é definitivo e remove o pedido do relatório.</p>
      <div className="acts" style={{marginBottom:8}}>
        <label><input type="checkbox" checked={all} onChange={()=>setSel(all?[]:list.map(o=>o.id))}/> Selecionar todos</label>
        <button className="btn sm" disabled={!sel.length} onClick={delSel}>{ask==='sel'?`Confirmar: apagar ${sel.length}`:`Apagar selecionados (${sel.length})`}</button>
        {ask==='sel'&&<button className="btn sm g" onClick={()=>setAsk('')}>Cancelar</button>}</div>
      {list.length?list.map(o=><div className="row" key={o.id}>
        <label style={{display:'flex',gap:8,alignItems:'center',flex:1}}>
          <input type="checkbox" checked={sel.includes(o.id)} onChange={()=>toggle(o.id)}/>
          <span>#{o.num} {o.name} ({o.turma}) • {brl(o.total)} • {o.pay} • {LB[o.status]}<br/><span className="mu">{when(o)}</span></span></label>
        <button className="btn sm g" onClick={()=>delOne(o)}>{ask===o.id?'Confirmar?':'🗑'}</button></div>)
        :<p className="mu">Nenhum pedido.</p>}</div>
    <div className="card"><h2>🧹 Zerar tudo (antes da feira)</h2>
      <p className="mu">Apaga TODOS os pedidos e volta a numeração para #1. Cardápio, preços, Pix, logo e logins não são afetados.</p>
      <input type="text" placeholder="Digite APAGAR para liberar o botão" value={txt} onChange={e=>setTxt(e.target.value)} style={{marginBottom:8}}/>
      <button className="btn" disabled={txt.trim().toUpperCase()!=='APAGAR'||!list.length} onClick={wipe}>Apagar todos os pedidos</button></div>
    {toast}</div>;
}

export default function Caixa(){
  const orders=useOrders()||[],[tab,setTab]=useState('pedidos'),by=s=>orders.filter(o=>o.status===s);
  const Sel=({o})=><select defaultValue={o.pay} onChange={e=>updateDoc(doc(db,'orders',o.id),{pay:e.target.value})}>{PAGAMENTOS.map(p=><option key={p}>{p}</option>)}</select>;
  return <><Tabs tab={tab} setTab={setTab} tabs={[['pedidos','Pedidos'],['menu','Cardápio'],['rel','Relatório'],['hist','Histórico'],['pix','Pix'],['cfg','Configurações']]}/>
    {tab==='pedidos'&&<><div className="grid">
      <Col title="1. Para aceitar" list={by('aguardando')} render={o=><Card key={o.id} o={o}><Btn o={o} to="pagamento">Aceitar</Btn><Btn o={o} to="cancelado" ghost>Cancelar</Btn></Card>}/>
      <Col title="2. Aguardando pagamento" list={by('pagamento')} render={o=><Card key={o.id} o={o}><Sel o={o}/><Btn o={o} to="fila">💰 Confirmar pagamento</Btn><Btn o={o} to="cancelado" ghost>Cancelar</Btn></Card>}/></div>
      <p className="mu">Já liberados para o preparo: {by('fila').length} na fila • {by('preparo').length} preparando • {by('finalizado').length} prontos • {by('entregue').length} entregues.</p></>}
    {tab==='menu'&&<MenuView edit/>}
    {tab==='rel'&&<Relatorio orders={orders}/>}
    {tab==='hist'&&<Historico orders={orders}/>}
    {tab==='pix'&&<PixConfig/>}
    {tab==='cfg'&&<Config/>}</>;
}
