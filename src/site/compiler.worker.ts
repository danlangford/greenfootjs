import { compileCheckedScenario } from "./semantic-check.ts";
import { saveWorldSource } from "./save-world.ts";
import type { WorldState } from "../core/world.ts";

export type CompilerCommand =
  | { type: "compile"; source: string }
  | { type: "saveWorld"; source: string; worldName: string; state: WorldState };

export type CompilerResponse =
  | { type: "compiled"; compiled: ReturnType<typeof compileCheckedScenario> }
  | { type: "savedWorld"; source: string }
  | { type: "error"; error: string };

type Request = CompilerCommand & { requestId: number };
export type Response = CompilerResponse & { requestId: number };

const scope = self as unknown as DedicatedWorkerGlobalScope;
let lastSource: string | undefined;
let lastCompiled: ReturnType<typeof compileCheckedScenario> | undefined;

scope.onmessage = (event: MessageEvent<Request>) => {
  const request = event.data;
  let response: CompilerResponse;
  try {
    if (request.type === "compile") {
      if (request.source !== lastSource || !lastCompiled) {
        lastCompiled = compileCheckedScenario(request.source);
        lastSource = request.source;
      }
      response = { type: "compiled", compiled: lastCompiled };
    } else {
      response = {
        type: "savedWorld",
        source: saveWorldSource(
          request.source,
          request.worldName,
          request.state,
        ),
      };
    }
  } catch (error) {
    response = {
      type: "error",
      error: error instanceof Error ? error.message : String(error),
    };
  }
  scope.postMessage({
    requestId: request.requestId,
    ...response,
  } satisfies Response);
};
