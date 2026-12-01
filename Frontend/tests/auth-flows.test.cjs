/* global __dirname */
const test = require('node:test');
const { Buffer } = require('node:buffer');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..');
const projectRequire = createRequire(path.join(root, 'package.json'));
const ts = projectRequire('typescript');
const tick = () => new Promise(resolve => setImmediate(resolve));
function environment(t) {
 const data = new Map(), cache = new Map();
 const memory = { getItem: async key => data.get(key) ?? null, setItem: async (key, value) => { data.set(key, value); }, removeItem: async key => { data.delete(key); } };
 const originalFetch = global.fetch; t.after(() => { global.fetch = originalFetch; });
 global.fetch = async () => { throw new Error('Unexpected HTTP request'); };
 function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  const localRequire = name => {
   if (name === 'react-native') return { Platform: { OS: 'web', select: options => options.default } };
   if (name === '@react-native-async-storage/async-storage') return { __esModule: true, default: memory };
   if (name.startsWith('.')) {
    const base = path.resolve(path.dirname(file), name);
    const target = [base + '.ts', base + '.tsx', path.join(base, 'index.ts')].find(candidate => fs.existsSync(candidate));
    if (target) return load(target);
   }
   return projectRequire(name);
  };
  vm.runInThisContext('(function(exports,require,module,__filename,__dirname){' + source + '\n})', { filename: file })(module.exports, localRequire, module, file, path.dirname(file));
  return module.exports;
 }
 const modules = file => load(path.join(root, 'src', file));
 return { data, memory, modules, auth: modules('store/slices/authSlice.ts'), storage: modules('utils/storage.ts'), api: modules('services/api.ts'), store: modules('store/index.ts').store };
}
const user = (id = 'alice', role = 'user') => ({ id, role, name: id, email: id + '@example.test' });
const token = id => Buffer.from('{}').toString('base64url') + '.' + Buffer.from(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.test-signature';
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
async function login(env, id = 'alice') {
 global.fetch = async () => reply({ token: token(id), user: user(id) });
 return env.store.dispatch(env.auth.loginUser({ email: id + '@example.test', password: 'test-password' }));
}
test('role-aware redirects keep the original destination and reject auth/external destinations', t => {
 const env = environment(t), navigation = env.modules('utils/authNavigation.ts');
 assert.equal(navigation.postLoginDestination('user', '/cart?coupon=SAVE15'), '/cart?coupon=SAVE15');
 assert.equal(navigation.postLoginDestination('user', '/order-track?orderId=123'), '/order-track?orderId=123');
 assert.equal(navigation.postLoginDestination('admin'), '/admin');
 assert.equal(navigation.postLoginDestination('admin', '/admin-chat'), '/admin-chat');
 for (const redirect of ['/reset-password?token=private', '/login', '/admin', 'https://evil.test', '//evil.test', '/cart' + String.fromCharCode(92) + 'evil']) assert.equal(navigation.postLoginDestination('user', redirect), '/profile');
});
test('login becomes authenticated only after scoped cart and favourites finish loading', async t => {
 const env = environment(t);
 await env.storage.saveCartStorage([{ dish: { id: 'dish-a', price: 100 }, quantity: 1 }], 'alice');
 await env.storage.saveFavoritesStorage(['dish-a'], 'alice');
 let release; const gate = new Promise(resolve => { release = resolve; });
 const get = env.memory.getItem; env.memory.getItem = async key => { if (key === '@zaykora_cart_alice') await gate; return get(key); };
 const seen = []; env.store.subscribe(() => { const state = env.store.getState(); if (state.auth.isAuthenticated) seen.push([state.cart.items.length, state.favorites.favoriteIds.length]); });
 const pending = login(env); await tick();
 assert.equal(env.store.getState().auth.isAuthenticated, false); assert.equal(env.api.getAuthToken(), null);
 release(); await pending;
 assert.equal(env.store.getState().auth.isAuthenticated, true); assert.ok(seen.every(([cart, favorites]) => cart === 1 && favorites === 1));
});
test('logout and another login clear private memory while preserving each account saved data', async t => {
 const env = environment(t);
 await env.storage.saveFavoritesStorage(['alice-favorite'], 'alice'); await login(env);
 env.store.dispatch(env.auth.logout());
 assert.equal(env.store.getState().favorites.favoriteIds.length, 0); assert.equal(env.store.getState().auth.error, null);
 env.data.set('@zaykora_favorites', JSON.stringify(['legacy-other-user'])); env.data.set('@zaykora_cart', JSON.stringify([{ dish: { id: 'legacy' }, quantity: 1 }]));
 await login(env, 'bob');
 assert.deepEqual(Array.from(env.store.getState().favorites.favoriteIds), []); assert.equal(env.store.getState().cart.items.length, 0);
 await tick(); assert.deepEqual(await env.storage.loadFavoritesStorage('alice'), ['alice-favorite']);
});
test('a pending login cannot restore an account after logout', async t => {
 const env = environment(t); let resolve;
 global.fetch = url => String(url).endsWith('/auth/logout') ? Promise.resolve(reply({success:true})) : new Promise(done => { resolve = done; });
 const pending = env.store.dispatch(env.auth.loginUser({ email: 'alice@example.test', password: 'test' }));
 env.store.dispatch(env.auth.logout()); resolve(reply({ token: token('alice'), user: user() })); await pending;
 assert.equal(env.store.getState().auth.isAuthenticated, false); assert.equal(env.api.getAuthToken(), null); assert.equal(await env.storage.loadAuthSession(), null);
});
test('duplicate login submissions are suppressed while the first attempt is pending', async t => {
 const env = environment(t); let resolve, calls = 0;
 global.fetch = () => { calls++; return new Promise(done => { resolve = done; }); };
 const first = env.store.dispatch(env.auth.loginUser({ email: 'alice@example.test', password: 'test' }));
 const second = await env.store.dispatch(env.auth.loginUser({ email: 'alice@example.test', password: 'test' }));
 assert.equal(second.meta.condition, true); assert.equal(calls, 1);
 resolve(reply({ token: token('alice'), user: user() })); await first;
});
test('checkout draft is private to its account and clearing it leaves other account untouched', async t => {
 const env = environment(t), draft = { address: 'Alice address', phone: '111', notes: '', orderType: 'Delivery', paymentMethod: 'Cash on Delivery' };
 await env.storage.saveCheckoutDraft(draft, 'alice'); assert.equal(await env.storage.loadCheckoutDraft('bob'), null);
 await env.storage.saveCheckoutDraft({ ...draft, address: 'Bob address' }, 'bob'); await env.storage.clearCheckoutDraft('alice');
 assert.equal(await env.storage.loadCheckoutDraft('alice'), null); assert.equal((await env.storage.loadCheckoutDraft('bob')).address, 'Bob address');
});
test('expired persisted JWT is discarded before session restoration', async t => {
 const env = environment(t), expired = 'e30.' + Buffer.from(JSON.stringify({ exp: 1 })).toString('base64url') + '.signature';
 await env.storage.saveAuthSession(expired, user()); await env.store.dispatch(env.auth.initializeSession());
 assert.equal(env.store.getState().auth.initialized, true); assert.equal(env.store.getState().auth.isAuthenticated, false); assert.equal(await env.storage.loadAuthSession(), null);
});
test('401 from private API expires the session, but wrong password verification does not', async t => {
 const env = environment(t); await login(env);
 global.fetch = async () => reply({ message: 'Incorrect password' }, 401);
 await assert.rejects(env.api.api.post('/auth/google/link', { password: 'wrong' })); assert.equal(env.store.getState().auth.isAuthenticated, true);
 await assert.rejects(env.api.api.get('/orders/my-orders')); assert.equal(env.store.getState().auth.isAuthenticated, false);
});
test('late coupon response cannot repopulate the order slice after logout', async t => {
 const env = environment(t); await login(env); const orders = env.modules('store/slices/orderSlice.ts'); let resolve;
 global.fetch = url => String(url).endsWith('/auth/logout') ? Promise.resolve(reply({success:true})) : new Promise(done => { resolve = done; });
 const pending = env.store.dispatch(orders.applyPromoCode({ promoCode: 'SAVE15', subtotal: 1000 })); env.store.dispatch(env.auth.logout());
 resolve(reply({ discount: 150, message: 'Applied' })); await pending;
 assert.equal(env.store.getState().orders.activePromo, null); assert.equal(env.store.getState().orders.promoLoading, false);
});

test('payment return only clears a cart that matches the purchased lines', t => {
 const env = environment(t), { sameCartContents } = env.modules('utils/checkoutCart.ts');
 const purchased = [{ dish: 'dish-a', quantity: 2, selectedVariant: { name: 'Large' }, selectedAddons: [{ name: 'Cheese' }] }];
 assert.equal(sameCartContents([{ ...purchased[0], dish: { _id: 'dish-a' } }], purchased), true);
 assert.equal(sameCartContents([{ ...purchased[0], quantity: 1 }], purchased), false);
 assert.equal(sameCartContents([{ ...purchased[0], selectedVariant: { name: 'Small' } }], purchased), false);
 assert.equal(sameCartContents([{ dish: { id: 'new-dish' }, quantity: 1 }], purchased), false);
});

async function adminLogin(env){global.fetch=async()=>reply({token:token('administrator'),user:user('administrator','admin')});await env.store.dispatch(env.auth.loginUser({email:'admin@example.test',password:'test'}));}
function dashboardReply(url){
 const path=new URL(url).pathname;
 const report={range:new URL(url).searchParams.get('range'),metrics:{totalOrders:12},popularDishes:[]};
 if(path.endsWith('/admin/dashboard'))return reply({results:['orders','dishes','categories','customers','promos','notifications','inquiries','banners','settings','reports'].map(key=>({key,status:200,body:key==='settings'?{data:{restaurantName:'Test kitchen'}}:key==='reports'?report:key==='notifications'?{data:[{id:'notice',isRead:false}],unreadCount:1}:{data:[{id:key,name:'Fixture'}]}}))});
 if(path.endsWith('/analytics/reports'))return reply(report);
 return reply({data:[]});
}
test('admin dashboard hydrates every section using mobile-compatible API responses',async t=>{const env=environment(t);await adminLogin(env);global.fetch=async url=>dashboardReply(url);const admin=env.modules('store/slices/adminSlice.ts');const result=await env.store.dispatch(admin.fetchAdminDashboard());assert.equal(admin.fetchAdminDashboard.fulfilled.match(result),true);const state=env.store.getState().admin;for(const key of ['orders','dishes','categories','customers','promos','notifications','inquiries','banners'])assert.equal(state[key].length,1,key);assert.equal(state.unreadNotificationCount,1);assert.equal(state.error,null);});
test('partial mobile API failure preserves loaded sections and exposes the failure',async t=>{const env=environment(t);await adminLogin(env);const admin=env.modules('store/slices/adminSlice.ts');global.fetch=async url=>dashboardReply(url);await env.store.dispatch(admin.fetchAdminDashboard());global.fetch=async url=>{const body=await dashboardReply(url).json();return reply({results:body.results.map(section=>section.key==='dishes'?{key:'dishes',status:200,body:{data:[]}}:{...section,status:503,body:{message:'Connection interrupted'}})});};await env.store.dispatch(admin.fetchAdminDashboard());const state=env.store.getState().admin;assert.equal(state.orders.length,1);assert.equal(state.customers.length,1);assert.equal(state.dishes.length,0);assert.match(state.error,/Orders.*Connection interrupted/);assert.equal(state.loading,false);});
test('all failed admin requests reject refresh instead of reporting an empty success',async t=>{const env=environment(t);await adminLogin(env);const admin=env.modules('store/slices/adminSlice.ts');global.fetch=async()=>reply({message:'Server unavailable'},503);const result=await env.store.dispatch(admin.fetchAdminDashboard());assert.equal(admin.fetchAdminDashboard.rejected.match(result),true);assert.equal(env.store.getState().admin.lastSyncedAt,null);assert.match(env.store.getState().admin.error,/Server unavailable/);});
test('dashboard polling keeps selected report range and prevents overlapping refreshes',async t=>{const env=environment(t);await adminLogin(env);const admin=env.modules('store/slices/adminSlice.ts');global.fetch=async url=>dashboardReply(url);await env.store.dispatch(admin.fetchOrderReportsThunk('week'));let release;const gate=new Promise(resolve=>{release=resolve;});const paths=[];global.fetch=async url=>{paths.push(String(url));await gate;return dashboardReply(url);};const first=env.store.dispatch(admin.fetchAdminDashboard());const duplicate=await env.store.dispatch(admin.fetchAdminDashboard());assert.equal(duplicate.meta.condition,true);release();await first;assert.ok(paths.some(url=>url.includes('range=week')));assert.equal(env.store.getState().admin.reports.range,'week');});

test('rate-limited responses stop repeated network requests until Retry-After expires',async t=>{const env=environment(t);await adminLogin(env);let now=100000,calls=0;t.mock.method(Date,'now',()=>now);global.fetch=async()=>{calls++;return new Response(JSON.stringify({message:'Slow down',retryAfterSeconds:30}),{status:429,headers:{'Content-Type':'application/json','Retry-After':'30','X-RateLimit-Scope':'general'}});};await assert.rejects(env.api.api.get('/admin/dashboard'),/wait 30 seconds/);await assert.rejects(env.api.api.get('/dishes'),/wait 30 seconds/);assert.equal(calls,1);now+=31000;global.fetch=async()=>{calls++;return reply({data:[]});};await env.api.api.get('/dishes');assert.equal(calls,2);});

test('customized cart lines update and remove independently',t=>{const env=environment(t),cart=env.modules('store/slices/cartSlice.ts'),{cartLineKey}=env.modules('utils/cartLine.ts');const dish={id:'same-dish',price:100};env.store.dispatch(cart.addToCart({dish,selectedVariant:{name:'Small',price:100}}));env.store.dispatch(cart.addToCart({dish,selectedVariant:{name:'Large',price:200}}));const large=env.store.getState().cart.items[1];env.store.dispatch(cart.updateQuantity({lineKey:cartLineKey(large),quantity:3}));assert.deepEqual(env.store.getState().cart.items.map(item=>item.quantity),[1,3]);env.store.dispatch(cart.removeFromCart(cartLineKey(large)));assert.equal(env.store.getState().cart.items.length,1);assert.equal(env.store.getState().cart.items[0].selectedVariant.name,'Small');});
test('session storage migrates a legacy token and removes the old token copy',async t=>{const env=environment(t),jwt=token('alice');const encode=value=>Buffer.from('ZAYKORA_SALT_9921_'+value).toString('base64');env.data.set('@zaykora_sec_auth_token_v2',encode(jwt));env.data.set('@zaykora_sec_auth_user_v2',encode(JSON.stringify(user('alice'))));const session=await env.storage.loadAuthSession();assert.equal(session.token,jwt);assert.equal(env.data.has('@zaykora_sec_auth_token_v2'),false);await env.storage.clearAuthSession();assert.equal(await env.storage.loadAuthSession(),null);});
test('serialized logout cannot restore a saved session after queued writes',async t=>{const env=environment(t);const save=env.storage.saveAuthSession(token('alice'),user('alice'));const clear=env.storage.clearAuthSession();await Promise.all([save,clear]);assert.equal(await env.storage.loadAuthSession(),null);});
test('profile password-token rotation replaces the current token without stuck loading',async t=>{const env=environment(t);await login(env);const next=token('alice')+'-rotated';global.fetch=async()=>reply({user:user('alice'),token:next});await env.store.dispatch(env.auth.updateUserProfile({password:'new-password',currentPassword:'old-password'}));assert.equal(env.store.getState().auth.token,next);assert.equal(env.api.getAuthToken(),next);assert.equal(env.store.getState().admin.loading,false);});

test('successful admin dish mutations immediately update customer catalog and preserve custom prices', t => {
 const env=environment(t), dish={_id:'dish-1',id:'dish-1',name:'Pasta',price:100,category:{_id:'cat-1',id:'cat-1',name:'Pasta'},isAvailable:true};
 env.store.dispatch({type:'admin/createDish/fulfilled',payload:dish});
 assert.equal(env.store.getState().dishes.items[0].price,100);
 env.store.dispatch({type:'admin/updateDish/fulfilled',payload:{...dish,price:150}});
 assert.equal(env.store.getState().dishes.items[0].price,150);
 env.store.dispatch({type:'admin/toggleDishAvailability/fulfilled',payload:{dishId:'dish-1',isAvailable:false}});
 assert.equal(env.store.getState().dishes.items[0].isAvailable,false);
 env.store.dispatch({type:'admin/deleteDish/fulfilled',payload:'dish-1'});
 assert.equal(env.store.getState().dishes.items.length,0);
});

test('admin category edits update category filters and populated dish labels', t => {
 const env=environment(t), category={_id:'cat-1',id:'cat-1',name:'Pasta'};
 env.store.dispatch({type:'admin/createCategory/fulfilled',payload:category});
 env.store.dispatch({type:'admin/createDish/fulfilled',payload:{_id:'dish-1',name:'Pasta',category,price:100}});
 env.store.dispatch({type:'admin/updateCategory/fulfilled',payload:{...category,name:'Italian'}});
 assert.equal(env.store.getState().categories.items[0].name,'Italian');
 assert.equal(env.store.getState().dishes.items[0].category.name,'Italian');
 env.store.dispatch({type:'admin/deleteCategory/fulfilled',payload:'cat-1'});
 assert.equal(env.store.getState().categories.items.length,0);
});

test('empty catalog responses clear old offline cache rather than resurrect deleted products', async t => {
 const env=environment(t);
 await env.api.api.cacheDishes([{_id:'removed'}]);await env.api.api.cacheDishes([]);
 await env.api.api.cacheCategories([{_id:'removed'}]);await env.api.api.cacheCategories([]);
 assert.deepEqual(await env.api.api.getCachedDishes(),[]);
 assert.deepEqual(await env.api.api.getCachedCategories(),[]);
});

test('startup replaces cached role with the backend verified profile', async t => {
 const env=environment(t);const original=user('alice','admin');await env.storage.saveAuthSession(token('alice'),original);
 global.fetch=async()=>reply({user:user('alice','user')});
 await env.store.dispatch(env.auth.initializeSession());
 assert.equal(env.store.getState().auth.isAuthenticated,true);assert.equal(env.store.getState().auth.isAdmin,false);
});

test('offline startup never restores cached admin privileges', async t => {
 const env=environment(t);await env.storage.saveAuthSession(token('alice'),user('alice','admin'));
 global.fetch=async()=>{throw new TypeError('Network request failed');};
 await env.store.dispatch(env.auth.initializeSession());
 assert.equal(env.store.getState().auth.isAuthenticated,false);assert.equal(await env.storage.loadAuthSession(),null);
});

test('offline customer startup retains its local cart without granting admin access', async t => {
 const env=environment(t);await env.storage.saveAuthSession(token('alice'),user('alice'));
 await env.storage.saveCartStorage([{dish:{_id:'dish-1',price:100},quantity:1}],'alice');
 global.fetch=async()=>{throw new TypeError('Network request failed');};
 await env.store.dispatch(env.auth.initializeSession());
 assert.equal(env.store.getState().auth.isAdmin,false);assert.equal(env.store.getState().cart.items.length,1);
});

test('logout wins over a delayed startup profile response and cannot restore private state', async t => {
 const env=environment(t);await env.storage.saveAuthSession(token('alice'),user('alice'));
 let release;global.fetch=()=>new Promise(resolve=>{release=()=>resolve(reply({user:user('alice')}));});
 const task=env.store.dispatch(env.auth.initializeSession());for(let i=0;i<10&&!release;i++)await tick();
 assert.ok(release);env.store.dispatch(env.auth.logout());release();await task;
 assert.equal(env.store.getState().auth.user,null);assert.deepEqual(env.store.getState().cart.items,[]);assert.equal(await env.storage.loadAuthSession(),null);
});

test('private auth-management API 401 expires the session instead of treating it as a public login failure', async t => {
 const env=environment(t);await login(env);global.fetch=async()=>reply({message:'Session expired'},401);
 await assert.rejects(env.api.api.get('/auth/users'));
 assert.equal(env.store.getState().auth.isAuthenticated,false);
});

test('release API URLs require HTTPS and never accept embedded credentials', t => {
 const env=environment(t),{secureApiUrl}=env.modules('utils/apiSecurity.ts');
 assert.equal(secureApiUrl('https://api.example.test/api/',false),'https://api.example.test/api');
 assert.throws(()=>secureApiUrl('http://192.168.1.6:5000/api',false),/HTTPS/);
 assert.throws(()=>secureApiUrl('https://user:password@example.test/api',true),/credentials/);
 assert.equal(secureApiUrl('http://192.168.1.6:5000/api',true),'http://192.168.1.6:5000/api');
});

test('logout clears local state immediately and sends only the previous session token',async t=>{const env=environment(t);await login(env);const previous=env.store.getState().auth.token;let captured;global.fetch=async(url,options)=>{captured={url,options};throw new TypeError('Network request failed');};env.store.dispatch(env.auth.logout());assert.equal(env.store.getState().auth.isAuthenticated,false);assert.equal(env.api.getAuthToken(),null);await tick();assert.ok(String(captured.url).endsWith('/auth/logout'));assert.equal(captured.options.headers.Authorization,'Bearer '+previous);assert.equal(env.store.getState().auth.user,null);});


test('password and Google MFA challenges never create a signed-in session',async t=>{const env=environment(t);global.fetch=async()=>reply({success:true,mfaRequired:true,challengeId:'c'.repeat(64)});await env.store.dispatch(env.auth.loginUser({email:'alice@example.test',password:'fixture'}));assert.equal(env.store.getState().auth.isAuthenticated,false);assert.equal(env.store.getState().auth.pendingMfa,'c'.repeat(64));assert.equal(env.api.getAuthToken(),null);env.store.dispatch(env.auth.cancelMfa());env.modules('services/googleAuth.ts').signInWithGoogle=async()=>'verified-google-fixture';await env.store.dispatch(env.auth.loginWithGoogle());assert.equal(env.store.getState().auth.isAuthenticated,false);assert.equal(env.store.getState().auth.pendingMfa,'c'.repeat(64));});
test('MFA retries retain their challenge and success hydrates only the authenticated account',async t=>{const env=environment(t);await env.storage.saveFavoritesStorage(['private-favourite'],'alice');global.fetch=async()=>reply({mfaRequired:true,challengeId:'d'.repeat(64)});await env.store.dispatch(env.auth.loginUser({email:'alice@example.test',password:'fixture'}));global.fetch=async()=>reply({message:'Invalid code'},400);await env.store.dispatch(env.auth.completeMfaLogin('000000'));assert.equal(env.store.getState().auth.pendingMfa,'d'.repeat(64));assert.equal(env.store.getState().auth.isAuthenticated,false);let sent;global.fetch=async(_url,options)=>{sent=JSON.parse(options.body);return reply({token:token('alice'),user:user('alice')});};await env.store.dispatch(env.auth.completeMfaLogin('123456'));assert.equal(sent.challengeId,'d'.repeat(64));assert.equal(env.store.getState().auth.pendingMfa,null);assert.equal(env.store.getState().auth.isAuthenticated,true);assert.deepEqual(env.store.getState().favorites.favoriteIds,['private-favourite']);});
test('cancel and logout defeat late MFA success without persisting credentials',async t=>{const env=environment(t);global.fetch=async()=>reply({mfaRequired:true,challengeId:'e'.repeat(64)});await env.store.dispatch(env.auth.loginUser({email:'alice@example.test',password:'fixture'}));let release;global.fetch=()=>new Promise(resolve=>{release=()=>resolve(reply({token:token('alice'),user:user('alice')}));});const pending=env.store.dispatch(env.auth.completeMfaLogin('123456'));env.store.dispatch(env.auth.cancelMfa());release();await pending;assert.equal(env.store.getState().auth.isAuthenticated,false);assert.equal(env.api.getAuthToken(),null);assert.equal(await env.storage.loadAuthSession(),null);});
test('security token rotation preserves cart and rejects a different account payload',async t=>{const env=environment(t);await login(env);const cart=env.modules('store/slices/cartSlice.ts');env.store.dispatch(cart.addToCart({dish:{id:'dish-a',name:'Fixture',price:100},quantity:1}));const previous=env.store.getState().cart.items;env.store.dispatch(env.auth.applySecuritySession({token:token('alice')+'new',user:{...user('alice'),mfaEnabled:true}}));assert.equal(env.store.getState().auth.user.mfaEnabled,true);assert.deepEqual(env.store.getState().cart.items,previous);env.store.dispatch(env.auth.applySecuritySession({token:token('bob'),user:user('bob')}));assert.equal(env.store.getState().auth.user.id,'alice');});


test('restaurant settings have no fabricated initial business data and update from the API',async t=>{const env=environment(t),settings=env.modules('store/slices/settingsSlice.ts');assert.equal(env.store.getState().settings.data,null);assert.equal(env.store.getState().admin.settings,null);global.fetch=async()=>reply({data:{restaurantName:'Dynamic Kitchen',tagline:'Backend tagline',deliveryFee:77,minOrderAmount:250,freeDeliveryThreshold:null,maxOrderAmount:4000,deliverySlabs:[],isAcceptingOrders:true}});await env.store.dispatch(settings.fetchRestaurantSettings());assert.equal(env.store.getState().settings.data.restaurantName,'Dynamic Kitchen');assert.equal(env.store.getState().settings.data.deliveryFee,77);});
test('saving admin settings updates customer branding and defeats an older in-flight settings response',async t=>{const env=environment(t),settings=env.modules('store/slices/settingsSlice.ts');let resolve;global.fetch=()=>new Promise(done=>{resolve=done;});const pending=env.store.dispatch(settings.fetchRestaurantSettings());await tick();env.store.dispatch({type:'admin/updateSettings/fulfilled',payload:{restaurantName:'New Kitchen',tagline:'New tagline',deliveryFee:40,minOrderAmount:0,isAcceptingOrders:true,logo:'https://example.test/new-logo.png'}});resolve(reply({data:{restaurantName:'Old Kitchen'}}));await pending;assert.equal(env.store.getState().settings.data.restaurantName,'New Kitchen');assert.equal(env.store.getState().settings.data.logo,'https://example.test/new-logo.png');});
test('offline branding comes only from cached server data and survives customer logout',async t=>{const env=environment(t),settings=env.modules('store/slices/settingsSlice.ts');env.data.set('@zaykora_cache_settings',JSON.stringify({restaurantName:'Cached Kitchen',deliveryFee:88,minOrderAmount:0,isAcceptingOrders:true}));global.fetch=async()=>{throw TypeError('Network request failed');};await env.store.dispatch(settings.fetchRestaurantSettings());assert.equal(env.store.getState().settings.data.restaurantName,'Cached Kitchen');assert.equal(env.store.getState().settings.stale,true);env.store.dispatch(env.auth.logout());assert.equal(env.store.getState().settings.data.restaurantName,'Cached Kitchen');});
test('delivery preview follows supplied backend slabs and never invents a fee while settings are unavailable',t=>{const env=environment(t),{deliveryPreview}=env.modules('utils/deliveryPreview.ts');const config={deliveryFee:200,freeDeliveryThreshold:null,deliverySlabs:[{minAmount:500,maxAmount:1000,fee:120},{minAmount:1500,maxAmount:null,fee:60}]};assert.equal(deliveryPreview(600,null),null);for(const[amount,fee]of [[500,120],[999.99,120],[1000,200],[1499.99,200],[1500,60]])assert.equal(deliveryPreview(amount,config),fee);assert.equal(deliveryPreview(600,config,true),0);assert.equal(deliveryPreview(600,config,false,true),0);assert.equal(deliveryPreview(1600,{...config,freeDeliveryThreshold:1600}),0);});
