import type {RestaurantSettings} from '../types/dish';
export function deliveryPreview(subtotal:number,settings:RestaurantSettings|null,pickup=false,freeDelivery=false):number|null {
 if(pickup||freeDelivery)return 0;
 if(!settings||!Number.isFinite(settings.deliveryFee))return null;
 if(typeof settings.freeDeliveryThreshold==='number'&&subtotal>=settings.freeDeliveryThreshold)return 0;
 const amount=Math.round(subtotal*100);
 const slab=settings.deliverySlabs?.find(row=>amount>=Math.round(row.minAmount*100)&&(row.maxAmount===null||amount<Math.round(row.maxAmount*100)));
 return slab?slab.fee:settings.deliveryFee;
}
