import type { CompilerCommand, Response } from "./compiler.worker.ts";

let worker: Worker | undefined;
let serial = 0;
const pending = new Map<
  number,
  {
    resolve: (response: Response) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }
>();

function resetCompiler(message: string) {
  worker?.terminate();
  worker = undefined;
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(new Error(message));
  }
  pending.clear();
}

function startCompiler(): Worker {
  const compiler = new Worker(
    new URL("./compiler.worker.ts", import.meta.url),
    {
      type: "module",
    },
  );
  compiler.onmessage = (event: MessageEvent<Response>) => {
    const response = event.data;
    const request = pending.get(response.requestId);
    if (request) {
      pending.delete(response.requestId);
      clearTimeout(request.timer);
      if (response.type === "error") {
        request.reject(new Error(response.error));
      } else {
        request.resolve(response);
      }
    }
  };
  compiler.onerror = () =>
    resetCompiler("Compiler could not start. Try Apply code again.");
  return compiler;
}

/** Keep checking off the UI thread and separate from the running simulation. */
export function compilerRequest(command: CompilerCommand): Promise<Response> {
  worker ??= startCompiler();
  const requestId = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      resetCompiler(
        "Type checking timed out. Your existing world is unchanged.",
      );
    }, 30000);
    pending.set(requestId, { resolve, reject, timer });
    worker!.postMessage({ ...command, requestId });
  });
}
