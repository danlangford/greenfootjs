import type { WorldState } from "../core/runtime.ts";
import type { Command } from "../core/simulation.worker.ts";

export type Milestone =
  | "two-wombats"
  | "leaf-eaten"
  | "simulation-ran"
  | "method-called"
  | "crab-placed";

/**
 * These are observed simulation actions, not a grader. The site may check a
 * corresponding box, but code-writing exercises stay under the learner's control.
 */
export function observedMilestones(
  command: Command,
  before: WorldState | undefined,
  after: WorldState,
  wasRunning: boolean,
): Milestone[] {
  const milestones: Milestone[] = [];

  if (command.type === "add" && command.kind === "Wombat") {
    const wombats = after.actors.filter((actor) => actor.kind === "Wombat");
    if (wombats.length >= 2) {
      milestones.push("two-wombats");
    }
  }

  if (command.type === "add" && command.kind === "Crab") {
    const crabs = after.actors.filter((actor) => actor.kind === "Crab");
    if (crabs.length > 0) {
      milestones.push("crab-placed");
    }
  }

  if (command.type === "tick") {
    const previousLeaves =
      before?.actors.filter((actor) => actor.kind === "Leaf").length ?? 0;
    const remainingLeaves = after.actors.filter(
      (actor) => actor.kind === "Leaf",
    ).length;
    if (remainingLeaves < previousLeaves) {
      milestones.push("leaf-eaten");
    }
    if (wasRunning) {
      milestones.push("simulation-ran");
    }
  }

  if (command.type === "call") {
    milestones.push("method-called");
  }

  return milestones;
}
