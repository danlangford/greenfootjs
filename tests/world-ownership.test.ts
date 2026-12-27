import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, World } from "../src/core/runtime.ts";
import { compileCheckedScenario } from "../src/site/semantic-check.ts";

class Counter extends Actor {
  turns = 0;
  placements = 0;
  act(): void {
    this.turns++;
  }
  addedToWorld(world: World): void {
    assert.ok(world.getObjects().includes(this));
    this.placements++;
  }
}

test("transferring actors moves ownership and preserves callback and turn ordering", () => {
  const first = new World(20, 20);
  const second = new World(5, 5);
  const actor = new Counter();
  first.addObject(actor, 10, 9);
  first.step();
  second.addObject(actor, 12, 3);
  assert.deepEqual(first.getObjects(), []);
  assert.deepEqual(second.getObjects(Counter), [actor]);
  assert.equal(actor.getWorld(), second);
  assert.equal(actor.getX(), 4);
  assert.equal(actor.placements, 2);
  first.step();
  assert.equal(actor.turns, 1);
  second.step();
  assert.equal(actor.turns, 2);
  first.removeObject(actor);
  assert.equal(actor.getWorld(), second);
  assert.deepEqual(second.getObjects(), [actor]);
  assert.throws(() => second.addObject(actor, 1, 1), /already in the world/);
  assert.equal(actor.getX(), 4);
  second.removeObject(actor);
  assert.throws(() => actor.getWorld(), /Place this actor/);
  assert.deepEqual(second.getObjects(), []);
});

test("nonfinite add positions leave unowned and already placed actors unchanged", () => {
  const first = new World(20, 20);
  const second = new World(5, 5);
  const actor = new Actor();
  assert.throws(() => first.addObject(actor, NaN, 1), /finite/);
  assert.throws(() => actor.getWorld(), /Place this actor/);
  assert.deepEqual(first.getObjects(), []);
  first.addObject(actor, 8, 9);
  assert.throws(() => second.addObject(actor, 2, Infinity), /finite/);
  assert.equal(actor.getWorld(), first);
  assert.deepEqual(first.getObjects(), [actor]);
  assert.deepEqual(second.getObjects(), []);
  assert.equal(actor.getX(), 8);
  assert.equal(actor.getY(), 9);
});

test("world queries return all actors or only instances of the requested class", () => {
  class Worm extends Actor {
    length = 3;
  }
  class BiggerWorm extends Worm {}
  const world = new World(10, 10);
  const actor = new Actor();
  const worm = new BiggerWorm();
  world.addObject(actor, 1, 1);
  world.addObject(worm, 1, 1);
  assert.deepEqual(world.getObjects(), [actor, worm]);
  assert.deepEqual(world.getObjectsAt(1, 1), [actor, worm]);
  assert.deepEqual(world.getObjects(Worm), [worm]);
  assert.deepEqual(world.getObjectsAt(1, 1, Worm), [worm]);
});

test("strict learner declarations cannot narrow a world query without a constructor or attach directly", () => {
  const start =
    "class Worm extends Actor { length = 3; } class MyWorld extends World { act() { ";
  assert.throws(
    () => compileCheckedScenario(start + "this.getObjects<Worm>(); } }"),
    /Type error/,
  );
  assert.throws(
    () => compileCheckedScenario(start + "this.getObjectsAt<Worm>(1, 1); } }"),
    /Type error/,
  );
  assert.throws(
    () => compileCheckedScenario(start + "new Worm().attach(this); } }"),
    /Type error/,
  );
  assert.doesNotThrow(() =>
    compileCheckedScenario(
      start +
        "this.getObjects(Worm)[0]?.length; this.getObjectsAt(1, 1, Worm)[0]?.length; this.getObjects()[0]?.getX(); } }",
    ),
  );
});

test("transfer during an Act skips the transferred actor's old-world turn", () => {
  const first = new World(20, 20);
  const second = new World(20, 20);
  const actor = new Counter();
  class Transfer extends Actor {
    act(): void {
      second.addObject(actor, 2, 2);
    }
  }
  first.addObject(new Transfer(), 1, 1);
  first.addObject(actor, 3, 3);
  first.step();
  assert.equal(actor.turns, 0);
  second.step();
  assert.equal(actor.turns, 1);
});

test("student-overridable location hook cannot leave a ghost attachment on throw", () => {
  class FailingLocation extends Actor {
    setLocation(): void {
      throw new Error("student hook failed");
    }
  }
  const world = new World(20, 20);
  const actor = new FailingLocation();
  assert.throws(() => world.addObject(actor, 1, 1), /student hook failed/);
  assert.equal(actor.getWorld(), world);
  assert.deepEqual(world.getObjects(), [actor]);
  world.removeObject(actor);
  assert.throws(() => actor.getWorld(), /Place this actor/);
});
