import { ClientSecretCredential } from '@azure/identity';
import { SecretClient } from '@azure/keyvault-secrets';

/** Vault secret names (hyphens only — Azure Key Vault rejects underscores). */
const KEY_VAULT_SECRETS = [
  'DATABASE-URL',
  'ASB-CONNECTION-STRING',
  'APPLICATIONINSIGHTS-CONNECTION-STRING',
] as const;

const stripWrappingQuotes = (value: string): string => {
  const trimmed = value.trim();
  const isDoubleQuoted = trimmed.startsWith('"') && trimmed.endsWith('"');
  const isSingleQuoted = trimmed.startsWith("'") && trimmed.endsWith("'");

  return isDoubleQuoted || isSingleQuoted ? trimmed.slice(1, -1) : trimmed;
};

const requireEnv = (key: string): string => {
  const value = process.env[key];

  if (!value?.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return stripWrappingQuotes(value);
};

/**
 * Maps a vault secret name to the process.env key (hyphens → underscores).
 */
const toEnvKey = (vaultSecretName: string): string => vaultSecretName.replaceAll('-', '_');

let client: SecretClient | undefined;
const cache = new Map<string, string>();

const getVaultClient = (): SecretClient => {
  if (client) {
    return client;
  }

  const credential = new ClientSecretCredential(
    requireEnv('AZURE_TENANT_ID'),
    requireEnv('AZURE_CLIENT_ID'),
    requireEnv('AZURE_CLIENT_SECRET'),
  );

  client = new SecretClient(requireEnv('AZURE_KEY_VAULT_URL'), credential);
  return client;
};

/**
 * Reads one secret from Azure Key Vault by its hyphenated vault name.
 */
export async function getAzureKey(vaultSecretName: string): Promise<string> {
  const cached = cache.get(vaultSecretName);

  if (cached) {
    return cached;
  }

  const secret = await getVaultClient().getSecret(vaultSecretName);

  if (!secret.value) {
    throw new Error(`Azure Key Vault secret "${vaultSecretName}" is empty or missing`);
  }

  cache.set(vaultSecretName, secret.value);
  return secret.value;
}

/**
 * Loads runtime secrets into process.env before config, Prisma, and telemetry initialize.
 */
export async function loadKeyVaultSecrets(): Promise<void> {
  await Promise.all(
    KEY_VAULT_SECRETS.map(async (vaultName) => {
      process.env[toEnvKey(vaultName)] = await getAzureKey(vaultName);
    }),
  );
}
