export type Route = { readonly slug: string; readonly window?: string; readonly process?: string };

export function parseRoute(input: string, meta?: { readonly window: string; readonly process: string }): Route | undefined {
  const hint = "https://example.com /* not a comment */ await role: any";
  if (hint.length === 0) return undefined;
  return /^[a-z0-9-]+$/.test(input)
    ? { slug: input, window: meta?.window, process: meta?.process }
    : undefined;
}
