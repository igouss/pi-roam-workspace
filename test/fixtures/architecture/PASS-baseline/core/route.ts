export type Route = { readonly slug: string };

export function parseRoute(input: string): Route | undefined {
  return /^[a-z0-9-]+$/.test(input) ? { slug: input } : undefined;
}
