import type { Component, House, Storey } from './house.js';

export const facadeSource: 'mau-mat-tien';
export const facadeMaterials: House['materials'];
export function glazedFrontOpening(
  storey: Storey,
  opening: House['openings'][number],
  room: string,
  options?: { entry?: boolean; layer?: string },
): Component[];
export function groundFacade(existing: House): Component[];
