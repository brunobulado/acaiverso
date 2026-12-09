
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    function autenticado() {
      return request.auth != null;
    }

    function clienteAnonimo() {
      return autenticado()
        && request.auth.token.firebase.sign_in_provider == 'anonymous';
    }

    function caixa() {
      return autenticado()
        && request.auth.token.email == 'caixa@acaiverso.app';
    }

    function preparo() {
      return autenticado()
        && request.auth.token.email == 'preparo@acaiverso.app';
    }

    function equipe() {
      return caixa() || preparo();
    }

    match /menu/{id} {
      allow read: if true;

      allow create, delete: if caixa();

      allow update: if caixa()
        || (
          preparo()
          && request.resource.data.diff(resource.data)
            .affectedKeys().hasOnly(['active'])
        );
    }

    match /config/{id} {
      allow read: if true;
      allow write: if caixa();
    }

    match /counters/orders {
      allow read: if autenticado();

      allow create: if autenticado()
        && request.resource.data.keys().hasOnly(['n'])
        && request.resource.data.n is int
        && request.resource.data.n == 1;

      allow update: if autenticado()
        && request.resource.data.diff(resource.data)
          .affectedKeys().hasOnly(['n'])
        && request.resource.data.n is int
        && request.resource.data.n == resource.data.n + 1;

      allow delete: if caixa();
    }

    match /orders/{id} {

      // Pedidos antigos sem ownerUid continuam consultáveis.
      // Pedidos novos exigem proprietário ou equipe.
      allow get: if !('ownerUid' in resource.data)
        || (
          autenticado()
          && (
            resource.data.ownerUid == request.auth.uid
            || equipe()
          )
        );

      // Apenas a equipe pode listar todos os pedidos.
      allow list: if equipe();

      // Criação pelo cliente.
      allow create: if
        request.resource.data.name is string
        && request.resource.data.name.size() <= 60
        && (
          (
            clienteAnonimo()
            && request.resource.data.origem == 'cliente'
            && request.resource.data.ownerUid == request.auth.uid
            && request.resource.data.status == 'pagamento'
            && request.resource.data.paid == false
          )
          ||
          (
            caixa()
            && request.resource.data.origem == 'caixa'
            && (
              (
                request.resource.data.status == 'fila'
                && request.resource.data.paid == true
              )
              ||
              (
                request.resource.data.status == 'pagamento'
                && request.resource.data.paid == false
              )
            )
          )
        );

      allow update: if

        // Caixa: administra pedidos ainda não pagos.
        (
          caixa()
          && resource.data.paid == false
          && resource.data.status in [
            'aguardando',
            'pagamento',
            'aprovacao'
          ]
          && request.resource.data.diff(resource.data)
            .affectedKeys()
            .hasOnly(['status', 'pay', 'paid', 'paidAt'])
          && request.resource.data.status in [
            'aguardando',
            'pagamento',
            'aprovacao',
            'fila',
            'cancelado'
          ]
          && (
            request.resource.data.status != 'fila'
            || request.resource.data.paid == true
          )
        )

        ||

        // Preparo: somente altera o status de pedidos pagos.
        (
          preparo()
          && resource.data.paid == true
          && request.resource.data.diff(resource.data)
            .affectedKeys()
            .hasOnly(['status'])
          && request.resource.data.status in [
            'preparo',
            'finalizado',
            'entregue'
          ]
        )

        ||

        // Cliente: somente o dono pode avisar que pagou.
        (
          clienteAnonimo()
          && resource.data.ownerUid == request.auth.uid
          && resource.data.origem == 'cliente'
          && resource.data.paid == false
          && resource.data.status == 'pagamento'
          && request.resource.data.status == 'aprovacao'
          && request.resource.data.paid == false
          && request.resource.data.diff(resource.data)
            .affectedKeys()
            .hasOnly(['status'])
        );

      allow delete: if caixa();
    }
  }
}
import {initializeApp} from 'firebase/app';
import {getFirestore} from 'firebase/firestore';
import {initializeAuth,browserSessionPersistence} from 'firebase/auth';
const app=initializeApp({
  apiKey:import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId:import.meta.env.VITE_FIREBASE_APP_ID,
});
export const db=getFirestore(app);
// O login vale só para a ABA atual: assim Caixa e Preparo podem ficar logados
// ao mesmo tempo no mesmo navegador, cada um na sua aba.
export const auth=initializeAuth(app,{persistence:browserSessionPersistence});
