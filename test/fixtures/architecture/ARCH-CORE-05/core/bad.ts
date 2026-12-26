// Intentional negative fixture for ARCH-CORE-05 (type escape hatch in core/)
// @ts-ignore intentional negative fixture
export function bad(x: any): number {
  return x;
}
