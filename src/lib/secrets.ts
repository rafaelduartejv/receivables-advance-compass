/**
 * Gerenciamento de segredos para conexão com banco de dados.
 *
 * Suporta múltiplos provedores:
 * - 'env' (padrão): lê de variáveis de ambiente (.env)
 * - 'vault': HashiCorp Vault (implementação em src/lib/vault-secrets.ts)
 *
 * Para usar HashiCorp Vault, defina SECRETS_PROVIDER=vault no .env
 * e configure VAULT_ADDR, VAULT_TOKEN e VAULT_SECRET_PATH.
 */

export type SecretsProvider = 'env' | 'vault';

export interface SecretProvider {
  getSecret(key: string): Promise<string | null>;
  getAllSecrets(): Promise<Record<string, string>>;
}

let activeProvider: SecretProvider | null = null;

export function setSecretsProvider(provider: SecretProvider): void {
  activeProvider = provider;
}

export function getSecretsProvider(): SecretProvider {
  if (!activeProvider) {
    const providerName = (process.env.SECRETS_PROVIDER as SecretsProvider) ?? 'env';
    activeProvider =
      providerName === 'vault' ? createVaultProvider() : createEnvProvider();
  }
  return activeProvider;
}

export async function getSecret(key: string): Promise<string | null> {
  return getSecretsProvider().getSecret(key);
}

export async function getDatabaseUrl(): Promise<string> {
  const url = await getSecret('DATABASE_URL');
  if (!url) {
    throw new Error('DATABASE_URL não configurada. Defina no .env ou no Vault.');
  }
  return url;
}

// ---------- Provedor: Variáveis de Ambiente ----------

function createEnvProvider(): SecretProvider {
  return {
    getSecret: (key: string) => Promise.resolve(process.env[key] ?? null),
    getAllSecrets: () =>
      Promise.resolve(Object.fromEntries(
        Object.entries(process.env).filter(([k]) =>
          k.startsWith('DATABASE_') || k.startsWith('VAULT_') || k.startsWith('SECRETS_')
        )
      )),
  };
}

// ---------- Provedor: HashiCorp Vault (placeholder) ----------

function createVaultProvider(): SecretProvider {
  return {
    getSecret: async (key: string) => {
      const vaultAddr = process.env.VAULT_ADDR;
      const vaultToken = process.env.VAULT_TOKEN;
      const secretPath = process.env.VAULT_SECRET_PATH ?? 'secret/data/fluxia';

      if (!vaultAddr || !vaultToken) {
        throw new Error(
          'VAULT_ADDR e VAULT_TOKEN devem ser definidos para usar o provedor Vault.'
        );
      }

      try {
        const response = await fetch(`${vaultAddr}/v1/${secretPath}`, {
          headers: { 'X-Vault-Token': vaultToken },
        });

        if (!response.ok) {
          throw new Error(`Vault retornou ${response.status}`);
        }

        const data = await response.json();
        const secret = data.data?.data?.[key] ?? data.data?.[key];
        return secret ?? null;
      } catch (e) {
        throw new Error(
          `Erro ao buscar segredo "${key}" do Vault: ${e instanceof Error ? e.message : String(e)}`
        );
      }
    },
    getAllSecrets: async () => {
      const vaultAddr = process.env.VAULT_ADDR;
      const vaultToken = process.env.VAULT_TOKEN;
      const secretPath = process.env.VAULT_SECRET_PATH ?? 'secret/data/fluxia';

      if (!vaultAddr || !vaultToken) {
        throw new Error(
          'VAULT_ADDR e VAULT_TOKEN devem ser definidos para usar o provedor Vault.'
        );
      }

      try {
        const response = await fetch(`${vaultAddr}/v1/${secretPath}`, {
          headers: { 'X-Vault-Token': vaultToken },
        });

        if (!response.ok) {
          throw new Error(`Vault retornou ${response.status}`);
        }

        const data = await response.json();
        return data.data?.data ?? {};
      } catch (e) {
        throw new Error(
          `Erro ao buscar segredos do Vault: ${e instanceof Error ? e.message : String(e)}`
        );
      }
    },
  };
}
