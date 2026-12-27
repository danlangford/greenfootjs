import type { Lesson } from "./lessons.ts";

export const predatorLesson: Lesson = {
  id: "random-enemy",
  number: "05",
  title: "Add a wandering enemy",
  subtitle:
    "Use probability and signed turns to make a lobster chase your crab.",
  world: "CrabWorld",
  saveWorld: true,
  sounds: true,
  steering: true,
  classOrder: ["Crab", "Worm", "Lobster"],
  source: `class CrabWorld extends World {
  constructor() {
    super(600, 400, 1);
    this.prepare();
  }

  prepare(): void {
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

  act(): void {
    this.moveAndTurn();
    this.eat();
  }

  moveAndTurn(): void {
    if (Greenfoot.isKeyDown("left")) {
      this.turn(-5);
    }
    if (Greenfoot.isKeyDown("right")) {
      this.turn(5);
    }
    this.move(5);
  }

  eat(): void {
    const worm = this.getOneObjectAtOffset(0, 0, Worm);
    if (worm !== null) {
      this.getWorld().removeObject(worm);
      Greenfoot.playSound("eat");
    }
  }
}
`,
  steps: [
    {
      title: "Create the lobster",
      detail:
        "Create a Lobster class after the other classes. Reuse the movement and collision ideas you have learned. The lobster moves a little faster than the crab, so it can catch the crab from behind. Try writing it yourself first; use this example if you need it.",
      snippet: `class Lobster extends Actor {
  constructor() {
    super();
    this.setImage("lobster");
    this.setCollisionRadius(20);
  }

  act(): void {
    this.moveAround();
    this.eatCrab();
  }

  moveAround(): void {
    this.move(6);
  }

  eatCrab(): void {
    const crab = this.getOneObjectAtOffset(0, 0, Crab);
    if (crab !== null) {
      this.getWorld().removeObject(crab);
    }
  }
}`,
    },
    {
      title: "Try the straight-line enemy",
      detail:
        "Apply code to reveal Lobster in the class palette. Place it just to the left of the crab and Run. Both move right, but the faster lobster should catch the crab. Reset and steer the crab sideways to escape. Notice how a lobster at the right edge gets stuck.",
    },
    {
      title: "Turn randomly on every Act",
      detail:
        "Replace the body of Lobster's moveAround method. Greenfoot.getRandomNumber(90) returns a whole number from 0 through 89. Apply, place a lobster and Run. Is it a good wanderer, or does it mostly spin?",
      snippet: `this.turn(Greenfoot.getRandomNumber(90));
this.move(6);`,
    },
    {
      title: "Turn only ten percent of the time",
      detail:
        "Generate a fresh number from 0 through 99 each Act. Only ten values are less than ten, so the lobster turns on about one in ten Acts, not on a fixed schedule. Apply and compare this behavior to the previous step. Why would <= 10 be different?",
      snippet: `if (Greenfoot.getRandomNumber(100) < 10) {
  this.turn(Greenfoot.getRandomNumber(90));
}
this.move(6);`,
    },
    {
      title: "Turn both left and right",
      detail:
        "Negative angles turn left. Use 91 possible integers and subtract 45 to get a symmetric range from -45 through +45. Replace moveAround again. Apply and watch the lobster wander in both directions.",
      snippet: `if (Greenfoot.getRandomNumber(100) < 10) {
  const angle = Greenfoot.getRandomNumber(91) - 45;
  this.turn(angle);
}
this.move(6);`,
    },
    {
      title: "Keep the lobster off the walls",
      detail:
        "An actor knows when it reaches an edge. Turn back there instead of waiting for a random turn. Replace moveAround with this version, then place a lobster near the boundary and watch it turn away.",
      snippet: `if (this.isAtEdge()) {
  this.turn(180);
} else if (Greenfoot.getRandomNumber(100) < 10) {
  const angle = Greenfoot.getRandomNumber(91) - 45;
  this.turn(angle);
}
this.move(6);`,
    },
    {
      title: "Play your game",
      detail:
        "Place one crab, several lobsters and lots of worms, then Save world. Run and steer your crab using left/right arrows with the world focused or the hold-to-turn buttons. Can you eat every worm before a lobster catches you? Reset to try again. Optional: add and record a sound when a lobster catches a crab.",
    },
  ],
};
