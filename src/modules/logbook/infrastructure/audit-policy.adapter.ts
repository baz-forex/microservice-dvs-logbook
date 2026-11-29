import { Injectable } from '@nestjs/common';
import type { AuditPolicyDecision, AuditPolicyPort } from '../application/ports';

@Injectable()
export class InternalAuditPolicyAdapter implements AuditPolicyPort {
  async getDecision(operation: string): Promise<AuditPolicyDecision> {
    return {
      operation,
      criticality: 'audit-required',
      failureMode: 'block',
      timeoutMs: 1000,
      maxAttempts: 1
    };
  }
}
