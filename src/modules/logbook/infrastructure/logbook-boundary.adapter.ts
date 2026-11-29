import { Injectable } from '@nestjs/common';

/**
 * Composition adapter used until the logbook ports and persistence adapters
 * are introduced. It intentionally exposes no catalog implementation.
 */
@Injectable()
export class LogbookBoundaryAdapter {
  readonly boundedContext = 'logbook';
}
