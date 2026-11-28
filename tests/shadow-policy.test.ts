import { shadowDecision } from '../src/common/shadow-policy';

describe('shadow traffic policy', () => {
  it('allows reads and blocks Catalogos writes', () => {
    expect(shadowDecision('GET')).toEqual({ allowed: true, reason: 'read-only' });
    expect(shadowDecision('PUT')).toEqual({ allowed: false, reason: 'write-blocked' });
    expect(shadowDecision('POST')).toEqual({ allowed: false, reason: 'write-blocked' });
  });
});
