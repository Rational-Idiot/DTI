import {MODEL} from './model.js';
import {baseline, makeResult} from './safety.js';
const vocabulary = new Set(MODEL.vocabulary);
export function predict(text) {
  const words = text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+/g) || [];
  const tokens = [...words,...words.slice(1).map((w,i)=>words[i]+'_'+w)].filter(t=>vocabulary.has(t));
  if (tokens.length < 2) return {category:'uncertain',margin:0,coverage:0};
  const scores=MODEL.classes.map(c=>({category:c,score:MODEL.logPrior[c]+tokens.reduce((s,t)=>s+MODEL.logLikelihood[c][t],0)})).sort((a,b)=>b.score-a.score);
  return {category:scores[0].category,margin:scores[0].score-scores[1].score,coverage:tokens.length/Math.max(1,words.length*2-1)};
}
export function localAnalyze(text) {
  const prediction=predict(text);const rules=baseline(text);
  // Do not present uncalibrated likelihoods as probabilities. Abstain on poor coverage.
  let category=prediction.category;
  let confidence=prediction.margin>4?'high':prediction.margin>1.4?'medium':'low';
  if(prediction.coverage<.2||prediction.margin<.7){category='uncertain';confidence='low';}
  // A learned clear prediction can suppress a keyword false alarm in educational/negated text.
  if(category!=='clear'&&rules.category!=='clear'&&rules.category!=='uncertain'){
    if(category!==rules.category)confidence='low';
    category=rules.category;
  }
  if(category==='grooming'&&rules.category==='grooming'&&rules.confidence==='low')confidence='low';
  return makeResult(category,confidence,[], 'local_ml', MODEL.version);
}
