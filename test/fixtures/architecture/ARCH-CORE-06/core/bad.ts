// Intentional negative fixture for ARCH-CORE-06 (module-level mutable state in core/)
let callCount = 0;

export function nextCount(): number {
  callCount += 1;
  return callCount;
}
