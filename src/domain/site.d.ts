import type { Area, Bounds, Component, House, Room, Vector } from './house.js';

export interface SiteArea extends Pick<Area, 'id' | 'name' | 'note'> {
  bounds: Room['bounds'];
  point: Vector;
  yaw: number;
}

export interface Site {
  model: Pick<House, 'layers' | 'materials'>;
  parts: Component[];
  bounds: Room['bounds'];
  areas: SiteArea[];
  walkSurfaces: Bounds[];
  canopyDepth: number;
  pathWidth: number;
}

export function createSite(existing: House): Site | null;
