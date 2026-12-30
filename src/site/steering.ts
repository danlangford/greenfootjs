import { HeldKeys } from "./held-keys.ts";

const keyNames: Record<string, string> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  " ": "space",
};

export function installSteering(
  canvas: HTMLCanvasElement,
  left: HTMLButtonElement,
  right: HTMLButtonElement,
  fire: HTMLButtonElement,
  send: (key: string, down: boolean) => void,
) {
  const buttons = new Map([
    ["left", left],
    ["right", right],
    ["space", fire],
  ]);
  const held = new HeldKeys((key, down) => {
    buttons.get(key)?.classList.toggle("held", down);
    send(key, down);
  });

  // Physical keys are tracked independently of touch and mouse pointers.
  canvas.addEventListener("keydown", (event) => {
    const key = Object.hasOwn(keyNames, event.key)
      ? keyNames[event.key]
      : undefined;
    if (key !== undefined) {
      event.preventDefault();
      held.press("physical:" + (event.code || event.key), key);
    }
  });
  window.addEventListener(
    "keyup",
    (event) => {
      held.release("physical:" + (event.code || event.key));
    },
    true,
  );
  canvas.addEventListener("blur", () => held.releasePrefix("physical:"));

  function releasePointer(event: PointerEvent) {
    held.release("pointer:" + event.pointerId);
  }

  // A release outside a button must still release the corresponding pointer.
  window.addEventListener("pointerup", releasePointer, true);
  window.addEventListener("pointercancel", releasePointer, true);

  for (const [key, button] of buttons) {
    button.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      event.preventDefault();
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // The window release and pointerleave handlers are fallbacks.
      }
      held.press("pointer:" + event.pointerId, key);
    });
    button.addEventListener("lostpointercapture", releasePointer);
    button.addEventListener("pointerleave", (event) => {
      if (!button.hasPointerCapture(event.pointerId)) {
        releasePointer(event);
      }
    });
    button.addEventListener("contextmenu", (event) => event.preventDefault());
    button.addEventListener("selectstart", (event) => event.preventDefault());

    // Space/Enter on a focused button also acts as a momentary control.
    button.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        held.press("control:" + key + ":" + (event.code || event.key), key);
      }
    });
    button.addEventListener("keyup", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        held.release("control:" + key + ":" + (event.code || event.key));
      }
    });
    button.addEventListener("blur", () =>
      held.releasePrefix("control:" + key + ":"),
    );
  }

  window.addEventListener("blur", () => held.clear());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      held.clear();
    }
  });
  return {
    clear: () => held.clear(),
    clearVirtual: () => {
      held.releasePrefix("pointer:");
      held.releasePrefix("control:");
    },
  };
}
