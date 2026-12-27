import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

// Generate the student-facing declarations from the actual simulation classes.
// Keep standard ES2022 library definitions local so checking works offline.
const root = path.resolve("src/core");
const output = path.resolve("src/site/scenario-types.generated.ts");
const virtualOutput = path.resolve(".scenario-types");
const options = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  declaration: true,
  stripInternal: true,
  emitDeclarationOnly: true,
  noEmitOnError: true,
  rootDir: root,
  outDir: virtualOutput,
  types: [],
};
const program = ts.createProgram(
  ["actor.ts", "world.ts", "greenfoot.ts"].map((name) => path.join(root, name)),
  options,
);
const files = {};
const result = program.emit(undefined, (name, content) => {
  const relative = path.relative(virtualOutput, name).replaceAll(path.sep, "/");
  files["/types/core/" + relative] = content;
});
if (result.emitSkipped) {
  throw new Error(
    ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) =>
        ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
      )
      .join("\n"),
  );
}

const libDirectory = path.dirname(ts.getDefaultLibFilePath(options));
function addLibrary(name) {
  const filename = "lib." + name.toLowerCase() + ".d.ts";
  const virtualName = "/types/" + filename;
  if (Object.hasOwn(files, virtualName)) {
    return;
  }
  const content = fs.readFileSync(path.join(libDirectory, filename), "utf8");
  files[virtualName] = content;
  for (const reference of ts.preProcessFile(content).libReferenceDirectives) {
    addLibrary(reference.fileName);
  }
}
addLibrary("es2022");

files["/types/globals.d.ts"] = `
import { Actor as ActorBase } from "./core/actor";
import { World as WorldBase } from "./core/world";
import { Greenfoot as GreenfootApi } from "./core/greenfoot";

declare global {
  const Actor: typeof ActorBase;
  type Actor = ActorBase;
  const World: typeof WorldBase;
  type World = WorldBase;
  const Greenfoot: typeof GreenfootApi;
  const console: { log(...values: unknown[]): void; warn(...values: unknown[]): void; error(...values: unknown[]): void };
}
export {};
`;
const source =
  "// Generated from src/core and the pinned TypeScript package. Do not edit.\n" +
  "export const scenarioTypeFiles: Record<string, string> = " +
  JSON.stringify(files) +
  ";\n";
fs.writeFileSync(output, source);
console.log(
  "Generated local scenario declarations (" +
    Object.keys(files).length +
    " files).",
);
