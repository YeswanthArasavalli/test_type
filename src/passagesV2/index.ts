import type { CuratedPassage } from './types';
import legalA1 from './legal-a1';
import legalA2 from './legal-a2';
import legalB from './legal-b';
import newsA from './news-a';
import newsB from './news-b';
import circularA from './circular-a';
import circularB from './circular-b';
import businessA from './business-a';
import businessB from './business-b';
import generalA from './general-a';
import generalB from './general-b';

export const curatedPassages: CuratedPassage[] = [
  ...legalA1,
  ...legalA2,
  ...legalB,
  ...newsA,
  ...newsB,
  ...circularA,
  ...circularB,
  ...businessA,
  ...businessB,
  ...generalA,
  ...generalB,
];
export type { CuratedPassage };
