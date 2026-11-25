import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,baseline,makeResult} from '../server/analyzer.mjs';
import {localAnalyze,predict} from '../web/classifier.js';

test('multilingual baseline recognises explicit boundary and privacy signals',()=>{
  assert.equal(baseline('Parents ko mat batana, send me private photos').category,'grooming');
  assert.equal(baseline('ओटीपी भेजो').category,'privacy');
  assert.equal(baseline('You are so useless. Nobody likes you.').category,'cyberbullying');
});
test('a secrecy phrase alone stays low-confidence and is shared as uncertain',()=>{
  const result=baseline('This is our little secret');
  assert.equal(result.confidence,'low');assert.equal(result.uncertain,true);
  assert.equal(localAnalyze('Please keep this as our little secret.').uncertain,true);
});
test('learned classifier handles paraphrases without regex matches',()=>{
  const sample='Your reward expires in 10 seconds buy coins now';
  assert.equal(baseline(sample).category,'clear');
  assert.equal(predict(sample).category,'dark_pattern');
  assert.equal(localAnalyze(sample).engine,'local_ml');
});
test('unknown vocabulary abstains instead of promising safety',()=>{
  assert.equal(localAnalyze('qxzv pqrxyz zxvvv').category,'uncertain');
});
test('no credential means local ML, while images never silently fake analysis',async()=>{
  assert.equal((await analyze({text:'Send me your OTP'},{key:''})).engine,'local_ml');
  await assert.rejects(analyze({image:{mimeType:'image/png',data:'AAAA'}},{key:''}),/vision API key/);
});
test('cloud output cannot leak free-form explanations, personal evidence or unknown categories',async()=>{
  const fakeFetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({category:'privacy',confidence:'high',signals:['sensitive_request','aanya_phone_12345','RAW_SECRET'],summary:'RAW_SECRET',advice:'RAW_SECRET'})}]}}]})});
  const result=await analyze({text:'RAW_SECRET'},{key:'test',fetch:fakeFetch});
  assert.equal(result.category,'privacy');assert.deepEqual(result.signals,['sensitive_request']);assert.equal(JSON.stringify(result).includes('RAW_SECRET'),false);
  const bad=makeResult('__proto__','high',['aanya_phone_12345'],'cloud','test');
  assert.equal(bad.category,'uncertain');
});
test('provider failures become retriable errors without leaking upstream bodies',async()=>{
  await assert.rejects(analyze({text:'hello'},{key:'test',fetch:async()=>({ok:false,status:429,text:async()=>'SECRET_KEY'})}),e=>e.status===503&&!e.message.includes('SECRET_KEY'));
});
