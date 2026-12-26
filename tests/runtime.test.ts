import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, World, Greenfoot } from "../src/core/runtime.ts";
import { lessons } from "../src/lessons/lessons.ts";
import ts from "typescript";
function scenario(id: string) {
  const lesson = lessons.find((x) => x.id === id)!;
  const text = ts.transpileModule(lesson.source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const types = new Function(
    "Actor",
    "World",
    "Greenfoot",
    text + "\nreturn {" + [lesson.world, ...lesson.classOrder].join(",") + "};",
  )(Actor, World, Greenfoot);
  return { types, world: new types[lesson.world]() as World };
}
test("lesson one actors act independently and eat only their nearby leaves", () => {
  const { types, world } = scenario("wombats");
  const a = new types.Wombat(),
    b = new types.Wombat();
  world.addObject(a, 2, 3);
  world.addObject(b, 8, 5);
  world.addObject(new types.Leaf(), 3, 3);
  world.step();
  assert.equal(a.getX(), 3);
  assert.equal(b.getX(), 9);
  a.act();
  assert.equal(a.getLeavesEaten(), 1);
  assert.equal(b.getLeavesEaten(), 0);
  assert.equal(world.getObjects(types.Leaf).length, 0);
  a.turnLeft();
  assert.equal(a.getRotation(), 270);
  a.setLocation(0, 0);
  a.turnLeft();
  a.act();
  assert.equal(a.getRotation(), 90);
});
test("little crab is initially idle, then movement can be added to TypeScript", () => {
  const { types, world } = scenario("little-crab");
  const crab = new types.Crab();
  world.addObject(crab, 50, 50);
  world.step();
  assert.equal(crab.getX(), 50);
  const lesson = lessons[1];
  const source = lesson.source.replace(
    "// Start writing here!",
    "this.move(5); this.turn(3);",
  );
  const text = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const Crab = new Function(
    "Actor",
    "World",
    "Greenfoot",
    text + "\nreturn Crab;",
  )(Actor, World, Greenfoot);
  const modified = new Crab();
  world.addObject(modified, 100, 50);
  world.step();
  assert.equal(modified.getX(), 105);
  assert.equal(modified.getRotation(), 3);
});
test("world bounds, key state and removal", () => {
  const w = new World(100, 100, 1),
    actor = new Actor();
  w.addObject(actor, 98, 10);
  actor.move(10);
  assert.equal(actor.getX(), 99);
  assert.equal(actor.isAtEdge(), true);
  Greenfoot.setKey("ArrowLeft", true);
  assert.equal(Greenfoot.isKeyDown("left"), true);
  Greenfoot.clearKeys();
  assert.equal(Greenfoot.isKeyDown("left"), false);
  w.removeObject(actor);
  assert.equal(w.snapshot().actors.length, 0);
});
