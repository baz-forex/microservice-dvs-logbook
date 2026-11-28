declare module 'express-correlation-id' {
  import type { RequestHandler } from 'express';

  interface Correlator {
    (): RequestHandler;
    getId(): string | undefined;
    setId(id: string): void;
  }

  const correlator: Correlator;
  export default correlator;
}
