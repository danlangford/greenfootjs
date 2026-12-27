import type { Actor, ActorClass, ActorState } from "./actor.ts";

export type WorldState = {
  width: number;
  height: number;
  cellSize: number;
  actors: ActorState[];
};

/** The world holds actors and owns the simulation's discrete steps. */
export class World {
  private actors: Actor[] = [];
  private readonly width: number;
  private readonly height: number;
  private readonly cellSize: number;

  constructor(width: number, height: number, cellSize = 1) {
    if (
      ![width, height, cellSize].every(
        (value) => Number.isInteger(value) && value > 0,
      )
    ) {
      throw new Error("World dimensions need positive whole numbers.");
    }
    this.width = width;
    this.height = height;
    this.cellSize = cellSize;
  }

  getWidth(): number {
    return this.width;
  }

  getHeight(): number {
    return this.height;
  }

  getCellSize(): number {
    return this.cellSize;
  }

  addObject(actor: Actor, x: number, y: number): void {
    if (this.actors.includes(actor)) {
      throw new Error("That object is already in the world.");
    }

    // Validate before detaching from another world or changing ownership.
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error("Location must be a finite number.");
    }

    const previous = actor.getAttachedWorld();
    previous?.removeObject(actor);
    actor.attach(this);
    // Register before invoking student-overridable hooks: a thrown hook or a
    // hook that moves the actor again must not leave a ghost attachment.
    this.actors.push(actor);
    actor.setLocation(x, y);
    if (actor.getAttachedWorld() === this) {
      actor.addedToWorld(this);
    }
  }

  removeObject(actor: Actor): void {
    if (actor.getAttachedWorld() !== this) {
      return;
    }
    this.actors = this.actors.filter((item) => item !== actor);
    actor.attach(null);
  }

  getObjects(): Actor[];
  getObjects<T extends Actor>(kind: ActorClass<T>): T[];
  getObjects(kind?: ActorClass): Actor[] {
    return this.actors.filter((actor) => !kind || actor instanceof kind);
  }

  getObjectsAt(x: number, y: number): Actor[];
  getObjectsAt<T extends Actor>(x: number, y: number, kind: ActorClass<T>): T[];
  getObjectsAt(x: number, y: number, kind?: ActorClass): Actor[] {
    const actors = kind ? this.getObjects(kind) : this.getObjects();
    return actors.filter((actor) => {
      return actor.getX() === x && actor.getY() === y;
    });
  }

  getActor(id: number): Actor | undefined {
    return this.actors.find((actor) => actor.id === id);
  }

  /** Worlds may define behavior of their own, just as actors can. */
  act(): void {}

  step(): void {
    this.act();

    // Take a copy so objects added during this step wait until the next step.
    // An object removed by another actor must not take its turn later in this step.
    for (const actor of [...this.actors]) {
      if (this.actors.includes(actor)) {
        actor.act();
      }
    }
  }

  snapshot(): WorldState {
    return {
      width: this.width,
      height: this.height,
      cellSize: this.cellSize,
      actors: this.actors.map((actor) => actor.snapshot()),
    };
  }
}
