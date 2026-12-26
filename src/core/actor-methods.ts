import { Actor } from "./actor.ts";
import type { ActorClass } from "./actor.ts";

export type ActorMethod = {
  name: string;
  argumentCount: number;
};

const baseMethods: ActorMethod[] = [
  { name: "act", argumentCount: 0 },
  { name: "move", argumentCount: 1 },
  { name: "turn", argumentCount: 1 },
  { name: "getX", argumentCount: 0 },
  { name: "getY", argumentCount: 0 },
  { name: "getRotation", argumentCount: 0 },
  { name: "isAtEdge", argumentCount: 0 },
  { name: "setRotation", argumentCount: 1 },
  { name: "setLocation", argumentCount: 2 },
];

/**
 * List a small safe-to-invoke reflection surface: familiar base methods and
 * no-argument methods declared by the learner's class. We don't invoke getters,
 * constructors, or engine internals just to build the method list.
 */
export function describeActorMethods(actorClass: ActorClass): ActorMethod[] {
  const methods = new Map(baseMethods.map((method) => [method.name, method]));
  let prototype = actorClass.prototype;

  while (prototype && prototype !== Actor.prototype) {
    const descriptors = Object.getOwnPropertyDescriptors(prototype);
    for (const [name, descriptor] of Object.entries(descriptors)) {
      const method = descriptor.value;
      if (
        name !== "constructor" &&
        name !== "addedToWorld" &&
        typeof method === "function" &&
        method.length === 0 &&
        !methods.has(name)
      ) {
        methods.set(name, { name, argumentCount: 0 });
      }
    }
    prototype = Object.getPrototypeOf(prototype);
  }

  return [...methods.values()];
}
