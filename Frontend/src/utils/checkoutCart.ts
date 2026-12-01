type Line = { dish?: unknown; quantity?: number; selectedVariant?: { name?: string }; selectedAddons?: { name?: string }[]; instructions?: string };
function signatures(lines: Line[]) {
 return lines.map(line => {
  const dish = line.dish as { _id?: string; id?: string } | string | undefined;
  const id = typeof dish === 'object' && dish ? dish._id || dish.id : dish;
  return JSON.stringify([String(id || ''), Number(line.quantity || 0), line.selectedVariant?.name || '', (line.selectedAddons || []).map(addon => addon.name || '').sort(), line.instructions || '']);
 }).sort();
}
export function sameCartContents(cart: Line[], purchased: Line[]): boolean {
 return cart.length > 0 && JSON.stringify(signatures(cart)) === JSON.stringify(signatures(purchased));
}
