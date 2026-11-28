export interface ShadowDecision {
  allowed: boolean;
  reason: 'read-only' | 'idempotent-read' | 'write-blocked';
}

export function shadowDecision(method: string, idempotent = false): ShadowDecision {
  const normalized = method.toUpperCase();
  if (normalized === 'GET') return { allowed: true, reason: 'read-only' };
  if (idempotent) return { allowed: true, reason: 'idempotent-read' };
  return { allowed: false, reason: 'write-blocked' };
}
