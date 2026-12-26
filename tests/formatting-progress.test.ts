import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTypeScript } from "../src/site/formatting.ts";
import { observedMilestones } from "../src/lessons/progress.ts";
import { Actor, World } from "../src/core/runtime.ts";

test("formatting fixes inconsistent tabs, braces and layout without changing behavior", async () => {
  const source = "let total=0;\nif(true){\n\t total+=5;\n  }\nelse{total=1;}\n";
  const position = source.indexOf("total+=5") + 2;
  const result = await formatTypeScript(source, {
    anchor: position,
    head: position,
  });
  assert.match(result.code, /if \(true\) \{\n  total \+= 5;\n\} else \{/);
  assert.equal(
    new Function(source + "return total;")(),
    new Function(result.code + "return total;")(),
  );
  assert.equal(result.code.slice(result.head - 2, result.head), "to");
});

test("formatting invalid partial code rejects rather than silently repairing syntax", async () => {
  await assert.rejects(() => formatTypeScript("if (", { anchor: 4, head: 4 }));
});

test("progress uses observed actions, not source text or guessed code exercises", () => {
  class Wombat extends Actor {}
  class Crab extends Actor {}
  class Leaf extends Actor {}
  const world = new World(12, 8, 50);
  world.addObject(new Wombat(), 1, 1);
  assert.deepEqual(
    observedMilestones(
      { type: "add", kind: "Wombat", x: 1, y: 1 },
      undefined,
      world.snapshot(),
      false,
    ),
    [],
  );
  world.addObject(new Wombat(), 3, 3);
  assert.deepEqual(
    observedMilestones(
      { type: "add", kind: "Wombat", x: 3, y: 3 },
      undefined,
      world.snapshot(),
      false,
    ),
    ["two-wombats"],
  );
  const crab = new Crab();
  world.addObject(crab, 4, 4);
  assert.deepEqual(
    observedMilestones(
      { type: "add", kind: "Crab", x: 4, y: 4 },
      undefined,
      world.snapshot(),
      false,
    ),
    ["crab-placed"],
  );
  const leaf = new Leaf();
  world.addObject(leaf, 2, 2);
  const before = world.snapshot();
  world.removeObject(leaf);
  assert.deepEqual(
    observedMilestones(
      { type: "remove", actorId: leaf.id },
      before,
      world.snapshot(),
      false,
    ),
    [],
  );
  assert.deepEqual(
    observedMilestones({ type: "tick" }, before, world.snapshot(), true),
    ["leaf-eaten", "simulation-ran"],
  );
  assert.deepEqual(
    observedMilestones(
      { type: "call", actorId: crab.id, method: "getX", args: [] },
      before,
      world.snapshot(),
      false,
    ),
    ["method-called"],
  );
});
