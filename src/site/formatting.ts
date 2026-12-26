type Selection = {
  anchor: number;
  head: number;
};

export type FormattedCode = Selection & { code: string };

/**
 * Format complete TypeScript files locally. Prettier's cursor mapping keeps the
 * editor selection near the same code instead of jumping to the end.
 * The app never formats incomplete pasted snippets while someone is typing.
 */
export async function formatTypeScript(
  source: string,
  selection: Selection,
): Promise<FormattedCode> {
  const [{ formatWithCursor }, typescript, estree] = await Promise.all([
    import("prettier/standalone"),
    import("prettier/plugins/typescript"),
    import("prettier/plugins/estree"),
  ]);
  const options = {
    parser: "typescript",
    plugins: [typescript.default, estree.default],
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: false,
    trailingComma: "es5" as const,
    printWidth: 80,
  };

  const head = await formatWithCursor(source, {
    ...options,
    cursorOffset: selection.head,
  });
  let anchor = head.cursorOffset;

  if (selection.anchor !== selection.head) {
    const result = await formatWithCursor(source, {
      ...options,
      cursorOffset: selection.anchor,
    });
    anchor = result.cursorOffset;
  }

  return {
    code: head.formatted,
    anchor,
    head: head.cursorOffset,
  };
}

export function formattingError(error: unknown): string {
  if (error instanceof Error) {
    // A syntax error includes a location and sometimes a multi-line excerpt.
    // Keep the first line beside the editor, without a long diagnostic dump.
    return error.message.split("\n")[0];
  }
  return String(error);
}
