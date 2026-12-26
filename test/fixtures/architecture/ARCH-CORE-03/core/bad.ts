// Intentional negative fixture for ARCH-CORE-03 (async function in core/)
export async function bad(): Promise<number> {
  return 1;
}
