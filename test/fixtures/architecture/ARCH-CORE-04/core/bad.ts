// Intentional negative fixture for ARCH-CORE-04 (ambient global access in core/)
export function bad(): number {
  return Date.now();
}
