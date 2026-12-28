# Fluxia — Antecipação de Recebíveis

Plataforma demonstrativa (MVP) de **antecipação de recebíveis** via chatbot/WhatsApp com atendimento humano, cadastro de cedentes e sacados, upload de documentos, simulação de risco, assinatura digital de contrato e liquidação simulada via Pix.

> ⚠️ **Modo demonstrativo:** dados armazenados em memória. Persistência em PostgreSQL preparada (migrations e seeds inclusos) para ativação futura.

---

## 📋 Sumário

- [Funcionalidades](#funcionalidades)
- [Fluxo de Operação](#fluxo-de-operação)
- [Ferramentas e Stack](#ferramentas-e-stack)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Banco de Dados (PostgreSQL)](#banco-de-dados-postgresql)
- [Como Executar](#como-executar)
- [Testes](#testes)
- [Roadmap](#roadmap)

---

## 🚀 Funcionalidades

### 1. Chatbot e Atendimento (WhatsApp / Chat)
- **Detecção de intents** por palavras-chave: saudação, simular antecipação, solicitar antecipação, consultar status, consultar documentos, falar com atendente, desconhecido.
- **Respostas customizáveis** por intent com placeholders `{{name}}`, `{{company}}`, `{{whatsapp}}`.
- **Configuração do WhatsApp:** número, habilitado/desabilitado, nome da empresa (apenas administrador).
- **Transferência para atendente humano:** quando o usuário solicita atendimento humano, a conversa entra na fila.
- **Painel de atendimento humano** (`/atendimento`): fila de conversas, atribuição a operador, encerramento e reabertura.

### 2. Área do Cedente — Recebíveis (`/recebiveis`)
- **Carteira de recebíveis:** lista de títulos disponíveis com valor, vencimento, origem e status.
- **Minhas solicitações:** acompanhamento das operações de antecipação solicitadas pelo usuário logado.
- **Simulação integrada:** simule valor líquido, custo e taxa diretamente da carteira.
- **Análise de risco:** score, nível (baixo/médio/alto/crítico), taxa sugerida e valor máximo elegível.
- **Liquidação simulada via Pix:** botão "Liquidar via Pix" nas operações em análise.

### 3. Cadastro de Participantes (`/cadastros`)
- Cadastro de **cedentes** e **sacados** com validação de **CNPJ** (dígitos verificadores).
- Formatação automática de CNPJ (`00.000.000/0000-00`).
- Filtros por tipo de cadastro e busca por nome/documento.

### 4. Upload de Documentos (NF-e) (`/recebiveis`)
- Anexo de documentos por recebível (CNPJ, Contrato Social, Comprovante de Endereço, Identificador do Sacado, Outro).
- Lista de documentos enviados com status (pendente, analisando, aprovado, rejeitado, solicitado).

### 5. Assinatura Digital do Contrato
- **Canvas de assinatura:** desenho com mouse/touch, botões de limpar e novo traço.
- **Contrato de antecipação:** exibição de partes, valores (nominal, taxa, líquido) e declaração.
- **Fluxo integrado:** simular → **assinar contrato digitalmente** → registrar operação (bloqueia registro sem assinatura).

### 6. Dashboard (`/`)
- Estatísticas: total em recebíveis, disponível para antecipar, antecipado no período, liquidado via Pix, integrações configuradas.
- Gráficos dinâmicos (Recharts): linha (fluxo de recebíveis vs antecipações) e pizza (distribuição de status das operações).
- Tabela de recebíveis recentes com busca e filtros.

### 7. Integrações (`/integracoes`)
- Cadastro de integrações SOAP e REST com endpoint, operação, fluxo, autenticação (none/bearer/basic) e mapeamento de payload.
- Editor de integrações com execução simulada.

### 8. Configurações (`/configuracoes`)
- Configuração do número do WhatsApp e status do chatbot.
- Customização das respostas do chatbot por intent.
- Webhooks e configurações de BPO.

---

## 🔄 Fluxo de Operação

```
1. Usuário acessa o chat (WhatsApp / Web)
   └──→ Detecção de intent (saudação, simular, solicitar, etc.)
   └──→ Resposta automática customizável

2. Simulação de Antecipação
   └──→ Seleciona recebível da carteira
   └──→ Informa taxa / desconto
   └──→ Sistema exibe: valor nominal, custo estimado, valor líquido
   └──→ Motor de elegibilidade: score de risco, nível, taxa sugerida, valor máximo

3. Assinatura Digital do Contrato
   └──→ Exibe contrato com dados da operação
   └──→ Usuário assina via canvas (mouse/touch)
   └──→ Contrato marcado como assinado

4. Registro da Operação
   └──→ Operação criada com status "Em análise"
   └──→ Vinculada ao recebível e ao cedente (criador)
   └──→ CNPJ do sacado registrado para análise de risco

5. (Opcional) Liquidação via Pix
   └──→ Botão "Liquidar via Pix" na operação
   └──→ Pagamento simulado com status "liquidado"
   └──→ Webhook de pagamento liquidado disparado

6. (Opcional) Atendimento Humano
   └──→ Usuário solicita atendente no chat
   └──→ Conversa entra na fila do painel /atendimento
   └──→ Gestor atribui operador e atende a conversa
```

---

## 🛠️ Ferramentas e Stack

| Camada | Tecnologia |
|--------|------------|
| Frontend | React 19 + TypeScript |
| Roteamento | TanStack Router |
| Build | Vite 8 |
| Estilização | Tailwind CSS 4 |
| Ícones | Lucide React |
| Gráficos | Recharts |
| Formulários | React Hook Form + Zod |
| Testes | Vitest + Testing Library |
| Banco (preparado) | PostgreSQL |
| Estado | React Context (Workspace) |
| Armazenamento atual | In-memory (demo) |

---

## 📁 Estrutura do Projeto

```
receivables-advance-compass/
├── src/
│   ├── lib/
│   │   ├── chat.ts              # Chat, conversas, intents, config do bot
│   │   ├── cnpj.ts              # Validação e formatação de CNPJ
│   │   ├── demo.ts              # Dados demo (recebíveis, integrações)
│   │   ├── risk-engine.ts       # Motor de risco e elegibilidade
│   │   ├── simulation.ts        # Cálculo de simulação (custo, líquido, taxa)
│   │   ├── reconciliation.ts    # Pagamentos, documentos, BPO, webhooks
│   │   ├── schema.ts            # Tipos TypeScript de todas as tabelas (PostgreSQL)
│   │   ├── migrations.sql       # SQL de criação das 13 tabelas
│   │   ├── seeds.sql            # Dados iniciais demonstrativos
│   │   └── auth.ts              # Autenticação e autorização (roles)
│   ├── components/
│   │   ├── platform/
│   │   │   ├── ux.tsx           # EmptyState, LoadingButton, Skeleton, LoadingSpinner
│   │   │   ├── workspace.tsx    # Contexto global (auth, operações, chat, documentos)
│   │   │   ├── dashboard.tsx    # Dashboard com gráficos Recharts
│   │   │   ├── simulation-dialog.tsx  # Dialog de simulação + elegibilidade
│   │   │   ├── signature-pad.tsx      # Canvas de assinatura digital
│   │   │   ├── antecipacao-contrato.tsx # Contrato + integração ao fluxo
│   │   │   ├── document-upload.tsx    # Upload de documentos (NF-e)
│   │   │   └── integration-editor.tsx # Editor de integrações
│   │   └── ui/                  # Componentes base (shadcn-like)
│   ├── routes/
│   │   ├── index.tsx            # Dashboard (visão geral)
│   │   ├── recebiveis.tsx       # Área do Cedente (carteira/minhas + upload)
│   │   ├── antecipacoes.tsx     # Lista de operações + liquidação Pix
│   │   ├── cadastros.tsx        # Cadastro cedente/sacado
│   │   ├── cadastro-conta.tsx   # Conta e documentos do usuário
│   │   ├── chat.tsx             # Chat central + fluxo WhatsApp
│   │   ├── atendimento.tsx      # Painel de atendimento humano
│   │   ├── configuracoes.tsx    # Configurações WhatsApp + chatbot
│   │   ├── integracoes.tsx      # Integrações SOAP/REST
│   │   ├── usuarios.tsx         # Gestão de usuários
│   │   ├── atividade.tsx        # Logs de atividade
│   │   └── __root.tsx           # Root route + ErrorComponent
│   └── test/
│       └── eligibility.test.ts  # Testes de elegibilidade (20/20 passando)
├── package.json
├── vite.config.ts
├── vitest.config.ts
└── README.md
```

---

## 🗄️ Banco de Dados (PostgreSQL)

O projeto está preparado para PostgreSQL. Não é necessário banco para rodar o modo demo, mas as migrations e seeds estão prontos.

### Tabelas (13 no total)

| Tabela | Descrição |
|--------|-----------|
| `users` | Usuários do sistema (autenticação, roles, perfil) |
| `participants` | Cedentes, sacados, gestores, administradores |
| `receivables` | Títulos de recebíveis (cedente_cnpj × sacado_cnpj) |
| `operations` | Operações de antecipação |
| `documents` | Documentos enviados (NF-e, contrato social, etc.) |
| `payments` | Pagamentos / liquidações (Pix, TED, DOC, boleto) |
| `contracts` | Contratos assinados digitalmente |
| `conversations` | Conversas do chat / atendimento |
| `messages` | Mensagens das conversas |
| `integrations` | Integrações SOAP e REST |
| `webhooks` | Webhooks configurados |
| `chat_configs` | Configuração do chatbot / WhatsApp |

### Índices
Criados índices em chaves estrangeiras e campos frequentemente filtrados (`status`, `cedente_cnpj`, `sacado_cnpj`, `operation_id`, `receivable_id`, `flow`, `is_active`).

### Como ativar o PostgreSQL

```bash
# 1. Criar o banco
createdb -U postgres fluxia

# 2. Rodar as migrations (cria todas as tabelas)
psql -U postgres -d fluxia -f src/lib/migrations.sql

# 3. Rodar os seeds (popula dados demo)
psql -U postgres -d fluxia -f src/lib/seeds.sql
```

Após isso, basta substituir os arrays in-memory em `workspace.tsx`, `demo.ts`, `chat.ts` e `reconciliation.ts` por queries ao PostgreSQL.

---

## ▶️ Como Executar

### Pré-requisitos
- Node.js 18+
- npm ou yarn

### Instalação e execução

```bash
# Entrar na pasta do projeto
cd receivables-advance-compass

# Instalar dependências
npm install

# Executar em modo desenvolvimento
npm run dev

# Acessar: http://localhost:8080
```

### Scripts disponíveis

| Script | Descrição |
|--------|-----------|
| `npm run dev` | Inicia servidor de desenvolvimento (porta 8080) |
| `npm run build` | Gera build de produção |
| `npm run preview` | Preview do build de produção |
| `npm run test` | Executa suíte de testes (Vitest) |
| `npm run lint` | Executa ESLint |
| `npm run format` | Formata código com Prettier |

### Usuários de demonstração

| E-mail | Senha | Role |
|--------|-------|------|
| admin@fluxia.demo | admin123 | administrador |
| gestor@fluxia.demo | admin123 | gestor |
| cedente@fluxia.demo | admin123 | cedente |
| sacado@fluxia.demo | admin123 | sacado |

---

## ✅ Testes

```bash
npm run test
```

Resultado esperado: **20/20 testes passando** (testes de motor de elegibilidade em `src/test/eligibility.test.ts`).

---

## 🗺️ Roadmap

### ✅ Concluído (MVP funcional)
- Chatbot com intents e respostas customizáveis
- Atendimento humano com fila e atribuição
- Área do Cedente com simulação e análise de risco
- Cadastro de cedente/sacado com validação de CNPJ
- Upload de documentos (simulado)
- Assinatura digital do contrato integrada ao fluxo
- Dashboard com gráficos dinâmicos
- Liquidação simulada via Pix
- Configurações WhatsApp e integrações
- Schema, migrations e seeds para PostgreSQL

### 🔄 Em andamento / Próximos passos
1. **Conectar PostgreSQL** — substituir in-memory por queries SQL
2. **Upload real de arquivo** — armazenar NF-e em disco/S3 + referência na tabela `documents`
3. **Contrato assinado persistido** — salvar `signed_data_url` e `hash` na tabela `contracts`
4. **Integração com bureaus de crédito** — substituir `DEMO_SACADOS` por consulta real (Serasa/Boa Vista/SCPC)

### 📌 Baixa prioridade
- Open Finance (consentimento bancário real)
- Notificações push/WhatsApp reais (Twilio/Meta API)
- Multi-tenancy (múltiplas empresas isoladas)

---

## 📄 Licença

Projeto demonstrativo interno — Fluxia.

---

*Última atualização: 28/12/2026*