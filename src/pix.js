// Gera o "Pix Copia e Cola" (BR Code estático) no padrão do Banco Central.
// O mesmo texto vira o QR Code. Não precisa de servidor nem de API de banco.
const tlv=(id,v)=>id+String(v.length).padStart(2,'0')+v;

export function crc16(s){
  let c=0xFFFF;
  for(let i=0;i<s.length;i++){
    c^=s.charCodeAt(i)<<8;
    for(let j=0;j<8;j++) c=(c&0x8000)?((c<<1)^0x1021):(c<<1);
    c&=0xFFFF;
  }
  return c.toString(16).toUpperCase().padStart(4,'0');
}

// Nome e cidade: sem acento, só letras/números/espaço (limite do padrão: 25 e 15).
const clean=(s,max)=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 ]/g,'').trim().slice(0,max);

// Valida CPF pelos dígitos verificadores (para não confundir CPF com telefone).
const cpfOk=d=>{
  if(d.length!==11||/^(\d)\1+$/.test(d)) return false;
  const dv=n=>{let s=0;for(let i=0;i<n;i++) s+=Number(d[i])*(n+1-i);const r=(s*10)%11;return r===10?0:r};
  return dv(9)===Number(d[9])&&dv(10)===Number(d[10]);
};

// Aceita CPF/CNPJ com ou sem pontuação, e-mail, chave aleatória e telefone (com ou sem +55).
export function normalizeKey(raw){
  const k=String(raw||'').trim();
  if(k.includes('@')) return k.toLowerCase();
  if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return k.toLowerCase();
  const d=k.replace(/\D/g,'');
  if(k.startsWith('+')) return '+'+d;
  if(d.length===14) return d;                              // CNPJ
  if(d.length===11&&cpfOk(d)) return d;                    // CPF
  if(d.length===10||d.length===11) return '+55'+d;         // telefone: DDD + número
  if((d.length===12||d.length===13)&&d.startsWith('55')) return '+'+d;
  return d;
}

export function keyType(raw){
  const n=normalizeKey(raw);
  if(n.includes('@')) return 'e-mail';
  if(n.includes('-')) return 'chave aleatória';
  if(n.startsWith('+')) return 'telefone';
  if(n.length===14) return 'CNPJ';
  if(n.length===11) return 'CPF';
  return 'chave desconhecida';
}

export function buildPixPayload({key,name,city,amount,txid='***'}){
  const acct=tlv('00','br.gov.bcb.pix')+tlv('01',normalizeKey(key));
  let p=tlv('00','01')+tlv('26',acct)+tlv('52','0000')+tlv('53','986');
  if(amount>0) p+=tlv('54',Number(amount).toFixed(2));
  p+=tlv('58','BR')+tlv('59',clean(name,25)||'RECEBEDOR')+tlv('60',clean(city,15)||'CIDADE')+tlv('62',tlv('05',txid));
  p+='6304';
  return p+crc16(p);
}

// ---------- Tipo de chave: máscara de digitação e validação ----------
export const KEY_TYPES=[
  {id:'telefone',label:'Telefone',ph:'(21) 99999-9999'},
  {id:'cpf',label:'CPF',ph:'000.000.000-00'},
  {id:'cnpj',label:'CNPJ',ph:'00.000.000/0000-00'},
  {id:'email',label:'E-mail',ph:'nome@email.com'},
  {id:'aleatoria',label:'Chave aleatória',ph:'00000000-0000-0000-0000-000000000000'},
];
const digits=s=>String(s||'').replace(/\D/g,'');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const cnpjOk=d=>{
  if(d.length!==14||/^(\d)\1+$/.test(d)) return false;
  const dv=n=>{
    const w=n===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];
    let s=0;for(let i=0;i<n;i++) s+=Number(d[i])*w[i];
    const r=s%11;return r<2?0:11-r;
  };
  return dv(12)===Number(d[12])&&dv(13)===Number(d[13]);
};

// Formata enquanto a pessoa digita (o "+55" do telefone aparece fixo na tela).
export function maskKey(type,raw){
  const s=String(raw||'');
  if(type==='telefone'){
    let d=digits(s);
    if((s.trim().startsWith('+')||d.length>11)&&d.startsWith('55')) d=d.slice(2);
    d=d.slice(0,11);
    if(!d) return '';
    let o='('+d.slice(0,2);
    if(d.length>=3) o+=') ';
    const rest=d.slice(2),cut=d.length>10?5:4;
    o+=rest.slice(0,cut);
    if(rest.length>cut) o+='-'+rest.slice(cut);
    return o;
  }
  if(type==='cpf'){
    return digits(s).slice(0,11).replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/,'$1.$2.$3').replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/,'$1.$2.$3-$4');
  }
  if(type==='cnpj'){
    return digits(s).slice(0,14).replace(/^(\d{2})(\d)/,'$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/,'$1.$2.$3').replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/,'$1.$2.$3/$4').replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/,'$1.$2.$3/$4-$5');
  }
  if(type==='email') return s.replace(/\s/g,'').toLowerCase();
  if(type==='aleatoria'){
    const hex=s.toLowerCase().replace(/[^0-9a-f]/g,'').slice(0,32);
    const out=[];let i=0;
    for(const n of [8,4,4,4,12]){const part=hex.slice(i,i+n);if(!part)break;out.push(part);i+=n}
    return out.join('-');
  }
  return s;
}

// Valida de acordo com o tipo escolhido e devolve a chave no formato do Pix.
export function validateKey(type,masked){
  const s=String(masked||'').trim(),d=digits(s);
  if(!s) return {ok:false,key:'',msg:''};
  if(type==='telefone'){
    if(d.length<10||d.length>11) return {ok:false,key:'',msg:'Digite o DDD e o número (10 ou 11 dígitos).'};
    if(!/^[1-9][1-9]/.test(d)) return {ok:false,key:'',msg:'DDD inválido.'};
    if(d.length===11&&d[2]!=='9') return {ok:false,key:'',msg:'Celular com 11 dígitos começa com 9 depois do DDD.'};
    return {ok:true,key:'+55'+d,msg:''};
  }
  if(type==='cpf')  return cpfOk(d)?{ok:true,key:d,msg:''}:{ok:false,key:'',msg:'CPF inválido. Confira os 11 números.'};
  if(type==='cnpj') return cnpjOk(d)?{ok:true,key:d,msg:''}:{ok:false,key:'',msg:'CNPJ inválido. Confira os 14 números.'};
  if(type==='email'){
    const ok=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&s.length<=77;
    return ok?{ok:true,key:s.toLowerCase(),msg:''}:{ok:false,key:'',msg:'E-mail inválido (exemplo: nome@email.com).'};
  }
  if(type==='aleatoria') return UUID.test(s)?{ok:true,key:s,msg:''}:{ok:false,key:'',msg:'A chave aleatória tem 32 letras/números no formato 8-4-4-4-12.'};
  return {ok:false,key:'',msg:'Escolha o tipo da chave.'};
}

// Descobre o tipo de uma chave já salva e mostra com a máscara.
export function inferType(key){
  const k=String(key||'');
  if(k.includes('@')) return 'email';
  if(k.includes('-')) return 'aleatoria';
  if(k.startsWith('+')) return 'telefone';
  if(k.length===14) return 'cnpj';
  if(k.length===11) return 'cpf';
  return 'telefone';
}
export const displayKey=(type,key)=>maskKey(type,type==='telefone'?String(key||'').replace(/^\+55/,''):key);
