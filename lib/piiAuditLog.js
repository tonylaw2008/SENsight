import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = process.env.PII_AUDIT_LOG_FILE || path.join(LOG_DIR, 'pii-audit.log');

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function truncate(text, max = 2500) {
  const s = String(text ?? '');
  return s.length > max ? `${s.slice(0, max)}…[truncated]` : s;
}

/**
 * Privacy audit log — compares outbound (redacted) vs inbound (raw LLM) vs delivered (rehydrated).
 * Set PII_AUDIT_LOG=false to disable file/console output.
 */
export function logPiiAudit(phase, data = {}) {
  if (process.env.PII_AUDIT_LOG === 'false') return;

  const entry = {
    ts: new Date().toISOString(),
    phase,
    ...data,
  };

  if (entry.original != null) entry.original = truncate(entry.original);
  if (entry.redacted != null) entry.redacted = truncate(entry.redacted);
  if (entry.rawFromLlm != null) entry.rawFromLlm = truncate(entry.rawFromLlm);
  if (entry.deliveredToClient != null) entry.deliveredToClient = truncate(entry.deliveredToClient);
  if (entry.outboundPrompt != null) entry.outboundPrompt = truncate(entry.outboundPrompt);

  const line = JSON.stringify(entry);
  console.log(`[PII-AUDIT] ${phase}`, line);

  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, `${line}\n`, 'utf8');
  } catch (err) {
    console.error('[PII-AUDIT] Failed to write log:', err.message);
  }
}
