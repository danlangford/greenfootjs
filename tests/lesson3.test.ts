import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, World, Greenfoot } from "../src/core/runtime.ts";
import { describeActorMethods } from "../src/core/actor-methods.ts";
import { lessons } from "../src/lessons/lessons.ts";
import { compileScenario, discoverActorClasses } from "../src/site/compiler.ts";

function build(source: string, worldName: string) {
  const compiled = compileScenario(source);
  const types = new Function(
    "Actor",
    "World",
    "Greenfoot",
    compiled.code +
      "\nreturn {" +
      [worldName, ...compiled.actorClasses].join(",") +
      "};",
  )(Actor, World, Greenfoot);

  return {
    classes: compiled.actorClasses,
    types,
    world: new types[worldName]() as World,
  };
}

test("discover actual subclasses, including concrete children but not worlds or abstract ancestors", () => {
  const names = discoverActorClasses(`
    class CrabWorld extends World {}
    class Crab extends Actor {}
    abstract class Food extends Actor {}
    class Worm extends Food {}
    class Plain {}
  `);
  assert.deepEqual(names, ["Crab", "Worm"]);
});

test("point collision returns the requested nearby actor or null; offset and removal work", () => {
  class Crab extends Actor {}
  class Worm extends Actor {
    constructor() {
      super();
      this.setCollisionRadius(12);
    }
  }
  class Rock extends Actor {}
  const world = new World(600, 400);
  const crab = new Crab();
  const near = new Worm();
  const far = new Worm();
  world.addObject(crab, 100, 100);
  world.addObject(near, 109, 100);
  world.addObject(far, 200, 100);
  world.addObject(new Rock(), 100, 100);
  assert.equal(crab.getOneObjectAtOffset(0, 0, Worm), near);
  assert.equal(crab.getOneObjectAtOffset(100, 0, Worm), far);
  assert.equal(crab.getOneObjectAtOffset(0, 100, Worm), null);
  world.removeObject(near);
  assert.equal(crab.getOneObjectAtOffset(0, 0, Worm), null);
  assert.equal(world.getObjects(Worm).length, 1);
});

test("the Lesson 3 exercises discover Worm, eat only a reached worm, and refactor without changing behavior", () => {
  const lesson = lessons.find((item) => item.id === "hungry-crab")!;
  assert.deepEqual(build(lesson.source, lesson.world).classes, ["Crab"]);

  const worm = lesson.steps[0].snippet!;
  const eating = lesson.steps[2].snippet!;
  const original =
    lesson.source.replace("    this.move(5);", "    this.move(5);\n" + eating) +
    "\n" +
    worm;
  const refactored =
    lesson.source.slice(0, lesson.source.indexOf("class Crab extends")) +
    lesson.steps[4].snippet! +
    "\n" +
    worm;

  for (const source of [original, refactored]) {
    const { classes, types, world } = build(source, lesson.world);
    assert.deepEqual(classes, ["Crab", "Worm"]);
    const crab = new types.Crab();
    const near = new types.Worm();
    const far = new types.Worm();
    world.addObject(crab, 100, 100);
    world.addObject(near, 106, 100);
    world.addObject(far, 200, 100);

    world.step();
    assert.equal(crab.getX(), 105);
    assert.equal(world.getObjects(types.Worm).length, 1);
    assert.equal(world.getObjects(types.Worm)[0], far);
    world.step(); // no worm nearby: act should still work.
    assert.equal(crab.getX(), 110);
    assert.equal(world.getObjects(types.Worm).length, 1);

    if (source === refactored) {
      const methods = describeActorMethods(types.Crab).map(
        (method) => method.name,
      );
      assert(methods.includes("moveAndTurn"));
      assert(methods.includes("eat"));
      assert(!methods.includes("attach"));
      crab.moveAndTurn();
      assert.equal(crab.getX(), 115);
      crab.eat();
      assert.equal(world.getObjects(types.Worm).length, 1);
    }
  }
});
