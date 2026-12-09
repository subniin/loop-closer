// Re-export backend domain types (type-only, erased at build time).
export type * from '../../../../src/domain/types';
import type { Fmea, Revision } from '../../../../src/domain/types';
export type FmeaWithRevisions = Fmea & { revisions: Revision[] };
