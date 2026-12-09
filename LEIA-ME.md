# Açaí verso 🕷️🍇 — sistema de pedidos

3 telas: `/` (cliente, é o QR Code) • `/caixa` e `/preparo` (equipe, com login).
Tecnologias: React + Vite, Firebase (Firestore + Authentication), Netlify.

## 1. Rodar no computador
1. Instale o Node.js (versão LTS) em nodejs.org.
2. Na pasta do projeto: `npm install` e depois `npm run dev` (abre em http://localhost:5173).

## 2. Criar o Firebase (gratuito, plano Spark)
1. Acesse console.firebase.google.com → **Adicionar projeto** (pode desativar o Google Analytics).
2. **Build → Firestore Database → Criar banco de dados** (modo produção, região `southamerica-east1`).
3. **Build → Authentication → Começar → E-mail/senha → Ativar.** Na aba *Users*, **Adicionar usuário** duas vezes:
   - e-mail `caixa@acaiverso.app` com a senha do Caixa;
   - e-mail `preparo@acaiverso.app` com a senha do Preparo (mínimo 6 caracteres cada).
   Esses e-mails não precisam existir de verdade. Na tela só se digita a senha, e cada tela só abre com a senha da própria função.
4. **Visão geral → ícone `</>` (Web)** → registre o app → copie o `firebaseConfig`.
5. Copie `.env.example` para `.env` e preencha com esses valores (apiKey, authDomain, projectId, appId).
6. **Firestore → aba Regras:** apague tudo, cole o conteúdo de `firestore.rules` e clique em **Publicar**.

## 3. Primeiro uso
1. Abra `/caixa`, entre com a senha do Caixa, aba **Cardápio → Carregar cardápio de exemplo**, e ajuste os preços reais.
2. Abra `/` no celular, faça um pedido de teste e acompanhe o fluxo: Caixa aceita → confirma pagamento → Preparo faz → entrega.
3. Antes da feira, apague os pedidos de teste no console do Firebase (Firestore → `orders`) e, se quiser o contador do zero, a coleção `counters`.

## 4. Publicar no Netlify (grátis)
1. Suba o projeto para um repositório no GitHub (o `.env` NÃO sobe, está no `.gitignore`).
2. No Netlify: **Add new site → Import from Git** → escolha o repositório (build `npm run build`, pasta `dist`, já configurado no `netlify.toml`).
3. **Site settings → Environment variables:** crie as 4 variáveis `VITE_FIREBASE_...` com os mesmos valores do `.env`, e faça **Trigger deploy**.
4. No Firebase: **Authentication → Settings → Domínios autorizados → Adicionar** o endereço `seusite.netlify.app`.

## 5. QR Code
Gere o QR Code do endereço principal (ex.: `https://acaiverso.netlify.app/`) — só o link da raiz, nunca o `/caixa`. Mande o link para a gente montar o cartaz com a logo.

## Observações
- O total do pedido é calculado no celular do cliente (suficiente para uma feira escolar).
- Plano gratuito do Firebase: 50 mil leituras e 20 mil gravações por dia, mais que suficiente para o evento. Acompanhe em *Firestore → Uso*.

- Se quiser outros e-mails para as contas, troque em dois lugares: `src/lib.js` (EMAILS) e `firestore.rules` (funções `caixa()` e `preparo()`).
- O Preparo só enxerga pedidos já pagos e só consegue mudar o status deles; o Caixa só mexe em pedidos ainda não pagos. Isso é garantido pelas regras do Firestore, não só pela tela.

## Pix (QR Code e Copia e Cola)
1. Em `/caixa`, aba **Pix**: escolha o **tipo da chave** (telefone, CPF, CNPJ, e-mail ou aleatória), digite a chave (o formato é aplicado e validado automaticamente), informe o nome do recebedor e a cidade, e clique em **Salvar Pix**.
2. A prévia mostra um QR de R$ 1,00. Escaneie com o app do seu banco só para conferir o nome do recebedor (não precisa pagar).
3. Quando o Caixa aceita um pedido em Pix, o cliente vê na tela o QR Code com o valor exato e o Copia e Cola.
4. O Pix cai direto na chave cadastrada. O sistema NÃO descobre sozinho que o cliente pagou: o Caixa confere no app do banco e clica em "Confirmar pagamento".
5. Não precisa mudar as regras do Firestore: a configuração fica em `config/main`, que só o Caixa grava.

## Apagar pedidos de teste
Em `/caixa`, aba **Histórico**: marque os pedidos e clique em "Apagar selecionados", ou use o botão 🗑 de cada linha (pede confirmação). Para limpar tudo antes da feira, use "Zerar tudo": digite APAGAR e confirme. Isso também volta a numeração para #1.
Para o "zerar numeração" funcionar, publique de novo o conteúdo de `firestore.rules` na aba Regras do Firestore.

## QR Pix no Caixa e comprovante por WhatsApp
- Em `/caixa`, aba **Pix e WhatsApp**, cadastre também o **WhatsApp do financeiro** (número que recebe os comprovantes).
- Na aba **Pedidos**, coluna "Aguardando pagamento", o botão **Mostrar QR Pix** exibe o QR Code do pedido na tela do Caixa, para o cliente que paga no balcão.
- Na tela do cliente, junto do QR Code, aparece **Enviar comprovante por WhatsApp**. A conversa abre com a mensagem pronta, e o cliente anexa o print do comprovante. O WhatsApp não permite anexar o arquivo automaticamente.

## Fluxo de pedidos (versão com balcão e aprovação)
- **Portal (cliente):** o pedido já nasce "Aguardando pagamento" e, se for Pix, mostra o QR Code na hora. O cliente toca em "Já paguei" (e pode enviar o comprovante por WhatsApp): o pedido vai para "Aguardando aprovação".
- **Caixa, aba "➕ Novo pedido (balcão)":** o atendente monta o pedido de quem está na fila. "Criar e receber pagamento agora" manda direto ao preparo; "Criar (pagar depois)" deixa em "Aguardando pagamento".
- **Caixa, aba "Aguardando pagamento":** pedidos do portal e do balcão ainda não pagos. Botões: forma de pagamento, Mostrar QR Pix, Confirmar pagamento, Cancelar.
- **Caixa, aba "Aguardando aprovação":** pedidos que o cliente avisou ter pago por Pix. O Caixa confere o comprovante no WhatsApp e aprova (vai para o Preparo) ou devolve ("Não confere").
- Depois de atualizar o código, publique de novo o `firestore.rules` no Firebase (as regras mudaram).
