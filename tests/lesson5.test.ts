import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import ts from "typescript";
import { Actor, World, Greenfoot } from "../src/core/runtime.ts";
import { predatorLesson } from "../src/lessons/predators.ts";
import { compileScenario } from "../src/site/compiler.ts";
import { saveWorldSource } from "../src/site/save-world.ts";

const straight = predatorLesson.source + "\n" + predatorLesson.steps[0].snippet;
function replaceMovement(snippet: string): string {
  return straight.replace(
    "moveAround(): void {\n    this.move(6);\n  }",
    "moveAround(): void {\n" + snippet + "\n  }",
  );
}
const movementVersions = [2, 3, 4, 5].map((index) =>
  replaceMovement(predatorLesson.steps[index].snippet!),
);

type ScenarioTypes = {
  CrabWorld: typeof World;
  Crab: typeof Actor;
  Worm: typeof Actor;
  Lobster: typeof Actor;
};
function build(source: string) {
  const compiled = compileScenario(source);
  const load = new Function(
    "Actor",
    "World",
    "Greenfoot",
    compiled.code + "\nreturn {CrabWorld, Crab, Worm, Lobster};",
  );
  return load(Actor, World, Greenfoot) as ScenarioTypes;
}

test("Lesson 5 starter and every exercise type-check under strict TypeScript against the actual runtime", () => {
  const sources = [predatorLesson.source, straight, ...movementVersions];
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
    types: [],
  };
  for (const [index, source] of sources.entries()) {
    const file = resolve("tests", "lesson5-student-" + index + ".ts");
    const host = ts.createCompilerHost(options);
    const originalGetSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (name, ...rest) => {
      if (name === file) {
        return ts.createSourceFile(
          file,
          'import { Actor, World, Greenfoot } from "../src/core/runtime.ts";\n' +
            source,
          ts.ScriptTarget.ES2022,
          true,
        );
      }
      return originalGetSourceFile(name, ...rest);
    };
    const program = ts.createProgram([file], options, host);
    const errors = ts.getPreEmitDiagnostics(program);
    assert.deepEqual(
      errors.map((error) =>
        ts.flattenDiagnosticMessageText(error.messageText, " "),
      ),
      [],
    );
  }
});

test("Lobster is a real actor, catches the slower crab and leaves worms alone", () => {
  const { CrabWorld, Crab, Lobster, Worm } = build(straight);
  const world = new CrabWorld(600, 400);
  world.addObject(new Lobster(), 100, 100);
  world.addObject(new Crab(), 125, 100);
  world.addObject(new Worm(), 300, 240);
  for (let step = 0; step < 40; step++) {
    world.step();
  }
  assert.equal(world.getObjects(Crab).length, 0);
  assert.equal(world.getObjects(Worm).length, 1);
});

test("random turn comparison: each Act vs 10 percent, symmetric bounds and edge reaction", () => {
  const original = Math.random;
  let next = 0;
  Math.random = () => next;
  try {
    assert.equal(Greenfoot.getRandomNumber(91), 0);
    next = 0.99999;
    assert.equal(Greenfoot.getRandomNumber(91), 90);
    assert.throws(() => Greenfoot.getRandomNumber(0), /positive whole/);
    const runOnce = (source: string, random: number, x = 100) => {
      next = random;
      const { CrabWorld, Lobster } = build(source);
      const world = new CrabWorld(600, 400);
      const lobster = new Lobster();
      world.addObject(lobster, x, 100);
      world.step();
      return lobster;
    };
    assert.equal(runOnce(movementVersions[0], 0.5).getRotation(), 45);
    assert.equal(runOnce(movementVersions[1], 0.5).getRotation(), 0);
    assert.equal(runOnce(movementVersions[1], 0.09).getRotation(), 8);
    assert.equal(runOnce(movementVersions[2], 0).getRotation(), 315);
    assert.equal(runOnce(movementVersions[3], 0.5, 599).getRotation(), 180);
    assert.equal(runOnce(movementVersions[3], 0.5, 599).getX(), 593);
    const { CrabWorld, Crab, Lobster, Worm } = build(movementVersions[3]);
    const world = new CrabWorld(600, 400);
    world.addObject(new Crab(), 100, 100);
    world.addObject(new Lobster(), 200, 100);
    world.addObject(new Worm(), 300, 100);
    const saved = saveWorldSource(
      movementVersions[3],
      "CrabWorld",
      world.snapshot(),
    );
    const restored = new (build(saved).CrabWorld)(600, 400);
    assert.deepEqual(
      restored.snapshot().actors.map((actor) => [actor.kind, actor.x, actor.y]),
      [
        ["Crab", 100, 100],
        ["Lobster", 200, 100],
        ["Worm", 300, 100],
      ],
    );
  } finally {
    Math.random = original;
  }
});
