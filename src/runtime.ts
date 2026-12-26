/** A small, independently authored implementation of the actor/world teaching model. */
type ActorClass<T extends Actor = Actor> = new (...args: never[]) => T;
export type ActorState = { id: number; kind: string; x: number; y: number; rotation: number; sprite: string; radius: number };
export type WorldState = { width: number; height: number; cellSize: number; actors: ActorState[] };
let nextId = 1;
export class Actor {
  readonly id = nextId++;
  private world: World | null = null;
  private x = 0;
  private y = 0;
  private rotation = 0;
  protected sprite = 'actor';
  protected radius = 0.35;
  act(): void {}
  addedToWorld(_world: World): void {}
  getX(): number { return this.x; }
  getY(): number { return this.y; }
  getRotation(): number { return this.rotation; }
  getWorld(): World { if (!this.world) throw new Error('Place this actor in a world first.'); return this.world; }
  setRotation(degrees: number): void { this.rotation = ((Math.round(degrees) % 360) + 360) % 360; }
  turn(degrees: number): void { this.setRotation(this.rotation + degrees); }
  move(distance = 1): void {
    const angle = this.rotation * Math.PI / 180;
    this.setLocation(this.x + Math.round(Math.cos(angle) * distance), this.y + Math.round(Math.sin(angle) * distance));
  }
  setLocation(x: number, y: number): void {
    const world = this.getWorld();
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Location must be a finite number.');
    this.x = Math.min(world.getWidth() - 1, Math.max(0, Math.round(x)));
    this.y = Math.min(world.getHeight() - 1, Math.max(0, Math.round(y)));
  }
  isAtEdge(): boolean { const w = this.getWorld(); return this.x === 0 || this.y === 0 || this.x === w.getWidth() - 1 || this.y === w.getHeight() - 1; }
  getOneIntersectingObject<T extends Actor>(kind: ActorClass<T>): T | null {
    return this.getWorld().getObjects(kind).find(a => a.id !== this.id && this.intersects(a)) ?? null;
  }
  getIntersectingObjects<T extends Actor>(kind: ActorClass<T>): T[] { return this.getWorld().getObjects(kind).filter(a => a.id !== this.id && this.intersects(a)); }
  isTouching(kind: ActorClass): boolean { return this.getOneIntersectingObject(kind) !== null; }
  removeTouching(kind: ActorClass): void { const a = this.getOneIntersectingObject(kind); if (a) this.getWorld().removeObject(a); }
  setImage(sprite: string): void { this.sprite = sprite; }
  intersects(other: Actor): boolean { return Math.hypot(this.x - other.x, this.y - other.y) <= this.radius + other.radius; }
  /** Internal world attachment, not part of the lesson API. */
  attach(world: World | null): void { this.world = world; }
  snapshot(): ActorState { return { id: this.id, kind: this.constructor.name, x: this.x, y: this.y, rotation: this.rotation, sprite: this.sprite, radius: this.radius }; }
}
export class World {
  private actors: Actor[] = [];
  private readonly width: number;
  private readonly height: number;
  private readonly cellSize: number;
  constructor(width: number, height: number, cellSize = 1) {
    this.width = width; this.height = height; this.cellSize = cellSize;
    if (![width, height, cellSize].every(v => Number.isInteger(v) && v > 0)) throw new Error('World dimensions need positive whole numbers.');
  }
  getWidth(): number { return this.width; }
  getHeight(): number { return this.height; }
  getCellSize(): number { return this.cellSize; }
  addObject(actor: Actor, x: number, y: number): void {
    if (this.actors.includes(actor)) throw new Error('That object is already in the world.');
    actor.attach(this);
    actor.setLocation(x, y);
    this.actors.push(actor);
    actor.addedToWorld(this);
  }
  removeObject(actor: Actor): void { this.actors = this.actors.filter(a => a !== actor); actor.attach(null); }
  getObjects<T extends Actor>(kind?: ActorClass<T>): T[] { return this.actors.filter(a => !kind || a instanceof kind) as T[]; }
  getObjectsAt<T extends Actor>(x: number, y: number, kind?: ActorClass<T>): T[] { return this.getObjects(kind).filter(a => a.getX() === x && a.getY() === y); }
  getActor(id: number): Actor | undefined { return this.actors.find(a => a.id === id); }
  act(): void {}
  step(): void { this.act(); for (const actor of [...this.actors]) if (this.actors.includes(actor)) actor.act(); }
  snapshot(): WorldState { return { width: this.width, height: this.height, cellSize: this.cellSize, actors: this.actors.map(a => a.snapshot()) }; }
}
const keys = new Set<string>();
function normalizeKey(key: string): string { return key.toLowerCase().replace(/^arrow/, '').replace(' ', 'space'); }
export const Greenfoot = {
  getRandomNumber(max: number): number { return Math.floor(Math.random() * max); },
  isKeyDown(key: string): boolean { return keys.has(normalizeKey(key)); },
  setKey(key: string, down: boolean): void { if (down) keys.add(normalizeKey(key)); else keys.delete(normalizeKey(key)); },
  clearKeys(): void { keys.clear(); },
};
