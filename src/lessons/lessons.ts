import { spaceLesson } from "./space.ts";
import { predatorLesson } from "./predators.ts";
import type { Milestone } from "./progress.ts";

export type Lesson = {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  world: string;
  classOrder: string[];
  saveWorld?: boolean;
  sounds?: boolean;
  steering?: boolean;
  fire?: boolean;
  theme?: "space";
  source: string;
  steps: {
    title: string;
    detail: string;
    snippet?: string;
    milestone?: Milestone;
  }[];
};
export const lessons: Lesson[] = [
  {
    id: "wombats",
    number: "01",
    title: "Meet the world",
    subtitle: "Explore objects before writing any code.",
    world: "WombatWorld",
    classOrder: ["Wombat", "Leaf"],
    source: `class WombatWorld extends World {
  constructor() {
    super(12, 8, 50);
  }
}

class Leaf extends Actor {
  constructor() {
    super();
    this.setImage("leaf");
  }
}

class Wombat extends Actor {
  private leavesEaten = 0;

  constructor() {
    super();
    this.setImage("wombat");
  }

  act() {
    this.eatLeaf();
    if (this.canMove()) {
      this.move(1);
    } else {
      this.turnLeft();
    }
  }

  canMove() {
    // Convert degrees to radians to work out the next square.
    const radians = this.getRotation() * Math.PI / 180;
    const x = this.getX() + Math.round(Math.cos(radians));
    const y = this.getY() + Math.round(Math.sin(radians));
    const world = this.getWorld();
    return (
      x >= 0 &&
      y >= 0 &&
      x < world.getWidth() &&
      y < world.getHeight()
    );
  }

  turnLeft() {
    this.turn(-90);
  }

  eatLeaf() {
    const leaf = this.getOneIntersectingObject(Leaf);
    if (leaf) {
      this.getWorld().removeObject(leaf);
      this.leavesEaten++;
    }
  }

  getLeavesEaten() {
    return this.leavesEaten;
  }
}
`,
    steps: [
      {
        title: "Create instances",
        milestone: "two-wombats",
        detail:
          "Choose Wombat in the class palette and click a square. Add another wombat. Each is a separate object of the same class.",
      },
      {
        title: "Give them something to eat",
        milestone: "leaf-eaten",
        detail:
          "Choose Leaf and place a few leaves in front of a wombat. Click Act several times: each object gets exactly one turn.",
      },
      {
        title: "Start the simulation",
        milestone: "simulation-ran",
        detail:
          "Click Run to repeat Act automatically. Adjust the speed and click Pause whenever you want to investigate.",
      },
      {
        title: "Call a method",
        milestone: "method-called",
        detail:
          "Click a wombat in Select mode. Try turnLeft(), move(1), act(), or getLeavesEaten(). Try the same method on a second wombat. Notice each has its own state.",
      },
      {
        title: "Start fresh",
        detail:
          "Reset the world, place objects in new positions, and see what changes. Open the TypeScript editor when you are curious about what drives their behavior.",
      },
    ],
  },
  {
    id: "little-crab",
    steering: true,
    number: "02",
    title: "Make a little crab",
    subtitle: "Write your first actor and see each instruction take effect.",
    world: "CrabWorld",
    classOrder: ["Crab"],
    source: `class CrabWorld extends World {
  constructor() {
    super(600, 400, 1);
  }
}

class Crab extends Actor {
  constructor() {
    super();
    this.setImage("crab");
  }

  act() {
    // Start writing here!
  }
}
`,
    steps: [
      {
        title: "Meet the crab",
        milestone: "crab-placed",
        detail:
          "Place a crab in the world. Click Act. Nothing happens yet because its act method is empty.",
      },
      {
        title: "Add motion",
        detail:
          "Add this instruction inside the act method, then click Apply code. Place a crab and click Act, then Run.",
        snippet: "this.move(5);",
      },
      {
        title: "Make a turn",
        detail:
          "Add turning after movement. Try different numbers, including negative ones.",
        snippet: "this.move(5);\nthis.turn(3);",
      },
      {
        title: "React at the edge",
        detail:
          "Replace the act body so the crab turns away from the edge. Experiment with turning angles.",
        snippet: "if (this.isAtEdge()) {\n  this.turn(180);\n}\nthis.move(5);",
      },
      {
        title: "Take control",
        detail:
          "Use the arrow keys while the world has focus, or hold a turn button. Multiple crabs run the same class code.",
        snippet:
          'if (Greenfoot.isKeyDown("left")) {\n  this.turn(-5);\n}\nif (Greenfoot.isKeyDown("right")) {\n  this.turn(5);\n}\nthis.move(5);',
      },
    ],
  },
  {
    id: "hungry-crab",
    steering: true,
    number: "03",
    title: "Feed the crab",
    subtitle:
      "Create a new actor, detect a collision, and make your code easier to read.",
    world: "CrabWorld",
    classOrder: ["Crab", "Worm"],
    source: `class CrabWorld extends World {
  constructor() {
    super(600, 400, 1);
  }
}

class Crab extends Actor {
  constructor() {
    super();
    this.setImage("crab");
    this.setCollisionRadius(18);
  }

  act() {
    if (Greenfoot.isKeyDown("left")) {
      this.turn(-5);
    }
    if (Greenfoot.isKeyDown("right")) {
      this.turn(5);
    }
    this.move(5);
  }
}
`,
    steps: [
      {
        title: "Create the Worm class",
        detail:
          "Paste or type this new class at the end of scenario.ts, outside the Crab class. Worm extends Actor, just like Crab. Apply code to see Worm appear in the class palette. Its touch area extends twelve pixels from its center.",
        snippet: `class Worm extends Actor {
  constructor() {
    super();
    this.setImage("worm");
    this.setCollisionRadius(12);
  }
}`,
      },
      {
        title: "Place a few worms",
        detail:
          "Choose Worm in the class palette and place several in the world. Place a Crab nearby. Worm has no act behavior of its own, so it waits while the crab moves.",
      },
      {
        title: "Look for a worm and remove it",
        detail:
          "Add this code after this.move(5) inside Crab's act method. The two zeros mean look directly beneath the crab. The method returns a Worm reference or null. Only ask the world to remove an object when a worm was found.",
        snippet: `const worm = this.getOneObjectAtOffset(0, 0, Worm);
if (worm !== null) {
  const world = this.getWorld();
  world.removeObject(worm);
}`,
      },
      {
        title: "Try it with and without a worm",
        detail:
          "Apply code. Place a worm directly in front of a crab, and another farther away. Click Act or use Run and the left/right keys. The crab should eat only a worm it reaches; it should keep moving even when no worm is nearby.",
      },
      {
        title: "Refactor into two methods",
        detail:
          "Replace only the Crab class with this version. Keep the Worm and CrabWorld classes. The act method now describes two jobs by name. Try calling moveAndTurn() or eat() in the object inspector. The behavior should be unchanged.",
        snippet: `class Crab extends Actor {
  constructor() {
    super();
    this.setImage("crab");
    this.setCollisionRadius(18);
  }

  act() {
    this.moveAndTurn();
    this.eat();
  }

  moveAndTurn() {
    if (Greenfoot.isKeyDown("left")) {
      this.turn(-5);
    }
    if (Greenfoot.isKeyDown("right")) {
      this.turn(5);
    }
    this.move(5);
  }

  eat() {
    const worm = this.getOneObjectAtOffset(0, 0, Worm);
    if (worm !== null) {
      const world = this.getWorld();
      world.removeObject(worm);
    }
  }
}`,
      },
    ],
  },
  {
    id: "sound-and-worlds",
    saveWorld: true,
    sounds: true,
    steering: true,
    number: "04",
    title: "Save worlds and add sounds",
    subtitle:
      "Recreate starting positions using code, then give your crab a sound.",
    world: "CrabWorld",
    classOrder: ["Crab", "Worm"],
    source: `class CrabWorld extends World {
  constructor() {
    super(600, 400, 1);
    this.prepare();
  }

  prepare() {
    // Save world will write your starting objects here.
  }
}

class Worm extends Actor {
  constructor() {
    super();
    this.setImage("worm");
    this.setCollisionRadius(12);
  }
}

class Crab extends Actor {
  constructor() {
    super();
    this.setImage("crab");
    this.setCollisionRadius(18);
  }

  act() {
    this.moveAndTurn();
    this.eat();
  }

  moveAndTurn() {
    if (Greenfoot.isKeyDown("left")) {
      this.turn(-5);
    }
    if (Greenfoot.isKeyDown("right")) {
      this.turn(5);
    }
    this.move(5);
  }

  eat() {
    const worm = this.getOneObjectAtOffset(0, 0, Worm);
    if (worm !== null) {
      const world = this.getWorld();
      world.removeObject(worm);
    }
  }
}
`,
    steps: [
      {
        title: "Arrange a starting world",
        detail:
          "Place one Crab and several Worms. Stop the simulation and click Save world. Look at the prepare() method in your world class: it now contains the TypeScript instructions to create those objects.",
      },
      {
        title: "Try the saved world",
        detail:
          "Click Act or Run to move the crab and eat worms. Reset world restores the arrangement you saved. Try changing a coordinate in prepare() and Apply code to see that change take effect.",
      },
      {
        title: "Give the crab a sound",
        detail:
          "Inside the if block of eat(), after world.removeObject(worm), add the following statement. Apply code and let the crab reach a worm. The built-in sound plays only when a worm is eaten.",
        snippet: 'Greenfoot.playSound("eat");',
      },
      {
        title: "Record a new sound",
        detail:
          "Use the Sounds panel to record a short sound (up to three seconds). Allow microphone access when prompted, preview the waveform, adjust the trim start or end, and save it with a name such as crunch. It stays on this device.",
      },
      {
        title: "Use your recording",
        detail:
          "Change the sound name in eat() to the name you saved, Apply code, and feed your crab. Try resetting the world again.",
        snippet: 'Greenfoot.playSound("crunch");',
      },
    ],
  },
  predatorLesson,
  spaceLesson,
];
