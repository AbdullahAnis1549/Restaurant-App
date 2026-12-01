import {createAsyncThunk,createSlice} from '@reduxjs/toolkit';
import {api} from '../../services/api';
import {cachedRestaurantSettings} from '../../services/restaurantSettings';
import type {RestaurantSettings} from '../../types/dish';
type SettingsState={data:RestaurantSettings|null;loading:boolean;stale:boolean;error:string|null;requestId:string|null};
const initialState:SettingsState={data:null,loading:false,stale:false,error:null,requestId:null};
export const fetchRestaurantSettings=createAsyncThunk('settings/fetch',async(_,{getState,dispatch,rejectWithValue})=>{if(!(getState() as {settings:SettingsState}).settings.data){const cached=await cachedRestaurantSettings();if(cached)dispatch({type:'settings/cacheLoaded',payload:cached});}try{const response=await api.get('/settings');const data=response.data.data;if(!data||typeof data.restaurantName!=='string'||!data.restaurantName.trim())throw Error('Restaurant settings are unavailable.');return{data:data as RestaurantSettings,stale:false};}catch(error){const existing=(getState() as {settings:SettingsState}).settings.data;if(!existing){const cached=await cachedRestaurantSettings();if(cached)return{data:cached,stale:true};}return rejectWithValue(error instanceof Error?error.message:'Restaurant settings are unavailable.');}},{condition:(_,{getState})=>!(getState() as {settings:SettingsState}).settings.loading});
const slice=createSlice({name:'settings',initialState,reducers:{cacheLoaded:(state,action)=>{if(!state.data){state.data=action.payload;state.stale=true;}}},extraReducers:builder=>{
 builder.addCase(fetchRestaurantSettings.pending,(state,action)=>{state.loading=true;state.requestId=action.meta.requestId;});
 builder.addCase(fetchRestaurantSettings.fulfilled,(state,action)=>{if(state.requestId!==action.meta.requestId)return;state.data=action.payload.data;state.stale=action.payload.stale;state.loading=false;state.requestId=null;state.error=null;});
 builder.addCase(fetchRestaurantSettings.rejected,(state,action)=>{if(state.requestId!==action.meta.requestId)return;state.loading=false;state.requestId=null;state.stale=!!state.data;state.error=String(action.payload||'Restaurant settings are unavailable.');});
 builder.addMatcher((action)=>action.type==='admin/updateSettings/fulfilled'||action.type==='admin/fetchAdminDashboard/fulfilled',(state,action:{type:string;payload:any})=>{const data=action.type==='admin/updateSettings/fulfilled'?action.payload:action.payload?.data?.settings;if(data&&typeof data.restaurantName==='string'){state.data=data;state.stale=false;state.error=null;state.requestId=null;state.loading=false;}});
}});
export default slice.reducer;
