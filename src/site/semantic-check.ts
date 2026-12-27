import ts from "typescript";
import { scenarioTypeFiles } from "./scenario-types.generated.ts";
import { compileScenario } from "./compiler.ts";

const scenarioPath = "/scenario.ts";
const options: ts.CompilerOptions = {
  strict: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  types: [],
  lib: ["lib.es2022.d.ts"],
};

/** Check against the real, locally generated runtime declarations, not browser globals. */
export function semanticDiagnostics(source: string): readonly ts.Diagnostic[] {
  const files: Record<string, string> = {
    ...scenarioTypeFiles,
    [scenarioPath]: source,
  };
  const host: ts.CompilerHost = {
    getSourceFile(name, languageVersion) {
      const content = files[name];
      return content === undefined
        ? undefined
        : ts.createSourceFile(name, content, languageVersion, true);
    },
    getDefaultLibFileName: () => "/types/lib.es2022.d.ts",
    getDefaultLibLocation: () => "/types",
    writeFile: () => {},
    getCurrentDirectory: () => "/",
    getDirectories: () => [],
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    fileExists: (name) => Object.hasOwn(files, name),
    readFile: (name) => files[name],
    directoryExists: (directory) =>
      Object.keys(files).some((name) => name.startsWith(directory + "/")),
  };
  const program = ts.createProgram(
    [scenarioPath, "/types/globals.d.ts"],
    options,
    host,
  );
  return ts.getPreEmitDiagnostics(program);
}

function describe(diagnostic: ts.Diagnostic): string {
  const line =
    diagnostic.file?.fileName === scenarioPath && diagnostic.start !== undefined
      ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start).line + 1
      : undefined;
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, " ");
  return (line === undefined ? "" : "Line " + line + ": ") + message;
}

export function compileCheckedScenario(source: string) {
  // Report syntax/transpile problems before trying the full type checker.
  let compiled: ReturnType<typeof compileScenario>;
  try {
    compiled = compileScenario(source);
  } catch (error) {
    throw new Error(
      "Syntax error: " +
        (error instanceof Error ? error.message : String(error)),
    );
  }

  const diagnostics = semanticDiagnostics(source);
  const errors = diagnostics.filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (errors.length > 0) {
    const first = errors[0];
    const label =
      first.file?.fileName === scenarioPath
        ? "Type error: "
        : "Type checker error: ";
    throw new Error(label + describe(first));
  }
  return compiled;
}
