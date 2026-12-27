import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compileCheckedScenario,
  semanticDiagnostics,
} from "../src/site/semantic-check.ts";
import { lessons } from "../src/lessons/lessons.ts";
import { predatorLesson } from "../src/lessons/predators.ts";
import { saveWorldSource } from "../src/site/save-world.ts";

test("all five starter lessons and a real completed predator scenario pass browser strict checking", () => {
  for (const lesson of lessons) {
    assert.deepEqual(semanticDiagnostics(lesson.source), [], lesson.title);
  }
  const source = predatorLesson.source + "\n" + predatorLesson.steps[0].snippet;
  const complete = source.replace(
    "moveAround(): void {\n    this.move(6);\n  }",
    "moveAround(): void {\n" + predatorLesson.steps[5].snippet + "\n  }",
  );
  assert.ok(compileCheckedScenario(complete).actorClasses.includes("Lobster"));
  const saved = saveWorldSource(complete, "CrabWorld", {
    width: 600,
    height: 400,
    cellSize: 1,
    actors: [
      {
        id: 1,
        kind: "Lobster",
        x: 20,
        y: 30,
        rotation: 42,
        sprite: "lobster",
        radius: 20,
      },
    ],
  });
  assert.ok(compileCheckedScenario(saved));
});

test("semantic diagnostics catch incorrect arguments, unknown methods, nullable lookup and implicit any", () => {
  assert.throws(
    () =>
      compileCheckedScenario(
        'class Crab extends Actor { act() { this.move("fast"); } }',
      ),
    /Type error: Line 1: Argument of type 'string'.*parameter of type 'number'/,
  );
  assert.throws(
    () =>
      compileCheckedScenario(
        "class Crab extends Actor { act() { this.jump(); } }",
      ),
    /Type error: Line 1: Property 'jump' does not exist/,
  );
  assert.throws(
    () =>
      compileCheckedScenario(
        "class Crab extends Actor { act() { const crab = this.getOneObjectAtOffset(0, 0, Crab); crab.turn(5); } }",
      ),
    /Type error: Line 1: 'crab' is possibly 'null'/,
  );
  assert.throws(
    () =>
      compileCheckedScenario(
        "class Crab extends Actor { turnTwice(angle) { this.turn(angle * 2); } }",
      ),
    /Type error: Line 1: Parameter 'angle' implicitly has an 'any' type/,
  );
  assert.throws(
    () =>
      compileCheckedScenario(
        "class Crab extends Actor { act() { this.move( } }",
      ),
    /Syntax error:/,
  );
});

test("learner TypeScript supports interfaces, structural typing, generics and ES standard library", () => {
  const source = `
interface Coordinates { x: number; y: number; }
class Crab extends Actor {
  private waypoints: Coordinates[] = [{ x: 10, y: 20 }];
  act(): void {
    const next = this.waypoints.find((point) => point.x > this.getX());
    if (next !== undefined) {
      this.setLocation(next.x, next.y);
    }
    const nearby = this.getOneObjectAtOffset(0, 0, Crab);
    if (nearby !== null) {
      nearby.move(Math.max(1, 2));
    }
  }
}
`;
  assert.ok(compileCheckedScenario(source).actorClasses.includes("Crab"));
});
