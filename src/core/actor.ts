import type { World } from "./world.ts";

export type ActorClass<T extends Actor = Actor> = new (...args: never[]) => T;

export type ActorState = {
  id: number;
  kind: string;
  x: number;
  y: number;
  rotation: number;
  sprite: string;
  radius: number;
  text?: string;
};

let nextId = 1;

/** An actor is an object that lives in a world and receives a turn each step. */
export class Actor {
  readonly id = nextId++;
  private world: World | null = null;
  private x = 0;
  private y = 0;
  private rotation = 0;
  protected sprite = "actor";
  protected radius = 0.35;
  private displayText: string | undefined;

  /** A subclass overrides this to say what it does on each turn. */
  act(): void {}

  addedToWorld(_world: World): void {}

  getX(): number {
    return this.x;
  }

  getY(): number {
    return this.y;
  }

  getRotation(): number {
    return this.rotation;
  }

  getWorld(): World {
    if (!this.world) {
      throw new Error("Place this actor in a world first.");
    }
    return this.world;
  }

  setRotation(degrees: number): void {
    // Keep rotation in the familiar 0–359 degree range, including negative turns.
    this.rotation = ((Math.round(degrees) % 360) + 360) % 360;
  }

  turn(degrees: number): void {
    this.setRotation(this.rotation + degrees);
  }

  move(distance = 1): void {
    const radians = (this.rotation * Math.PI) / 180;
    const nextX = this.x + Math.round(Math.cos(radians) * distance);
    const nextY = this.y + Math.round(Math.sin(radians) * distance);
    this.setLocation(nextX, nextY);
  }

  setLocation(x: number, y: number): void {
    const world = this.getWorld();
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error("Location must be a finite number.");
    }

    // An actor can reach the edge, but it cannot leave a bounded world.
    this.x = Math.min(world.getWidth() - 1, Math.max(0, Math.round(x)));
    this.y = Math.min(world.getHeight() - 1, Math.max(0, Math.round(y)));
  }

  isAtEdge(): boolean {
    const world = this.getWorld();
    return (
      this.x === 0 ||
      this.y === 0 ||
      this.x === world.getWidth() - 1 ||
      this.y === world.getHeight() - 1
    );
  }

  getOneIntersectingObject<T extends Actor>(kind: ActorClass<T>): T | null {
    const intersectingObjects = this.getIntersectingObjects(kind);
    return intersectingObjects[0] ?? null;
  }

  /**
   * Look for an actor of the requested class at a point relative to this actor.
   * The point must fall within the other actor's collision area.
   */
  getOneObjectAtOffset<T extends Actor>(
    offsetX: number,
    offsetY: number,
    kind: ActorClass<T>,
  ): T | null {
    const x = this.x + offsetX;
    const y = this.y + offsetY;

    const actor = this.getWorld()
      .getObjects(kind)
      .find((other) => {
        const distance = Math.hypot(other.x - x, other.y - y);
        return other.id !== this.id && distance <= other.radius;
      });

    return actor ?? null;
  }

  /** Configure the touch area in world units (cells or pixels). */
  setCollisionRadius(radius: number): void {
    if (!Number.isFinite(radius) || radius < 0) {
      throw new Error("Collision radius must be a non-negative finite number.");
    }
    this.radius = radius;
  }

  getIntersectingObjects<T extends Actor>(kind: ActorClass<T>): T[] {
    return this.getWorld()
      .getObjects(kind)
      .filter((actor) => {
        return actor.id !== this.id && this.intersects(actor);
      });
  }

  isTouching(kind: ActorClass): boolean {
    return this.getOneIntersectingObject(kind) !== null;
  }

  removeTouching(kind: ActorClass): void {
    const actor = this.getOneIntersectingObject(kind);
    if (actor) {
      this.getWorld().removeObject(actor);
    }
  }

  setImage(sprite: string): void {
    this.sprite = sprite;
    this.displayText = undefined;
  }

  /** Display text on this actor (a small alternative to a text image). */
  setText(text: string): void {
    this.displayText = text;
  }

  intersects(other: Actor): boolean {
    const distance = Math.hypot(this.x - other.x, this.y - other.y);
    return distance <= this.radius + other.radius;
  }

  /** @internal World ownership without throwing for an unplaced actor. */
  getAttachedWorld(): World | null {
    return this.world;
  }

  /** @internal World attachment, not part of the lesson API. */
  attach(world: World | null): void {
    this.world = world;
  }

  /** A plain data record lets the website draw actors without running student code. */
  snapshot(): ActorState {
    return {
      id: this.id,
      kind: this.constructor.name,
      x: this.x,
      y: this.y,
      rotation: this.rotation,
      sprite: this.sprite,
      radius: this.radius,
      ...(this.displayText !== undefined ? { text: this.displayText } : {}),
    };
  }
}
