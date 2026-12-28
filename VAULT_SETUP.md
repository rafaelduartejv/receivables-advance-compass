# Configuração do HashiCorp Vault para Segredos

O Fluxia suporta **HashiCorp Vault** como provedor de segredos para a URL de conexão com o PostgreSQL, evitando expor senhas em arquivos `.env` ou variáveis de ambiente expostas.

---

## 1. Arquitetura

```
┌─────────────┐      HTTPS      ┌──────────────┐
│   Fluxia    │ ───────────────> │  HashiCorp   │
│  (app)      │   X-Vault-Token │    Vault     │
└─────────────┘      GET /v1/   │   (server)   │
                               └──────────────┘
                                         │
                              ┌──────────┴──────────┐
                              ▼                     ▼
                       secret/data/fluxia    outras...
                       {
                         "data": {
                           "DATABASE_URL": "postgresql://..."
                         }
                       }
```

---

## 2. Instalar o Vault

### Docker (recomendado para teste)

```bash
docker run --name vault-dev \
  -p 8200:8200 \
  -e VAULT_DEV_ROOT_TOKEN_ID=minha-senha-do-vault \
  -e VAULT_DEV_LISTEN_ADDRESS=0.0.0.0:8200 \
  hashicorp/vault:latest
```

O Vault estará disponível em: `http://localhost:8200`

Token de exemplo: `minha-senha-do-vault`

### Binário (produção)

Baixe de: https://developer.hashicorp.com/vault/downloads

```bash
vault server -dev -dev-root-token-id="minha-senha-do-vault"
```

---

## 3. Criar o segredo no Vault

Após iniciar o Vault, defina a URL do banco no caminho `secret/data/fluxia`:

```bash
# Definir variáveis de ambiente do cliente Vault
export VAULT_ADDR=http://localhost:8200
export VAULT_TOKEN=minha-senha-do-vault

# Escrever o segredo
vault kv put secret/fluxia DATABASE_URL="postgresql://fluxia_user:senha_forte@localhost:5432/fluxia"
```

Ou via API:

```bash
curl --header "X-Vault-Token: minha-senha-do-vault" \
     --request POST \
     --data '{"data": {"DATABASE_URL": "postgresql://fluxia_user:senha_forte@localhost:5432/fluxia"}}' \
     http://localhost:8200/v1/secret/data/fluxia
```

---

## 4. Configurar o Fluxia para usar Vault

Copie `.env.example` para `.env` e ajuste:

```env
# Usar Vault como provedor de segredos
SECRETS_PROVIDER=vault

# Endereço do Vault
VAULT_ADDR=http://localhost:8200

# Token de autenticação do Vault
VAULT_TOKEN=minha-senha-do-vault

# Caminho do segredo no Vault
VAULT_SECRET_PATH=secret/data/fluxia
```

### Como funciona no código

Quando `SECRETS_PROVIDER=vault`, o arquivo `src/lib/secrets.ts`:

1. Lê `VAULT_ADDR` e `VAULT_TOKEN` do `.env`
2. Faz uma requisição `GET` para `${VAULT_ADDR}/v1/${VAULT_SECRET_PATH}`
3. Extrai o valor da chave `DATABASE_URL` do JSON retornado
4. Passa essa URL para o pool de conexão PostgreSQL em `src/lib/db.ts`

Se o Vault estiver indisponível, a aplicação lançará um erro claro ao tentar conectar.

---

## 5. Exemplo de uso no código

```typescript
import { getDatabaseUrl } from '@/lib/secrets';
import { getPool } from '@/lib/db';

// Obter a URL do banco (do .env ou do Vault)
const url = await getDatabaseUrl();

// Obter o pool de conexão (lazy, inicializa na primeira chamada)
const pool = await getPool();

// Executar query
const rows = await pool.query('SELECT * FROM users');
```

---

## 6. Segurança recomendada

| Camada | Recomendação |
|--------|--------------|
| Token do Vault | Nunca commite no git. Use variáveis de ambiente do servidor ou CI/CD. |
| VAULT_ADDR | Use HTTPS em produção. |
| Políticas do Vault | Crie políticas restritas: o token do Fluxia deve ter acesso apenas ao caminho `secret/data/fluxia`. |
| Rotação | Rotacione o token do Vault periodicamente. |
| Auditoria | Habilite logs de auditoria do Vault para rastrear acessos a `DATABASE_URL`. |

---

## 7. Voltar para variáveis de ambiente

Se quiser desativar o Vault e voltar para `.env`:

```env
SECRETS_PROVIDER=env
DATABASE_URL="postgresql://postgres:senha@localhost:5432/fluxia"
```

---

## 8. Comandos úteis do Vault

```bash
# Ler um segredo
vault kv get secret/fluxia

# Listar segredos
vault kv list secret/

# Deletar um segredo
vault kv delete secret/fluxia

# Verificar status do Vault
vault status
```

---

## Arquivos relacionados

- `src/lib/secrets.ts` — Provedor de segredos (env + vault)
- `src/lib/db.ts` — Pool de conexão PostgreSQL (lazy init via segredos)
- `.env.example` — Exemplo de configuração com suporte a Vault
