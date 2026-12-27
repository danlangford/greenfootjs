import assert from "node:assert/strict";
import { test } from "node:test";
import { HeldKeys } from "../src/site/held-keys.ts";

test("physical and touch inputs on the same arrow are released independently", () => {
  const events: [string, boolean][] = [];
  const keys = new HeldKeys((key, down) => events.push([key, down]));
  keys.press("physical:ArrowLeft", "left");
  keys.press("pointer:5", "left");
  keys.release("pointer:5");
  assert.ok(keys.isDown("left"));
  keys.release("physical:ArrowLeft");
  assert.equal(keys.isDown("left"), false);
  assert.deepEqual(events, [
    ["left", true],
    ["left", false],
  ]);
});

test("two independent pointers, repeated press, cancel, and focus loss", () => {
  const events: [string, boolean][] = [];
  const keys = new HeldKeys((key, down) => events.push([key, down]));
  keys.press("pointer:1", "left");
  keys.press("pointer:2", "right");
  keys.press("pointer:2", "right");
  keys.release("pointer:1");
  keys.release("pointer:1");
  assert.ok(keys.isDown("right"));
  keys.press("physical:ArrowUp", "up");
  keys.releasePrefix("pointer:");
  assert.ok(keys.isDown("up"));
  keys.clear();
  assert.deepEqual(events, [
    ["left", true],
    ["right", true],
    ["left", false],
    ["up", true],
    ["right", false],
    ["up", false],
  ]);
});
