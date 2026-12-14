import dotenv from 'dotenv';
import { loadKeyVaultSecrets } from '../libs/config/src/azure-key-vault';

dotenv.config();

async function main(): Promise<void> {
  await loadKeyVaultSecrets();
  // server.ts reads config at import time, so it loads only after the vault secrets are set.
  require('./server');
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : 'Failed to start notification service';
  console.error(message);
  process.exit(1);
});
