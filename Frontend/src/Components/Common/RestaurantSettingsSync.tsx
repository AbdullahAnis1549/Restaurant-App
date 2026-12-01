import {useEffect} from 'react';
import {AppState} from 'react-native';
import {store,useAppDispatch} from '../../store';
import {fetchRestaurantSettings} from '../../store/slices/settingsSlice';
export default function RestaurantSettingsSync(){const dispatch=useAppDispatch();useEffect(()=>{const refresh=()=>{void dispatch(fetchRestaurantSettings());};if(!store.getState().settings.data&&!store.getState().settings.loading)refresh();const timer=setInterval(()=>{if(AppState.currentState!=='background')refresh();},60000);const subscription=AppState.addEventListener('change',state=>{if(state==='active')refresh();});const browser=typeof window!=='undefined'&&typeof window.addEventListener==='function'&&typeof window.removeEventListener==='function'?window:null;browser?.addEventListener('focus',refresh);return()=>{clearInterval(timer);subscription.remove();browser?.removeEventListener('focus',refresh);};},[dispatch]);return null;}
