import {useState} from 'react';
import {useConfig,useMenu,useToast} from './hooks.jsx';
import {PAGAMENTOS,brl} from './lib';
const blank=()=>({size:null,tops:[],cov:null,extras:[],name:'',turma:'',pay:'Pix'});

function Chips({items,isOn,onPick,price=0}){
  return <div className="opts">{items.map(x=>
    <div key={x.id} className={`opt ${isOn(x.id)?'on':''} ${x.active?'':'off'}`} onClick={()=>onPick(x.id)}>
      {x.name}{price>0&&x.price>0&&<span className="mu"> {price===2?'+':''}{brl(x.price)}</span>}{!x.active&&' (esgotado)'}
    </div>)}</div>;
}

// Formulário do pedido, usado no portal do cliente e no Caixa (pedido de balcão).
// actions: botões do rodapé [{label,ghost,run:async(dados)=>{}}]
export default function OrderForm({actions,welcome,resetAfter}){
  const menu=useMenu(),cfg=useConfig(),[toast,show]=useToast();
  const [cart,setCart]=useState(blank),[busy,setBusy]=useState(false);
  if(!menu)return <p>Carregando cardápio…</p>;

  const by=c=>menu.filter(m=>m.cat===c),get=i=>menu.find(m=>m.id===i);
  const set=p=>setCart(c=>({...c,...p}));
  const total=(get(cart.size)?.price||0)+cart.extras.reduce((a,i)=>a+(get(i)?.price||0),0);
  const toggle=(k,i,max)=>{const a=cart[k];
    if(a.includes(i))set({[k]:a.filter(x=>x!==i)});
    else if(max&&a.length>=max)show(`Máximo de ${max} complementos 🕸️`);
    else set({[k]:[...a,i]})};

  async function submit(a){
    if(!cart.name.trim()||!cart.turma.trim()||!cart.size)return show('Preencha nome, turma e escolha o tamanho');
    const names=ids=>ids.map(i=>get(i).name);
    const data={name:cart.name.trim(),turma:cart.turma.trim(),size:get(cart.size).name,
      tops:names(cart.tops),covs:cart.cov?names([cart.cov]):[],extras:names(cart.extras),total,pay:cart.pay};
    setBusy(true);
    try{await a.run(data);if(resetAfter)setCart(blank())}
    catch(e){console.error(e);show(e?.code==='permission-denied'?'Sem permissão no Firebase: publique as regras novas (arquivo firestore.rules) no Firestore.':'Não foi possível enviar. Tente de novo.'+(e?.code?` (${e.code})`:''))}
    setBusy(false);
  }

  return <>
    {welcome&&<div className="welcome"><img className="biglogo" src={cfg.logo} alt="Açaí verso"/>🕸️ <b>Monte seu açaí em 5 passos</b> e a gente avisa quando estiver pronto!</div>}
    <div className="card"><h2><span className="n">1</span>Quem é {welcome?'você':'o cliente'}?</h2><div className="grid">
      <input type="text" placeholder="Nome" value={cart.name} onChange={e=>set({name:e.target.value})}/>
      <input type="text" placeholder="Turma (ex: 1ºA)" value={cart.turma} onChange={e=>set({turma:e.target.value})}/></div></div>
    <div className="card"><h2><span className="n">2</span>Escolha o tamanho</h2>
      <Chips items={by('sizes')} isOn={i=>cart.size===i} onPick={i=>set({size:i})} price={1}/></div>
    <div className="card"><h2><span className="n">3</span>Complementos <span className="cnt">{cart.tops.length}/{cfg.maxTops} grátis</span></h2>
      <Chips items={by('tops')} isOn={i=>cart.tops.includes(i)} onPick={i=>toggle('tops',i,cfg.maxTops)}/>
      <h2 style={{marginTop:14}}>Cobertura <span className="cnt">escolha 1 • grátis</span></h2>
      <Chips items={by('covs')} isOn={i=>cart.cov===i} onPick={i=>set({cov:cart.cov===i?null:i})}/></div>
    <div className="card"><h2><span className="n">4</span>Turbine o açaí <span className="cnt">opcional • pago à parte</span></h2>
      <Chips items={by('extras')} isOn={i=>cart.extras.includes(i)} onPick={i=>toggle('extras',i)} price={2}/></div>
    <div className="card"><h2><span className="n">5</span>Como vai pagar?</h2>
      <div className="opts">{PAGAMENTOS.map(p=><div key={p} className={`opt ${cart.pay===p?'on':''}`} onClick={()=>set({pay:p})}>{p}</div>)}</div></div>
    <div className="bar"><div><span style={{opacity:.7,fontSize:13}}>Total</span><br/><b>{brl(total)}</b></div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{actions.map(a=>
        <button key={a.label} className={`btn ${a.ghost?'g':''}`} disabled={busy} onClick={()=>submit(a)}>{a.label}</button>)}</div></div>
    {toast}
  </>;
}
