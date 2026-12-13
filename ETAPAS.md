# Etapas de implementação — Projeto 3 (CI/CD + Minikube)

Divisão do que falta (ver `TODO.md`) em etapas sequenciais. Marque `[x]` ao concluir.

## Etapa 1 — Testes E2E (Playwright)
- [x] Instalar `@playwright/test` como devDependency na raiz e o navegador Chromium
- [x] `e2e/playwright.config.js` subindo a stack real (backend + frontend buildado com `vite preview`; MySQL rodando à parte)
- [x] `e2e/global-setup.js`: cria a tabela `urls` (a partir de `server/schema.sql`) e limpa os dados
- [x] Proxy de short codes (7 caracteres) no `vite preview`, espelhando o nginx
- [x] Teste 1: colar URL → "Encurtar" → ver URL encurtada e o item na lista
- [x] Teste 2: acessar a URL encurtada e confirmar o redirect pra URL original
- [x] `npm run test:e2e` passando localmente

## Etapa 2 — Job de E2E no GitHub Actions
- [x] Job `e2e-tests` em `.github/workflows/ci.yml` com serviço `mysql:8.4`
- [x] Instalar dependências (raiz + `server/`) e o Chromium (`npx playwright install --with-deps chromium`)
- [x] Rodar `npm run test:e2e` e publicar o relatório do Playwright como artefato em caso de falha

## Etapa 3 — Manifests Kubernetes (`k8s/`)
- [x] `mysql-secret.yaml` — credenciais do MySQL
- [x] `mysql.yaml` — Deployment (1 réplica, `mysql:8.4`) + Service `mysql` + PVC + ConfigMap com `schema.sql` em `/docker-entrypoint-initdb.d/`
- [x] `backend.yaml` — Deployment (1 réplica) + Service `backend` (env via ConfigMap/Secret)
- [x] `frontend.yaml` — Deployment (**3 réplicas**) + Service `frontend`
- [x] `ingress.yaml` — Ingress NGINX `/` → Service `frontend`
- [x] `imagePullPolicy: Never`/`IfNotPresent` (imagens buildadas dentro do Minikube)

## Etapa 4 — Deploy e validação no Minikube
- [x] `minikube start --driver=docker` + `minikube addons enable ingress`
- [x] Build das imagens e carga no Minikube
  - O Minikube 1.39 usa **containerd** por padrão, e aí o `minikube docker-env` não funciona
    no Windows. Caminho que funciona em qualquer SO: `docker build` local +
    `minikube image load encurtador-backend:latest` / `encurtador-frontend:latest`.
  - Alternativa: `minikube start --container-runtime=docker` e então `docker-env`
    (`eval $(minikube docker-env)` no Linux/macOS).
- [x] `kubectl apply -f k8s/` e `kubectl get pods` → 3 frontend, 1 backend, 1 mysql `Running`
- [x] Fluxo completo (encurtar + redirecionar) funcionando via Ingress
  - Windows/driver docker: o IP do Minikube não é acessível do host; usar `minikube tunnel`
    ou `kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 8080:80`.
- [x] Balanceamento entre as 3 réplicas do frontend (logs dos pods) e dados persistindo
      após recriar o pod do MySQL (PVC)

## Etapa 5 — README
- [ ] Build das imagens pro Minikube
- [ ] Aplicar os manifests e habilitar o ingress
- [ ] Acessar a aplicação
- [ ] Rodar cada camada de teste localmente (unit, integration, E2E)

## Etapa 6 — Verificação final
- [ ] `cd server && npm run test:unit && npm run test:integration`
- [ ] `npm run test` (frontend)
- [ ] `npm run test:e2e` com MySQL no ar
- [ ] Minikube com todos os pods rodando e app acessível pelo Ingress
- [ ] GitHub Actions verde em um push/PR de teste
