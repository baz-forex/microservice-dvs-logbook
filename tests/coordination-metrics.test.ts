import { MetricsSink } from '../src/common/metrics';

describe('coordination metrics', () => {
  it('keeps only controlled dimensions and does not retain consumer or snapshots', () => {
    const sink = new MetricsSink();
    sink.recordCoordination({
      name: 'audit_coordination_pending',
      service: 'logbook',
      module: 'TEF/DIVISAS',
      action: 'EDITAR',
      state: 'PENDIENTE',
      value: 1,
      requestId: 'synthetic-request',
      traceId: 'synthetic-trace',
      idCorrelacion: 'synthetic-correlation'
    });
    const metric = sink.coordinationSnapshot()[0];
    expect(metric).toMatchObject({
      name: 'audit_coordination_pending',
      service: 'logbook',
      module: 'TEF/DIVISAS',
      action: 'EDITAR',
      state: 'PENDIENTE'
    });
    expect(metric).not.toHaveProperty('idConsumidor');
    expect(metric).not.toHaveProperty('snapshot');
  });
});
