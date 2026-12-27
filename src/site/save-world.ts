import ts from "typescript";
import type { WorldState } from "../core/world.ts";

/** Replace only the body of the world's preparation method, not other student code. */
export function saveWorldSource(
  source: string,
  worldName: string,
  state: WorldState,
): string {
  const file = ts.createSourceFile(
    "scenario.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const world = file.statements.find(
    (statement): statement is ts.ClassDeclaration =>
      ts.isClassDeclaration(statement) && statement.name?.text === worldName,
  );
  const prepare = world?.members.find(
    (member): member is ts.MethodDeclaration =>
      ts.isMethodDeclaration(member) && member.name.getText(file) === "prepare",
  );
  if (!prepare?.body) {
    throw new Error(
      "Your world needs a prepare() method called from its constructor.",
    );
  }
  const lines: string[] = [];
  state.actors.forEach((actor, index) => {
    if (!/^[a-zA-Z_$][\w$]*$/.test(actor.kind)) {
      throw new Error("Only named actor classes can be saved.");
    }
    const name = "actor" + (index + 1);
    lines.push("    const " + name + " = new " + actor.kind + "();");
    lines.push(
      "    this.addObject(" + name + ", " + actor.x + ", " + actor.y + ");",
    );
    if (actor.rotation !== 0) {
      lines.push("    " + name + ".setRotation(" + actor.rotation + ");");
    }
  });
  return (
    source.slice(0, prepare.body.getStart(file) + 1) +
    "\n" +
    lines.join("\n") +
    "\n  " +
    source.slice(prepare.body.getEnd() - 1)
  );
}
