import {useEffect,useRef,useState} from 'react';
import QRCode from 'qrcode';
import {brl} from './lib';
import {buildPixPayload} from './pix';

// Mostra o QR Code Pix + "Copia e Cola" com o valor do pedido.
export default function PixPay({pix,total,preview}){
  const [qr,setQr]=useState(''),[copied,setCopied]=useState(false),ref=useRef();
  const code=buildPixPayload({key:pix.key,name:pix.name,city:pix.city,amount:total});
  useEffect(()=>{QRCode.toDataURL(code,{width:320,margin:2,errorCorrectionLevel:'M'}).then(setQr).catch(()=>setQr(''))},[code]);
  const copy=async()=>{
    try{await navigator.clipboard.writeText(code)}catch{ref.current.select();document.execCommand('copy')}
    setCopied(true);setTimeout(()=>setCopied(false),2500);
  };
  return <div className="card" style={{textAlign:'center'}}>
    <h2 style={{justifyContent:'center'}}>💠 {preview?'Prévia do Pix':'Pague com Pix'}</h2>
    <p>Valor: <b>{brl(total)}</b></p>
    {qr&&<img src={qr} alt="QR Code Pix" style={{width:260,maxWidth:'100%',background:'#fff',borderRadius:12,padding:6}}/>}
    <p className="mu">{preview?'Escaneie com o app do seu banco e confira o nome do recebedor. Não precisa pagar.':'Abra o app do seu banco → Pix → Ler QR Code. Está no celular? Copie o código abaixo e cole em Pix → Copia e Cola.'}</p>
    <textarea ref={ref} readOnly rows={4} value={code} onFocus={e=>e.target.select()}
      style={{width:'100%',fontSize:12,padding:8,border:'1.5px solid var(--bd)',borderRadius:10,background:'var(--bg)',color:'var(--tx)',marginBottom:8}}/>
    <button className="btn" onClick={copy}>{copied?'✅ Copiado!':'Copiar código Pix'}</button>
    {!preview&&<p className="mu" style={{marginTop:10}}>Depois de pagar, aguarde: o Caixa confirma o pagamento e libera o seu pedido.</p>}
  </div>;
}
