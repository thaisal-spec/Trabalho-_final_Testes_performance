# Testes de Performance com k6 — E-commerce Performance Lab API

Este projeto implementa uma suíte completa e modularizada de testes de performance utilizando **k6** sobre a `ecommerce_performance_lab_api`, cobrindo todos os conceitos solicitados de engenharia de performance e análise de SLO (latência esperada de até **400 ms**).

---

## Como Executar o Projeto

### 1. Iniciar a API local
Em um terminal na raiz do projeto, instale as dependências e suba o servidor:
```bash
npm install
npm start
```
A API ficará disponível em `http://localhost:3000` (documentação Swagger em `http://localhost:3000/api-docs`).

### 2. Executar os testes de performance com k6
Em um **segundo terminal**, execute o arquivo orquestrador:
```bash
k6 run test/k6/main.js
```

*(Opcional)* Para alterar a URL ou credenciais via variáveis de ambiente:
```bash
k6 run -e BASE_URL=http://localhost:3000 -e ADMIN_EMAIL=admin@ecommerce.local -e ADMIN_PASSWORD=123456 test/k6/main.js
```

---

## Estrutura Modularizada (`test/k6/`)

```text
test/k6/
├── config/
│   └── env.js              # Variáveis de ambiente (__ENV) e Thresholds (SLO)
├── data/
│   └── users.json          # Massa de dados externa para Data-Driven Testing
├── metrics/
│   └── customMetrics.js    # Métricas customizadas (Trend, Rate e Counter)
├── scenarios/
│   ├── closedModel.js      # Fluxo transacional completo (Modelo Fechado)
│   ├── openModel.js        # Fluxo de busca de alto throughput (Modelo Aberto)
│   └── bottleneckAudit.js  # Auditoria de endpoints para detecção de gargalos
├── utils/
│   └── dataGenerator.js    # Gerador dinâmico de usuários únicos
└── main.js                 # Orquestrador principal (options, scenarios e setup)
```

---

## Onde Cada Conceito Foi Aplicado no Código

| Conceito | Arquivo(s) e Localização | Como foi implementado |
| :--- | :--- | :--- |
| **Ramp-up e Ramp-down (`stages`)** | `test/k6/main.js` (linhas 12–16) | Configurado no cenário `compra_modelo_fechado` com `ramping-vus`: sobe de 1 para 10 VUs em 15s (*ramp-up*), mantém 10 VUs por 30s e reduz gradualmente para 0 VUs em 15s (*ramp-down*). |
| **Think Time (`sleep`)** | `test/k6/scenarios/closedModel.js` (linhas 19, 34, 51, 68) | Uso de `sleep(1)` e `sleep(1.5)` entre as etapas de cadastro, login, adição ao carrinho e checkout para simular o tempo real de navegação do usuário. |
| **Checks** | `closedModel.js`, `openModel.js`, `bottleneckAudit.js`, `main.js` | Validações funcionais de código de status HTTP (`200`, `201`), presença do token JWT, geração de ID de pedido e tempo de resposta abaixo do SLO de 400 ms. |
| **Thresholds** | `test/k6/config/env.js` (linhas 7–16) e `test/k6/main.js` (linha 8) | Definição dos critérios de aceite do teste: `http_req_duration: ['p(95)<400']` (SLO exigido), `http_req_failed: ['rate<0.05']`, `checks: ['rate>0.95']` e limites nas métricas customizadas. |
| **Geração dinâmica de dados únicos** | `test/k6/utils/dataGenerator.js` (linhas 1–16) e `closedModel.js` (linha 9) | A função `generateUniqueUser()` gera nomes, e-mails e senhas exclusivos combinando `Date.now()`, `__VU`, `__ITER` e caracteres aleatórios (`randomString`), evitando conflito de e-mail duplicado no `POST /auth/register`. |
| **Reaproveitamento de dados de outra request** | `test/k6/scenarios/closedModel.js` (linhas 28, 38, 45, 55) e `test/k6/main.js` (linhas 54–62) | O `token` JWT retornado por `POST /auth/login` é extraído e reutilizado no header `Authorization: Bearer` das requisições protegidas (`/cart/items` e `/orders`), além do `sampleProductId` capturado em `setup()`. |
| **Variáveis de ambiente** | `test/k6/config/env.js` (linhas 1–5) | Leitura de `__ENV.BASE_URL`, `__ENV.ADMIN_EMAIL` e `__ENV.ADMIN_PASSWORD` com valores padrão de fallback para facilitar a execução em diferentes ambientes. |
| **SharedArray (Data-Driven Test)** | `test/k6/scenarios/openModel.js` (linhas 7–9) e `test/k6/data/users.json` | Carregamento eficiente em memória compartilhada da massa de termos e filtros de busca a partir do arquivo JSON externo para parametrizar o endpoint `GET /search/products`. |
| **Função `setup`** | `test/k6/main.js` (linhas 43–63) | Executada uma única vez antes da fase de carga para autenticar o usuário administrador, consultar `GET /products` e distribuir `adminToken` e `sampleProductId` para os cenários. |
| **Métricas customizadas** | `test/k6/metrics/customMetrics.js` (linhas 1–6) | Criação das métricas `checkout_duration` (`Trend`), `search_duration` (`Trend`), `business_errors` (`Rate`) e `orders_created_total` (`Counter`). |
| **Carga com Modelo Fechado** | `test/k6/main.js` (cenário `compra_modelo_fechado`, linhas 9–18) | Utiliza o executor `ramping-vus`, onde a taxa de chegada de novas requisições depende diretamente da conclusão da iteração atual de cada usuário virtual (VUs). |
| **Carga com Modelo Aberto** | `test/k6/main.js` (cenário `busca_modelo_aberto`, linhas 20–28) | Utiliza o executor `constant-arrival-rate`, disparando uma taxa constante de **20 iterações/segundo** durante 45s independentemente do tempo de resposta da API. |
| **Modularização de testes** | Diretório `test/k6/` | Separação clara de responsabilidades entre configurações (`config/`), massa de dados (`data/`), métricas (`metrics/`), utilitários (`utils/`), cenários (`scenarios/`) e orquestração (`main.js`). |

---

## Bônus: Endpoints com Erros/Comportamento Acima do Esperado Identificados

Durante as execuções dos testes de carga (`~1.390 requisições` em `~62s`, com até `23 VUs` simultâneos), a latência geral manteve-se dentro do SLO (`p(95) = 82.88 ms < 400 ms`), porém foram identificados **2 endpoints críticos com alta taxa de falha** sob concorrência e desgaste de estoque em memória:

1. **`POST /orders` (Finalização de Pedido / Checkout):**
   * **Problema:** Alta taxa de rejeição HTTP sob carga concorrente (entre **88% e 94% de falhas**).
   * **Evidência k6:** Na 1ª execução, de `103` tentativas de fechamento de pedido, apenas `13` retornaram `HTTP 201` (`✗ order status 201: 12% — ✓ 13 / ✗ 90`). Na 2ª execução consecutiva, a falha subiu para **94%** (`✗ order status 201: 6% — ✓ 7 / ✗ 96`), elevando o `http_req_failed` geral para **10.28%** (acima do threshold de `5%`).

2. **`POST /cart/items` (Adição de Produtos ao Carrinho):**
   * **Problema:** Degradação funcional progressiva sob requisições contínuas devido à exaustão de estoque do produto em memória sem reposição automática e falta de tratamento de concorrência.
   * **Evidência k6:** Na 1ª execução (com estoque inicial cheio) obteve 100% de sucesso, mas na 2ª execução contínua **45,6% das requisições falharam** (`✗ cart add status 200/201: 54% — ✓ 56 / ✗ 47`).
