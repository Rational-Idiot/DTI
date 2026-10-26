import {readFile,writeFile} from 'node:fs/promises';
import {baseline} from '../web/safety.js';
import {predict,localAnalyze} from '../web/classifier.js';
const dataset=JSON.parse(await readFile(new URL('./dataset.json',import.meta.url),'utf8'));
const test=dataset.filter(x=>x.split==='test');const classes=[...new Set(dataset.map(x=>x.label))];
function evaluate(fn){
 const matrix=Object.fromEntries(classes.map(c=>[c,Object.fromEntries(classes.map(d=>[d,0]))]));
 const mistakes=[];let correct=0;
 for(const row of test){const p=fn(row.text).category;matrix[row.label][p]++;if(p===row.label)correct++;else mistakes.push({text:row.text,expected:row.label,predicted:p});}
 const perClass=Object.fromEntries(classes.map(c=>{const tp=matrix[c][c],fp=classes.reduce((s,d)=>s+(d===c?0:matrix[d][c]),0),fn=classes.reduce((s,d)=>s+(d===c?0:matrix[c][d]),0);const precision=tp/(tp+fp)||0,recall=tp/(tp+fn)||0;return[c,{precision,recall,f1:2*precision*recall/(precision+recall)||0}];}));
 return {samples:test.length,accuracy:correct/test.length,macroF1:Object.values(perClass).reduce((s,c)=>s+c.f1,0)/classes.length,perClass,confusionMatrix:matrix,mistakes};
}
const result={notice:'Small team-authored synthetic holdout. Not representative validation. Similar linguistic patterns occur across splits; no real-world or child-safety performance claim is justified.',rules:evaluate(baseline),naiveBayes:evaluate(predict),hybrid:evaluate(localAnalyze)};
await writeFile(new URL('./evaluation.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
