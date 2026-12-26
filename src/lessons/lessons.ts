import type { Milestone } from "./progress.ts";

export type Lesson = {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  world: string;
  classes: string[];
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
    classes: ["Wombat", "Leaf"],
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
    number: "02",
    title: "Make a little crab",
    subtitle: "Write your first actor and see each instruction take effect.",
    world: "CrabWorld",
    classes: ["Crab"],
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
          "Use the arrow keys while the world has focus. Multiple crabs run the same class code.",
        snippet:
          'if (Greenfoot.isKeyDown("left")) {\n  this.turn(-5);\n}\nif (Greenfoot.isKeyDown("right")) {\n  this.turn(5);\n}\nthis.move(5);',
      },
    ],
  },
];
