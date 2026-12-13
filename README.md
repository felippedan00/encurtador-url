# Encurtador de URL

Encurtador de URLs com frontend em Vite + React e backend em Node.js + Express + MySQL,
com pipeline de CI no GitHub Actions e deploy em Kubernetes (Minikube).

## Sumário

- [Estrutura](#estrutura)
- [Arquitetura no Kubernetes](#arquitetura-no-kubernetes)
- [Deploy no Minikube](#deploy-no-minikube)
- [Testes](#testes)
- [CI (GitHub Actions)](#ci-github-actions)
- [Desenvolvimento local](#desenvolvimento-local)

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `/` | Frontend (Vite + React) e `Dockerfile` do frontend (build → nginx) |
| `/server` | Backend (Express + MySQL), `Dockerfile` e `schema.sql` |
| `/docker/nginx.frontend.conf` | nginx do frontend: serve o SPA e faz proxy de `/api/` e dos short codes pro backend |
| `/e2e` | Testes E2E (Playwright) |
| `/k8s` | Manifests Kubernetes |
| `/.github/workflows/ci.yml` | Pipeline de CI |

## Arquitetura no Kubernetes

```
            Ingress (nginx)  "/"
                   │
          Service frontend :80 ──► 3 pods frontend (nginx + SPA)
                                        │  /api/*  e  /<código de 7 caracteres>
          Service backend :3000 ◄───────┘
                   │
           1 pod backend (Express)
                   │
          Service mysql :3306 ──► 1 pod mysql:8.4 + PVC 1Gi
                                   (schema via ConfigMap em /docker-entrypoint-initdb.d)
```

| Manifest | Recursos |
| --- | --- |
| `k8s/mysql-secret.yaml` | Secret com as credenciais do MySQL (usadas também pelo backend) |
| `k8s/mysql.yaml` | ConfigMap do schema, PVC, Deployment (1 réplica) e Service `mysql` |
| `k8s/backend.yaml` | ConfigMap de ambiente, Deployment (1 réplica) e Service `backend` |
| `k8s/frontend.yaml` | Deployment (**3 réplicas**) e Service `frontend` |
| `k8s/ingress.yaml` | Ingress `/` → Service `frontend` |

> O schema do MySQL está copiado dentro de `k8s/mysql.yaml`. Se `server/schema.sql` mudar,
> atualize os dois.

## Deploy no Minikube

Pré-requisitos: [Docker](https://docs.docker.com/get-docker/),
[Minikube](https://minikube.sigs.k8s.io/docs/start/) e `kubectl`.

### 1. Subir o cluster e habilitar o Ingress

```bash
minikube start --driver=docker
minikube addons enable ingress
```

### 2. Buildar as imagens e carregar no Minikube

Os Deployments usam `imagePullPolicy: Never`, então as imagens precisam existir **dentro**
do Minikube. O jeito que funciona em qualquer sistema operacional é buildar no Docker local
e carregar no cluster (rode na raiz do repositório):

```bash
docker build -t encurtador-backend:latest ./server
docker build -t encurtador-frontend:latest .
minikube image load encurtador-backend:latest
minikube image load encurtador-frontend:latest
```

<details>
<summary>Alternativa: buildar direto no Docker do Minikube (<code>docker-env</code>)</summary>

Requer o runtime `docker` no cluster (o padrão das versões recentes do Minikube é
`containerd`, com o qual o `docker-env` não funciona no Windows):

```bash
minikube start --driver=docker --container-runtime=docker
```

Linux/macOS:

```bash
eval $(minikube docker-env)
docker build -t encurtador-backend:latest ./server
docker build -t encurtador-frontend:latest .
```

Windows (PowerShell):

```powershell
& minikube -p minikube docker-env --shell powershell | Invoke-Expression
docker build -t encurtador-backend:latest ./server
docker build -t encurtador-frontend:latest .
```

</details>

### 3. Aplicar os manifests

```bash
kubectl apply -f k8s/
kubectl wait --for=condition=Ready pod -l app=encurtador --timeout=300s
kubectl get pods
```

Resultado esperado: **3** pods `frontend-*`, **1** `backend-*` e **1** `mysql-*`, todos
`Running` e `1/1`. O backend só fica pronto depois que o MySQL responde (a readiness probe
consulta `/api/urls`), então ele pode levar alguns segundos a mais.

### 4. Acessar a aplicação

**Linux:** o IP do Minikube é acessível direto do host.

```bash
minikube ip        # abra http://<ip> no navegador
```

**Windows/macOS com driver docker:** o IP do Minikube não é acessível do host. Use uma das
opções abaixo e deixe o terminal aberto enquanto usa a aplicação:

```bash
minikube tunnel    # depois abra http://127.0.0.1 (pode pedir senha de administrador)
```

ou

```bash
kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 8080:80
# depois abra http://localhost:8080
```

As duas passam pelo Ingress, então o caminho é o mesmo do tráfego real.

### Atualizar após mudanças no código

```bash
docker build -t encurtador-frontend:latest .
minikube image load encurtador-frontend:latest
kubectl rollout restart deployment/frontend
```

(idem para o backend, com `./server`, `encurtador-backend` e `deployment/backend`).

### Remover

```bash
kubectl delete -f k8s/     # apaga também o PVC, ou seja, os dados do banco
minikube stop              # ou: minikube delete
```

## Testes

| Camada | Ferramenta | Onde | Quantidade |
| --- | --- | --- | --- |
| Unitários (backend) | Vitest + Supertest, `pool` mockado | `server/tests/unit/` | 16 |
| Unitários (frontend) | Vitest + Testing Library | `src/App.test.jsx` | 4 |
| Integração (backend) | Vitest + Supertest, MySQL real | `server/tests/integration/` | 4 |
| E2E | Playwright (Chromium) | `e2e/tests/` | 2 |

### Banco de teste

Os testes de integração e E2E usam um MySQL de verdade e **apagam a tabela `urls`** a cada
execução. Use um banco só para testes. Os valores padrão (os mesmos do CI) são:

| Variável | Valor padrão |
| --- | --- |
| `DB_HOST` | `127.0.0.1` |
| `DB_PORT` | `3306` |
| `DB_USER` | `encurtador_test` |
| `DB_PASSWORD` | `encurtador_test_pw` |
| `DB_NAME` | `encurtador_url_test` |

Para criar esse banco num MySQL local (pede a senha de root):

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS encurtador_url_test; CREATE USER IF NOT EXISTS 'encurtador_test'@'localhost' IDENTIFIED BY 'encurtador_test_pw'; GRANT ALL ON encurtador_url_test.* TO 'encurtador_test'@'localhost';"
```

Ou suba um MySQL descartável com Docker:

```bash
docker run -d --name mysql-test -p 3306:3306 -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=encurtador_url_test -e MYSQL_USER=encurtador_test -e MYSQL_PASSWORD=encurtador_test_pw mysql:8.4
```

A tabela é criada pelos próprios testes (a partir de `server/schema.sql`).

### Unitários

```bash
# backend
cd server
npm install
npm run test:unit

# frontend (na raiz)
npm install
npm run test
```

### Integração (backend)

Precisa do banco de teste no ar. As credenciais vêm das variáveis `DB_*`, que podem ficar
no `server/.env` (não versionado):

```bash
cd server
npm run test:integration
```

### E2E (Playwright)

Precisa do banco de teste no ar e das dependências da raiz **e** do `server/` instaladas.
O Playwright sobe sozinho o backend (porta 3000) e o frontend buildado com `vite preview`
(porta 4173). Os testes não usam o `server/.env`: sem variáveis `DB_*`, valem os padrões
da tabela acima.

```bash
npm install
npm install --prefix server
npx playwright install chromium   # só na primeira vez
npm run test:e2e
```

Testes cobertos:

1. Colar uma URL, clicar em "Encurtar" e ver a URL encurtada e o item na lista.
2. Acessar a URL encurtada e ser redirecionado para a original (e o contador ir a 1).

Em falha, o trace e o screenshot ficam em `e2e/test-results/`. Para abrir um trace:
`npx playwright show-trace e2e/test-results/<pasta>/trace.zip`.

## CI (GitHub Actions)

O workflow `.github/workflows/ci.yml` roda em push e pull request para a `main`:

| Job | O que faz |
| --- | --- |
| `backend-tests` | Sobe um MySQL 8.4 como serviço e roda os testes unitários e de integração |
| `frontend-tests` | Roda os testes unitários do frontend |
| `e2e-tests` | Depois dos dois anteriores: MySQL 8.4, Chromium e `npm run test:e2e`; em falha, publica o relatório do Playwright como artefato `playwright-report` |

## Desenvolvimento local

### Backend

1. Crie o banco e a tabela:

   ```bash
   mysql -u root -p < server/schema.sql
   ```

2. Instale as dependências e configure o ambiente:

   ```bash
   cd server
   npm install
   cp .env.example .env
   ```

   Edite o `.env` com as credenciais do seu MySQL local (`DB_HOST`, `DB_USER`,
   `DB_PASSWORD`, etc).

3. Inicie o servidor (`http://localhost:3000`):

   ```bash
   npm start      # ou: npm run dev (reinicia ao salvar)
   ```

### Frontend

Na raiz do projeto:

```bash
npm install
npm run dev
```

Abra o endereço exibido no terminal (geralmente `http://localhost:5173`). O Vite faz proxy
de `/api` e dos short codes pro backend, então o backend precisa estar rodando.

Outros comandos (raiz):

- `npm run build`: gera a versão de produção em `dist/`
- `npm run preview`: serve a build de produção (com o mesmo proxy)
- `npm run lint`: executa o linter (oxlint)
