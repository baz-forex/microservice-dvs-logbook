import { MetricsSink } from '../src/common/metrics';

describe('operational metrics', () => {
  it('records correlation fields and outcome categories without secrets', () => {
    const sink = new MetricsSink();
    sink.record({ operation: 'GET /api/catalogos/divisas', status: 404, durationMs: 2, requestId: 'r-1', correlationId: 'c-1', traceId: 't-1', outcome: 'error' });
    expect(sink.snapshot()[0]).toMatchObject({ requestId: 'r-1', correlationId: 'c-1', traceId: 't-1', outcome: 'error' });
    expect(JSON.stringify(sink.snapshot())).not.toContain('token');
  });
});
