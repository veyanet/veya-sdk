/**
 * Print Veya's public progress numbers with their sources. No key, read-only.
 *   npx tsx examples/progress-stats.ts testnet
 */
import { getStats, type StatFigure } from "../src/index.js";

const network = (process.argv[2] as "mainnet" | "testnet" | undefined) ?? undefined;
const s = await getStats({ network, baseUrl: process.env.VEYA_API_URL });
const line = (name: string, f: StatFigure<unknown> | null) =>
  console.log(`${name.padEnd(30)} ${f ? `${String(f.value).padEnd(14)} ${f.source}` : "not available"}`);

console.log(`${s.network.label} · as of ${s.asOf}`);
line("permissions granted", s.totals.permissions.granted);
line("permissions revoked on chain", s.totals.permissions.revokedOnChain);
line("actions allowed", s.totals.actions.allowed);
line("actions blocked", s.totals.actions.blocked);
line("receipts on chain", s.totals.receipts.onChain);
line("receipts recorded by Veya", s.totals.receipts.recordedByVeya);
line("payments", s.totals.payments.count);
line("ETH paid under permissions", s.totals.payments.volumeEth);
line("unique wallets", s.totals.wallets.unique);
console.log(`not counted (dev/test): ${s.notCounted.devTest.receipts} receipts`);
