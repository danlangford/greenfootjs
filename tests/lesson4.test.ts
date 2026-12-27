import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, World, Greenfoot } from "../src/core/runtime.ts";
import { takeSoundRequests } from "../src/core/greenfoot.ts";
import { lessons } from "../src/lessons/lessons.ts";
import { compileScenario } from "../src/site/compiler.ts";
import { saveWorldSource } from "../src/site/save-world.ts";

const lesson = lessons.find((item) => item.number === "04")!;
function makeWorld(source: string) {
  const compiled = compileScenario(source);
  const load = new Function(
    "Actor",
    "World",
    "Greenfoot",
    compiled.code + "\nreturn {CrabWorld, Crab, Worm};",
  );
  const types = load(Actor, World, Greenfoot);
  return { ...types, world: new types.CrabWorld() as World };
}
test("saved arrangement becomes actual world code and preserves rotations", () => {
  const { world, Crab, Worm } = makeWorld(lesson.source);
  const crab = new Crab();
  world.addObject(crab, 100, 80);
  crab.setRotation(42);
  world.addObject(new Worm(), 130, 80);
  const saved = saveWorldSource(lesson.source, lesson.world, world.snapshot());
  assert.match(saved, /this.addObject\(actor1, 100, 80\)/);
  assert.match(saved, /actor1.setRotation\(42\)/);
  assert.equal(
    saved.slice(saved.indexOf("class Worm")),
    lesson.source.slice(lesson.source.indexOf("class Worm")),
  );
  const restored = makeWorld(saved).world.snapshot();
  assert.deepEqual(
    restored.actors.map(({ id, ...actor }) => actor),
    world.snapshot().actors.map(({ id, ...actor }) => actor),
  );
});
test("sound is requested only when a worm is eaten", () => {
  takeSoundRequests();
  const source = lesson.source.replace(
    "world.removeObject(worm);",
    'world.removeObject(worm);\nGreenfoot.playSound("eat");',
  );
  const { world, Crab, Worm } = makeWorld(source);
  world.addObject(new Crab(), 100, 80);
  world.addObject(new Worm(), 105, 80);
  world.step();
  assert.deepEqual(takeSoundRequests(), ["eat"]);
  assert.equal(world.getObjects().length, 1);
  world.step();
  assert.deepEqual(takeSoundRequests(), []);
});
