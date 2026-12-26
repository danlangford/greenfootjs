import ts from "typescript";

type CompiledScenario = {
  code: string;
  actorClasses: string[];
};

/** Discover top-level named, concrete subclasses of Actor in a TypeScript file. */
export function discoverActorClasses(source: string): string[] {
  const file = ts.createSourceFile(
    "scenario.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const parents = new Map<string, string>();
  const abstractClasses = new Set<string>();

  for (const statement of file.statements) {
    if (!ts.isClassDeclaration(statement) || !statement.name) {
      continue;
    }

    const name = statement.name.text;
    const parent = statement.heritageClauses?.find(
      (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword,
    )?.types[0]?.expression;
    if (parent && ts.isIdentifier(parent)) {
      parents.set(name, parent.text);
    }

    if (
      statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.AbstractKeyword,
      )
    ) {
      abstractClasses.add(name);
    }
  }

  function extendsActor(name: string): boolean {
    const visited = new Set<string>();
    let parent = parents.get(name);

    // Following the parent chain supports subclasses of subclasses.
    while (parent && !visited.has(parent)) {
      if (parent === "Actor") {
        return true;
      }
      visited.add(parent);
      parent = parents.get(parent);
    }
    return false;
  }

  return [...parents.keys()].filter((name) => {
    return !abstractClasses.has(name) && extendsActor(name);
  });
}

/** Compile the scenario and identify its actual placeable actor classes. */
export function compileScenario(source: string): CompiledScenario {
  const result = ts.transpileModule(source, {
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.None,
      isolatedModules: true,
    },
  });
  const errors =
    result.diagnostics?.filter((diagnostic) => {
      return diagnostic.category === ts.DiagnosticCategory.Error;
    }) ?? [];

  if (errors.length > 0) {
    const error = errors[0];
    const line =
      error.file && error.start !== undefined
        ? error.file.getLineAndCharacterOfPosition(error.start).line + 1
        : undefined;
    const message = ts.flattenDiagnosticMessageText(error.messageText, " ");
    throw new Error((line ? "Line " + line + ": " : "") + message);
  }

  return {
    code: result.outputText,
    actorClasses: discoverActorClasses(source),
  };
}
