import type {
  CoordinationClock,
  CoordinationPolicyPort,
  CoordinationRepository
} from '../coordination-ports';
import {
  CoordinationNotFoundError,
  CoordinationPersistenceError
} from './coordination-use-case-errors';
import { ensureEnabled } from './prepare-audit.use-case';

export class GetAuditCoordinationUseCase {
  constructor(
    private readonly repository: CoordinationRepository,
    private readonly policy: CoordinationPolicyPort,
    private readonly clock: CoordinationClock
  ) {}

  async execute(consumerId: string, idempotencyKey: string) {
    ensureEnabled(this.policy);
    let operation;
    try {
      operation = await this.repository.findByKey(consumerId, idempotencyKey);
    } catch {
      throw new CoordinationPersistenceError();
    }
    if (!operation) throw new CoordinationNotFoundError();
    if (operation.isExpired(this.clock.now())) {
      const expired = operation.expire(this.clock.now());
      let result;
      try {
        result = await this.repository.transition(expired, operation.state);
      } catch {
        throw new CoordinationPersistenceError();
      }
      return result.operation;
    }
    return operation;
  }
}
