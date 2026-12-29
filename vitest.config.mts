import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Testele sunt de integrare: rulează cu aceleași roluri ca aplicația, dar NUMAI pe baza de test din .env.test.
// .env.local (baza cu date reale) nu se citește niciodată de aici.
try {
  process.loadEnvFile('.env.test');
} catch {
  // fără fișier, variabilele vin din mediu (de exemplu în CI)
}
if (process.env.IUVO_BAZA_DE_TEST !== 'da') {
  throw new Error('Testele scriu și șterg în bază: rulează doar cu .env.test (IUVO_BAZA_DE_TEST=da), pe o bază fără date reale.');
}

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { environment: 'node', testTimeout: 30_000, hookTimeout: 30_000, fileParallelism: false },
});
