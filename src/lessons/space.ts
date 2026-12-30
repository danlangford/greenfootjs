import type { Lesson } from "./lessons.ts";

export const counterReference = `private readonly counter: Counter;`;
export const findCounter = `const counter = this.getObjects(Counter)[0];
if (counter === undefined) {
  throw new Error("Place a Counter in the starting world.");
}
this.counter = counter;`;
export const counterGetter = `getCounter(): Counter {
  return this.counter;
}`;
export const scoreHit = `const world = this.getWorld();
if (world instanceof SpaceWorld) {
  const counter = world.getCounter();
  counter.bumpCount(5);
}`;

export const spaceLesson: Lesson = {
  id: "objects-and-score",
  number: "06",
  title: "Connect objects and keep score",
  subtitle:
    "Share a reference to an existing object instead of creating a new one.",
  world: "SpaceWorld",
  theme: "space",
  fire: true,
  saveWorld: true,
  classOrder: ["Rocket", "Asteroid", "Shot", "Counter"],
  source: `class SpaceWorld extends World {
  constructor() {
    super(600, 400, 1);
    this.prepare();
  }

  prepare(): void {
    const rocket = new Rocket();
    this.addObject(rocket, 300, 350);
    rocket.setRotation(270);
    this.addObject(new Counter(), 70, 25);
    this.addObject(new Asteroid(), 90, 100);
    this.addObject(new Asteroid(), 310, 180);
    this.addObject(new Asteroid(), 500, 70);
  }
}

class Counter extends Actor {
  private totalCount = 0;

  constructor() {
    super();
    this.setText("Score: 0");
  }

  bumpCount(amount: number): void {
    this.totalCount += amount;
    this.setText("Score: " + this.totalCount);
  }

  getCount(): number {
    return this.totalCount;
  }
}

class Rocket extends Actor {
  private cooldown = 0;

  constructor() {
    super();
    this.setImage("rocket");
  }

  act(): void {
    if (this.cooldown > 0) {
      this.cooldown--;
    }
    if (Greenfoot.isKeyDown("space") && this.cooldown === 0) {
      this.fire();
      this.cooldown = 8;
    }
  }

  fire(): void {
    const shot = new Shot();
    this.getWorld().addObject(shot, this.getX(), this.getY() - 18);
    shot.setRotation(270);
  }
}

class Asteroid extends Actor {
  constructor() {
    super();
    this.setImage("asteroid");
    this.setCollisionRadius(18);
  }

  act(): void {
    this.move(3);
    if (this.isAtEdge()) {
      this.setLocation(0, this.getY());
    }
  }
}

class Shot extends Actor {
  constructor() {
    super();
    this.setImage("shot");
    this.setCollisionRadius(4);
  }

  act(): void {
    this.move(12);
    const asteroid = this.getOneIntersectingObject(Asteroid);
    if (asteroid !== null) {
      const world = this.getWorld();
      this.hitAnAsteroid();
      world.removeObject(asteroid);
      world.removeObject(this);
    } else if (this.isAtEdge()) {
      this.getWorld().removeObject(this);
    }
  }

  hitAnAsteroid(): void {
    // How can this shot talk to the counter?
  }
}
`,
  steps: [
    {
      title: "Try the game",
      detail:
        "Run the world and fire with Space while the world is focused, or hold Fire. Asteroids disappear when hit, but the score stays at zero. Pause and inspect the Counter to call getCount(). Reset to restore the starting scene.",
    },
    {
      title: "Explore the counter",
      detail:
        "Find the Counter class. Its private totalCount field belongs to one instance. Its bumpCount(amount: number) method adds to that number and updates the displayed text. A Shot does not have this method; it needs a reference to the Counter already in the world.",
    },
    {
      title: "Let the world remember its counter",
      detail:
        "Add this field inside SpaceWorld, above its constructor. This field will hold a reference to the actual Counter, not a copy of its number. It will be initialized in the next step.",
      snippet: counterReference,
    },
    {
      title: "Store the existing object",
      detail:
        "Add the following code in the SpaceWorld constructor after this.prepare(). The prepare method already creates the Counter; getObjects(Counter) returns the actual objects. This world remembers its first Counter, and reports a clear problem if none was placed. It works even after Save world rewrites prepare().",
      snippet: findCounter,
    },
    {
      title: "Expose the reference through a method",
      detail:
        "Add this method inside SpaceWorld, outside the constructor and prepare methods. It returns a Counter, not a number, so another object can call its public methods. Apply code to check that your field and getter are valid.",
      snippet: counterGetter,
    },
    {
      title: "Give each successful hit five points",
      detail:
        "Replace the comment inside Shot's hitAnAsteroid method with this code. getWorld() gives a World; instanceof narrows it to SpaceWorld so TypeScript knows getCounter() exists. The Shot asks the world for its existing Counter and calls bumpCount on that object.",
      snippet: scoreHit,
    },
    {
      title: "Play and experiment",
      detail:
        "Apply code, then Run and fire. A hit adds five points; a miss does not. Reset makes the score zero again. Change 5 to another number and try it. Save world can preserve a new starting layout; keep one Counter in that layout.",
    },
  ],
};
