import type { Component, House } from './house.js';
import type { UpperFloorConcept } from './upper-floor.js';

export interface InteriorProposal {
  model: Pick<House, 'layers'|'materials'>;
  groundParts: Component[];
  upperParts: Component[];
}

export function createInterior(existing: House, upperConcept: UpperFloorConcept|null): InteriorProposal|null;
