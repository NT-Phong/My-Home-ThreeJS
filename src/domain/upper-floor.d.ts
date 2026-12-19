import type { Bounds, House, Room, Vector } from './house.js';

export interface UpperFloorConcept {
  house: House & { rooms: (Room & { short: string })[] };
  stairBounds: Room['bounds'];
  balconyDepth: number;
  walkSurfaces: Bounds[];
  stairEntry: Vector;
  stairExit: Vector;
}

export function createUpperFloor(existing: House): UpperFloorConcept | null;
