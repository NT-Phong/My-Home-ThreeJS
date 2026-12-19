export type Vector = [number, number, number];
export type Bounds = [...Vector, ...Vector];
export type Evidence = 'measured' | 'documented' | 'estimated' | 'proposed' | 'unknown';
export type Kind = 'wall' | 'door' | 'window' | 'slab' | 'ceiling' | 'stair' | 'furniture' | 'electrical' | 'lighting' | 'plumbing' | 'roof';
export interface Component {
  id: string; name: string; kind: Kind; storey: string; room: string; layer: string;
  bounds: Bounds; shape: 'box' | 'cylinder' | 'cylinder_x' | 'ellipsoid';
  material: string; state: Evidence; source: string; assembly: string | null;
  transform?: {center:Vector; size:Vector; angle:number; rise?:number};
  footprint?: [number,number][];
}
export interface CameraPose { eye: Vector; look: Vector; fov?: number }
export interface Area {
  id: string; name: string; number: string; note: string; photo?: string; caption?: string;
}
export interface Room extends Area, CameraPose {
  bounds: [number, number, number, number]; state: Evidence; pin: Vector;
  detail?: CameraPose & {label: string};
}
export interface Storey {
  id: string; name: string; level: number; height: number; heightState: Evidence;
  footprint: [number, number]; footprintState: Evidence;
}
export interface House {
  schemaVersion: 1; id: string; name: string; sample: boolean; units: 'm';
  coordinates: { up: '+Y'; depth: '+X'; right: '+Z'; origin: string; north: number | null };
  storeys: Storey[]; rooms: Room[]; overview: Area; components: Component[];
  layers: Record<string, string>;
  materials: Record<string, {color: string; opacity: number; roughness: number}>;
  sources: {id: string; label: string}[];
  assemblies: {id: string; name: string; movable: boolean}[];
  openings: {id: string; name: string; kind: 'door' | 'window'; axis: 'x' | 'z'; offset: number; start: number; end: number; sill: number; head: number; state: Evidence; swing?: {assembly:string; pivot:Vector; closedAngle:number; openAngle?:number}}[];
}
export interface Scenario { id: string; name: string; offsets: Record<string, Vector>; rotations?: Record<string, number> }
export interface AssemblyEntity {
  id:string; name:string; movable:boolean; bounds:Bounds; room:string; storey:string; components:Component[];
  materials:string[]; sources:string[]; states:Evidence[]; pivot:Vector;
}
export interface Workspace {
  version: 1; houseId: string; scenarios: Scenario[];
  issues: {id: string; component: string; title: string; created: string; status: 'open'}[];
  views: {id: string; name: string; position: Vector; target: Vector; fov: number}[];
}
export const evidence: Readonly<Record<Evidence, string>>;
export const kinds: Readonly<Record<Kind, string>>;
export function validateHouse(house: unknown): House;
export function roomAt(rooms: Room[], x: number, z: number): Room | undefined;
export function measurement(a: Vector, b: Vector): { distance: number; horizontal: number; vertical: number };
export function dimensions(component: Pick<Component,'bounds'>): Vector;
export function assemblyEntity(house:House, parts:Component[], id:string): AssemblyEntity | undefined;
export function roomMargins(house:House, entity:AssemblyEntity): [number,number,number,number] | undefined;
export function rotatePointY(point:Vector, pivot:Vector, angle:number): Vector;
export function rotateBoundsY(bounds: Bounds, pivot: Vector, angle: number): Bounds;
export function summary(house: House): {footprint: number; rooms: {name:string; area:number;state:Evidence}[]; doors:number;windows:number;parts:number};
export function renovationParts(house: House, scenario?: Scenario): Component[];
export function validateOffset(house: House, assemblyId: string, offset: unknown): Vector;
export function validatePlacement(house:House, id:string, offset:unknown, angle:number, scenario?:Scenario): Pick<Scenario,'offsets'|'rotations'>;
export function parseWorkspace(raw: string, house: House): Workspace;
export function createWorkspace(houseId: string): Workspace;
