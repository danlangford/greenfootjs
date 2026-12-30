import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, World, Greenfoot } from "../src/core/runtime.ts";
import {
  spaceLesson,
  counterReference,
  findCounter,
  counterGetter,
  scoreHit,
} from "../src/lessons/space.ts";
import { compileCheckedScenario } from "../src/site/semantic-check.ts";
import { saveWorldSource } from "../src/site/save-world.ts";

const referenceSource = spaceLesson.source
  .replace(
    "class SpaceWorld extends World {",
    "class SpaceWorld extends World {\n  " + counterReference,
  )
  .replace("this.prepare();", "this.prepare();\n    " + findCounter)
  .replace(
    "  prepare(): void {",
    "  " + counterGetter + "\n\n  prepare(): void {",
  );
const finishedSource = referenceSource.replace(
  "// How can this shot talk to the counter?",
  scoreHit,
);

type CounterActor = Actor & { getCount(): number };
type Space = World & { getCounter(): CounterActor };
type Scenario = {
  SpaceWorld: new () => Space;
  Counter: new () => CounterActor;
  Asteroid: typeof Actor;
  Shot: typeof Actor;
  Rocket: new () => Actor & { fire(): void };
};

function build(source: string): Scenario {
  const { code } = compileCheckedScenario(source);
  return new Function(
    "Actor",
    "World",
    "Greenfoot",
    code + "\nreturn {SpaceWorld, Counter, Asteroid, Shot, Rocket};",
  )(Actor, World, Greenfoot) as Scenario;
}

function hit(world: World, scenario: Scenario, x: number): void {
  const asteroid = new scenario.Asteroid();
  const shot = new scenario.Shot();
  world.addObject(asteroid, x, 240);
  world.addObject(shot, x, 252);
  shot.setRotation(270);
  world.step();
  assert.ok(!world.getObjects().includes(asteroid));
  assert.ok(!world.getObjects().includes(shot));
}

test("starter and successive complete lesson edits pass the browser's strict type checker", () => {
  for (const source of [spaceLesson.source, referenceSource, finishedSource]) {
    assert.ok(compileCheckedScenario(source).actorClasses.includes("Counter"));
  }
  assert.throws(
    () =>
      compileCheckedScenario(
        spaceLesson.source.replace(
          "// How can this shot talk to the counter?",
          "bumpCount(5);",
        ),
      ),
    /Cannot find name 'bumpCount'/,
  );
});

test("starter has a counter but a hit does not score until the reference is connected", () => {
  const scenario = build(spaceLesson.source);
  const world = new scenario.SpaceWorld();
  hit(world, scenario, 180);
  assert.equal(world.getObjects(scenario.Counter)[0].getCount(), 0);
});

test("two hits score on the existing Counter once each, a miss scores nothing, resets and independent worlds start at zero", () => {
  const scenario = build(finishedSource);
  const world = new scenario.SpaceWorld();
  const other = new scenario.SpaceWorld();
  const counter = world.getCounter();
  assert.equal(counter, world.getObjects(scenario.Counter)[0]);
  hit(world, scenario, 180);
  assert.equal(counter.getCount(), 5);
  hit(world, scenario, 200);
  assert.equal(counter.getCount(), 10);
  assert.equal(counter.snapshot().text, "Score: 10");
  const miss = new scenario.Shot();
  world.addObject(miss, 10, 3);
  miss.setRotation(270);
  world.step();
  assert.ok(!world.getObjects().includes(miss));
  assert.equal(counter.getCount(), 10);
  assert.equal(other.getCounter().getCount(), 0);
  assert.equal(new scenario.SpaceWorld().getCounter().getCount(), 0);
});

test("Save world rebuilds the initial layout without manufacturing a second counter or stale reference", () => {
  const scenario = build(finishedSource);
  const world = new scenario.SpaceWorld();
  world.getCounter().setLocation(95, 32);
  hit(world, scenario, 180);
  const saved = saveWorldSource(finishedSource, "SpaceWorld", world.snapshot());
  const restoredScenario = build(saved);
  const restored = new restoredScenario.SpaceWorld();
  assert.equal(restored.getObjects(restoredScenario.Counter).length, 1);
  assert.equal(
    restored.getCounter(),
    restored.getObjects(restoredScenario.Counter)[0],
  );
  assert.equal(restored.getCounter().getX(), 95);
  assert.equal(restored.getCounter().getCount(), 0);
  hit(restored, restoredScenario, 220);
  assert.equal(restored.getCounter().snapshot().text, "Score: 5");
});

test("holding space creates shots from the actual Rocket and release stops firing", () => {
  const scenario = build(finishedSource);
  const world = new scenario.SpaceWorld();
  try {
    Greenfoot.setKey("space", true);
    world.step();
    assert.equal(world.getObjects(scenario.Shot).length, 1);
    Greenfoot.setKey("space", false);
    for (let i = 0; i < 40; i++) world.step();
    assert.equal(world.getObjects(scenario.Shot).length, 0);
  } finally {
    Greenfoot.clearKeys();
  }
});
