import {useEffect,useRef,useState} from 'react';
import QRCode from 'qrcode';
import {brl,waLink} from './lib';
import {buildPixPayload} from './pix';

// QR Code Pix + "Copia e Cola" com o valor do pedido.
// preview = prévia na configuração • caixa = tela do Caixa • (nenhum) = tela do cliente
export default function PixPay({pix,total,preview,caixa,wa,order,onPaid}){
  const [qr,setQr]=useState(''),[copied,setCopied]=useState(false),ref=useRef();
  const code=buildPixPayload({key:pix.key,name:pix.name,city:pix.city,amount:total});
  useEffect(()=>{QRCode.toDataURL(code,{width:320,margin:2,errorCorrectionLevel:'M'}).then(setQr).catch(()=>setQr(''))},[code]);
  const copy=async()=>{
    try{await navigator.clipboard.writeText(code)}catch{ref.current.select();document.execCommand('copy')}
    setCopied(true);setTimeout(()=>setCopied(false),2500);
  };
  const title=preview?'Prévia do Pix':caixa?'Cobrança Pix':'Pague com Pix';
  const help=preview?'Escaneie com o app do seu banco e confira o nome do recebedor. Não precisa pagar.'
    :caixa?'Peça ao cliente para ler o QR Code no app do banco. Confira o valor recebido no seu app antes de clicar em "Confirmar pagamento".'
    :'Abra o app do seu banco → Pix → Ler QR Code. Está no celular? Copie o código abaixo e cole em Pix → Copia e Cola.';
  const cliente=!preview&&!caixa&&order;
  return <div className="card" style={{textAlign:'center'}}>
    <h2 style={{justifyContent:'center'}}>💠 {title}</h2>
    <p>Valor: <b>{brl(total)}</b></p>
    {qr&&<img src={qr} alt="QR Code Pix" style={{width:260,maxWidth:'100%',background:'#fff',borderRadius:12,padding:6}}/>}
    <p className="mu">{help}</p>
    <textarea ref={ref} readOnly rows={4} value={code} onFocus={e=>e.target.select()}
      style={{width:'100%',fontSize:12,padding:8,border:'1.5px solid var(--bd)',borderRadius:10,background:'var(--bg)',color:'var(--tx)',marginBottom:8}}/>
    <button className="btn" onClick={copy}>{copied?'✅ Copiado!':'Copiar código Pix'}</button>
    {cliente&&<div style={{marginTop:14}}>
      {wa&&<><a className="btn" style={{display:'inline-block',textDecoration:'none',background:'#128C7E'}} target="_blank" rel="noreferrer"
        href={waLink(wa,order)} onClick={onPaid}>📲 Enviar comprovante por WhatsApp</a><br/></>}
      <button className={`btn ${wa?'g':''}`} style={{marginTop:8}} onClick={onPaid}>✅ Já paguei</button>
      <p className="mu">Depois de pagar, toque em "Já paguei" (e, se puder, envie o comprovante pelo WhatsApp, anexando o print). O Caixa confere e libera o seu pedido.</p></div>}
  </div>;
}
