import { takeSoundRequests } from "./greenfoot.ts";
import { Actor, World, Greenfoot } from "./runtime.ts";
import type { WorldState } from "./runtime.ts";
import { describeActorMethods } from "./actor-methods.ts";
import type { ActorMethod } from "./actor-methods.ts";
type Class = new () => Actor;
export type Command =
  | { type: "init"; code: string; worldName: string; classNames: string[] }
  | { type: "tick" }
  | { type: "add"; kind: string; x: number; y: number }
  | { type: "remove"; actorId: number }
  | { type: "move"; actorId: number; x: number; y: number }
  | { type: "call"; actorId: number; method: string; args: unknown[] }
  | { type: "key"; key: string; down: boolean }
  | { type: "clearKeys" };
export type Request = Command & { requestId: number };
export type Response = {
  requestId: number;
  state?: WorldState;
  result?: string;
  actorMethods?: Record<string, ActorMethod[]>;
  error?: string;
  sounds?: string[];
};
let world: World | null = null;
let classes: Record<string, Class> = {};
let actorMethods: Record<string, ActorMethod[]> = {};
const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = (event: MessageEvent<Request>) => {
  const request = event.data;
  takeSoundRequests();
  try {
    let value: unknown;
    if (request.type === "init") {
      Greenfoot.clearKeys();
      const names = [request.worldName, ...request.classNames];
      if (names.some((n) => !/^[a-zA-Z_$][\w$]*$/.test(n))) {
        throw new Error("Invalid class name.");
      }
      // Source runs in a dedicated worker, not in the app's UI thread. The
      // learner's own code is local and can be terminated if it gets stuck.
      const load = new Function(
        "Actor",
        "World",
        "Greenfoot",
        request.code + "\nreturn {" + names.join(",") + "};",
      );
      const types = load(Actor, World, Greenfoot) as Record<
        string,
        Class | (new () => World)
      >;
      const candidate = new (types[request.worldName] as new () => World)();
      if (!(candidate instanceof World)) {
        throw new Error("Your world class must extend World.");
      }
      classes = Object.fromEntries(
        request.classNames.map((name) => {
          const ctor = types[name] as Class;
          if (!(ctor.prototype instanceof Actor)) {
            throw new Error(name + " must extend Actor.");
          }
          return [name, ctor];
        }),
      );
      actorMethods = Object.fromEntries(
        Object.entries(classes).map(([name, actorClass]) => [
          name,
          describeActorMethods(actorClass),
        ]),
      );
      actorMethods.Actor = describeActorMethods(Actor);
      world = candidate;
    } else {
      if (!world) {
        throw new Error("Apply your code to create the world first.");
      }
      switch (request.type) {
        case "tick":
          world.step();
          break;
        case "add": {
          const ctor = classes[request.kind];
          if (!ctor) {
            throw new Error("Unknown class");
          }
          world.addObject(new ctor(), request.x, request.y);
          break;
        }
        case "remove": {
          const actor = world.getActor(request.actorId);
          if (actor) {
            world.removeObject(actor);
          }
          break;
        }
        case "move":
          world.getActor(request.actorId)?.setLocation(request.x, request.y);
          break;
        case "key":
          Greenfoot.setKey(request.key, request.down);
          break;
        case "clearKeys":
          Greenfoot.clearKeys();
          break;
        case "call": {
          const actor = world.getActor(request.actorId);
          if (!actor) {
            throw new Error("That object is no longer in the world.");
          }
          const allowed = (
            actorMethods[actor.constructor.name] ?? actorMethods.Actor
          ).find((method) => method.name === request.method);
          if (!allowed || request.args.length !== allowed.argumentCount) {
            throw new Error(
              "This method cannot be invoked from the inspector.",
            );
          }
          const method = (actor as unknown as Record<string, unknown>)[
            request.method
          ];
          if (typeof method !== "function") {
            throw new Error("This actor does not define that method.");
          }
          value = method.apply(actor, request.args);
          break;
        }
      }
    }
    scope.postMessage({
      requestId: request.requestId,
      state: world?.snapshot(),
      result: value === undefined ? undefined : String(value),
      sounds: takeSoundRequests(),
      actorMethods: request.type === "init" ? actorMethods : undefined,
    } satisfies Response);
  } catch (error) {
    scope.postMessage({
      requestId: request.requestId,
      error: error instanceof Error ? error.message : String(error),
    } satisfies Response);
  }
};
