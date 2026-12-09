
import { useEffect, useState } from 'react';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';

import {
  clientDb,
  ensureClientUser,
} from './firebase';

import Header from './Header';
import OrderForm from './OrderForm';
import PixPay from './PixPay';
import { useConfig } from './hooks.jsx';
import { createOrder } from './orders';
import {
  EM,
  LB,
  MS,
  ST,
  brl,
  desc,
  waLink,
} from './lib';

const KEY = 'acaiverso:pedido';

export default function Cliente() {
  const cfg = useConfig();

  const [id, setId] = useState(
    () => localStorage.getItem(KEY)
  );

  const [order, setOrder] = useState(null);
  const [clientUid, setClientUid] = useState(null);
  const [authError, setAuthError] = useState('');
  const [orderError, setOrderError] = useState('');

  // Inicializa ou recupera a identidade anônima.
  useEffect(() => {
    let active = true;

    ensureClientUser()
      .then(user => {
        if (active) {
          setClientUid(user.uid);
        }
      })
      .catch(error => {
        console.error(
          'Falha na autenticação anônima:',
          error
        );

        if (active) {
          setAuthError(
            'Não foi possível iniciar sua sessão. Atualize a página e tente novamente.'
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Acompanha o pedido utilizando o Firestore do cliente.
  useEffect(() => {
    if (!id || !clientUid) {
      if (!id) setOrder(null);
      return;
    }

    setOrderError('');

    return onSnapshot(
      doc(clientDb, 'orders', id),
      snapshot => {
        setOrder(
          snapshot.exists()
            ? { id: snapshot.id, ...snapshot.data() }
            : null
        );

        setOrderError('');
      },
      error => {
        console.error('Falha ao consultar pedido:', error);

        setOrderError(
          'Não foi possível acessar este pedido nesta sessão. Se necessário, inicie um novo pedido.'
        );
      }
    );
  }, [id, clientUid]);

  const novo = () => {
    localStorage.removeItem(KEY);
    setId(null);
    setOrder(null);
    setOrderError('');
  };

  useEffect(() => {
    if (order?.status === 'entregue') {
      const timer = setTimeout(novo, 5000);
      return () => clearTimeout(timer);
    }
  }, [order?.status]);

  // O cliente apenas informa que realizou o pagamento.
  // A confirmação continua sendo responsabilidade do Caixa.
  const avisar = async () => {
    if (!order?.id || !clientUid) return;

    try {
      await updateDoc(
        doc(clientDb, 'orders', order.id),
        { status: 'aprovacao' }
      );
    } catch (error) {
      console.error(
        'Falha ao avisar pagamento:',
        error
      );

      setOrderError(
        'Não foi possível enviar o aviso de pagamento. Atualize a página e tente novamente.'
      );
    }
  };

  if (authError) {
    return (
      <>
        <Header />
        <main>
          <div className="card">
            <b>Não foi possível iniciar o atendimento</b>
            <p>{authError}</p>
          </div>
        </main>
      </>
    );
  }

  if (!clientUid) {
    return (
      <>
        <Header />
        <main>
          <div className="card">
            Preparando seu atendimento…
          </div>
        </main>
      </>
    );
  }

  if (orderError && !order) {
    return (
      <>
        <Header />
        <main>
          <div className="card">
            <b>Não foi possível localizar seu pedido</b>
            <p>{orderError}</p>
            <button className="btn" onClick={novo}>
              Fazer novo pedido
            </button>
          </div>
        </main>
      </>
    );
  }

  if (order) {
    const fin = order.status === 'cancelado';

    const pixOk =
      order.pay === 'Pix' &&
      cfg.pix?.active &&
      cfg.pix?.key;

    return (
      <>
        <Header />

        <main>
          <div className="card hero">
            <div className="em">{EM[order.status]}</div>

            <h2 style={{ justifyContent: 'center' }}>
              Pedido #{order.num} — {order.name} ({order.turma})
            </h2>

            <p className="st">{LB[order.status]}</p>
            <p>{MS[order.status]}</p>

            {fin ? (
              <button
                className="btn"
                style={{
                  background: '#fff',
                  color: 'var(--pr)',
                }}
                onClick={novo}
              >
                Fazer novo pedido
              </button>
            ) : (
              <div className="steps">
                {ST.map((s, i) => (
                  <div
                    key={s}
                    className={
                      i <= ST.indexOf(order.status)
                        ? 'on'
                        : ''
                    }
                  >
                    {EM[s]}
                    <br />
                    {LB[s]}
                  </div>
                ))}
              </div>
            )}
          </div>

          {orderError && (
            <div className="card">
              <p>{orderError}</p>
            </div>
          )}

          {order.status === 'pagamento' && pixOk && (
            <PixPay
              pix={cfg.pix}
              total={order.total}
              wa={cfg.whatsapp}
              order={order}
              onPaid={avisar}
            />
          )}

          {order.status === 'pagamento' && !pixOk && (
            <div className="card">
              <b>Pagamento no Caixa</b>
              <p className="mu">
                Vá ao Caixa do quiosque e informe o número
                do seu pedido (#{order.num}) para pagar e
                liberar o preparo.
              </p>
            </div>
          )}

          {order.status === 'aprovacao' && cfg.whatsapp && (
            <div
              className="card"
              style={{ textAlign: 'center' }}
            >
              <h2 style={{ justifyContent: 'center' }}>
                📲 Comprovante
              </h2>

              <p className="mu">
                Envie o comprovante do Pix para o financeiro
                agilizar a aprovação (anexe o print na conversa).
              </p>

              <a
                className="btn"
                style={{
                  display: 'inline-block',
                  textDecoration: 'none',
                  background: '#128C7E',
                }}
                target="_blank"
                rel="noreferrer"
                href={waLink(cfg.whatsapp, order)}
              >
                📲 Enviar comprovante por WhatsApp
              </a>
            </div>
          )}

          <div className="card">
            <b>Seu pedido</b>

            <p>{desc(order)}</p>

            <p>
              <b>{brl(order.total)}</b> — pagamento: {order.pay}
            </p>

            <p className="mu">
              {order.status === 'entregue'
                ? 'Voltando ao início para um novo pedido…'
                : 'Esta tela atualiza sozinha.'}
            </p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Header />

      <main>
        <OrderForm
          welcome
          actions={[
            {
              label: 'Enviar pedido 🕷️',
              run: async data => {
                const { id: newId } = await createOrder(
                  data,
                  {
                    status: 'pagamento',
                    paid: false,
                    origem: 'cliente',
                  }
                );

                localStorage.setItem(KEY, newId);
                setId(newId);
              },
            },
          ]}
        />
      </main>
    </>
  );
}
