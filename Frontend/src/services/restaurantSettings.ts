import AsyncStorage from '@react-native-async-storage/async-storage';
import type {RestaurantSettings} from '../types/dish';
const key='@zaykora_cache_settings';
export async function cachedRestaurantSettings():Promise<RestaurantSettings|null>{try{const raw=await AsyncStorage.getItem(key);const data=raw?JSON.parse(raw):null;return data&&typeof data.restaurantName==='string'&&data.restaurantName.trim()?data:null;}catch{return null;}}
export const cacheRestaurantSettings=(settings:RestaurantSettings)=>AsyncStorage.setItem(key,JSON.stringify(settings));
