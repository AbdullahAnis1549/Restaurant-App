import type { CartItem } from '../types/dish';
export const cartLineKey = (item: Pick<CartItem, 'dish' | 'selectedVariant' | 'selectedAddons'>) => JSON.stringify([String(item.dish._id || item.dish.id), item.selectedVariant?.name || '', (item.selectedAddons || []).map(addon => addon.name).sort()]);
