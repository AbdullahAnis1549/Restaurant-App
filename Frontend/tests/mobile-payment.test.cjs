/* global __dirname */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
function setup(overrides={}) {
 const calls=[];let token='alice',removed=0;
 const sdk={initStripe:async()=>{},initPaymentSheet:async()=>({}),presentPaymentSheet:async()=>({}),handleURLCallback:async()=>true,...overrides};
 const api={getAuthToken:()=>token,api:{post:async(endpoint)=>{calls.push(endpoint);return {data:endpoint.endsWith('/payment-sheet')?{paid:false,orderId:'order',publishableKey:'pk_test_fixture',clientSecret:'test-secret',paymentIntentId:'pi_demo'}:{success:true}};}}};
 const file=path.join(__dirname,'../src/services/mobilePayment.native.ts');
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const module={exports:{}};const localRequire=name=>{if(name==='react-native')return {Linking:{addEventListener:()=>({remove(){removed++;}})}};if(name==='./api')return api;if(name==='@stripe/stripe-react-native')return sdk;throw new Error(name);};
 vm.runInThisContext('(function(exports,require,module){'+code+'\n})')(module.exports,localRequire,module);
 return {service:module.exports,calls,changeSession:()=>{token='bob';},removed:()=>removed};
}
test('native success verifies on backend before returning paid',async()=>{const env=setup();const result=await env.service.payForOrder('order');assert.equal(result.paid,true);assert.deepEqual(env.calls,['/payment/payment-sheet','/payment/confirm-payment-sheet']);assert.equal(env.removed(),1);});
test('cancel and card failure never call paid confirmation',async()=>{for(const code of ['Canceled','Failed']){const env=setup({presentPaymentSheet:async()=>({error:{code,message:'Card failed'}})});if(code==='Canceled')assert.equal((await env.service.payForOrder('order')).cancelled,true);else await assert.rejects(env.service.payForOrder('order'),/Card failed/);assert.deepEqual(env.calls,['/payment/payment-sheet']);assert.equal(env.removed(),1);}});
test('logout during sheet prevents confirming against the next account',async()=>{let env;env=setup({presentPaymentSheet:async()=>{env.changeSession();return {};}});await assert.rejects(env.service.payForOrder('order'),/session changed/);assert.deepEqual(env.calls,['/payment/payment-sheet']);});
test('duplicate attempts cannot open two payment sheets',async()=>{let release,entered;const opened=new Promise(resolve=>{entered=resolve;});const env=setup({presentPaymentSheet:()=>{entered();return new Promise(resolve=>{release=resolve;});}});const first=env.service.payForOrder('order');await opened;await assert.rejects(env.service.payForOrder('order'),/already open/);release({error:{code:'Canceled'}});await first;assert.equal(env.calls.length,1);});


test('payment merchant branding comes from supplied backend settings and is not copied into billing details',async()=>{let options;const env=setup({initPaymentSheet:async value=>{options=value;return{};}});await env.service.payForOrder('order',{name:'Guest',merchantDisplayName:'Dynamic Kitchen'});assert.equal(options.merchantDisplayName,'Dynamic Kitchen');assert.equal(options.defaultBillingDetails.merchantDisplayName,undefined);});
