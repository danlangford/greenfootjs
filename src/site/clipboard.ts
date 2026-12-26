import { byId as $ } from "./dom.ts";
let copyStatusTimer: ReturnType<typeof setTimeout> | undefined;

// Try the modern clipboard API first. If it is absent or rejected, use a
// selectable textarea fallback without replacing or modifying the editor.
function announceCopy(text: string) {
  const status = $("copyStatus");
  status.textContent = text;
  if (copyStatusTimer) {
    clearTimeout(copyStatusTimer);
  }
  copyStatusTimer = setTimeout(() => {
    status.textContent = "";
  }, 5000);
}
function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.className = "clipboard-helper";
  area.setAttribute("aria-label", "Temporary clipboard text");
  area.tabIndex = -1;
  const previous = document.activeElement as HTMLElement | null;
  document.body.append(area);
  let copied = false;
  try {
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, text.length);
    copied = document.execCommand("copy");
  } catch {
    /* Use the manual dialog below. */
  } finally {
    area.remove();
    if (previous?.isConnected) {
      previous.focus({ preventScroll: true });
    }
  }
  return copied;
}
function selectManualText() {
  const area = $<HTMLTextAreaElement>("manualCopy");
  area.focus({ preventScroll: true });
  area.select();
  area.setSelectionRange(0, area.value.length);
}
export async function copyText(text: string, button: HTMLButtonElement) {
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    /* Clipboard permission can be denied even on HTTPS. */
  }
  if (!copied) {
    copied = legacyCopy(text);
  }
  if (copied) {
    const original = button.dataset.label ?? button.textContent ?? "Copy code";
    button.dataset.label = original;
    button.textContent = "Copied!";
    announceCopy("Code copied to clipboard.");
    setTimeout(() => {
      if (button.isConnected) {
        button.textContent = original;
      }
    }, 1800);
  } else {
    const area = $<HTMLTextAreaElement>("manualCopy");
    area.value = text;
    const dialog = $<HTMLDialogElement>("copyDialog");
    if (!dialog.open) {
      dialog.showModal();
    }
    selectManualText();
    announceCopy("Copy the selected code using your device’s Copy command.");
  }
}
export function installClipboardDialog() {
  $("closeCopyDialog").onclick = () =>
    $<HTMLDialogElement>("copyDialog").close();
  $("selectCopyText").onclick = selectManualText;
}
