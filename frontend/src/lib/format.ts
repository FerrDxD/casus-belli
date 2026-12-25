// Show one decimal only when territory is fractional, so both sides add up to 100%.
export function formatTerritory(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}
