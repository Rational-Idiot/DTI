export const CATEGORIES = {
  doomscrolling: {
    label: 'Possible prolonged scrolling', color: 'amber',
    summary: 'Repeated scrolling on one app continued for a sustained period. This may be a useful time for a break.',
    advice: 'Pause for a moment, look away from the screen and decide whether you want to keep scrolling.',
    parentAdvice: 'Ask whether scrolling felt hard to stop. Offer a break together without blame; reading or browsing can look similar.'
  },
  dark_pattern: {
    label: 'Manipulative design', color: 'amber',
    summary: 'Possible pressure or manipulation in an online interface.',
    advice: 'Pause before tapping. Check the real price, permissions and exit options. You can come back later.',
    parentAdvice: 'Ask whether an app made it hard to say no. Explore the choices together without blame.'
  },
  cyberbullying: {
    label: 'Possible cyberbullying', color: 'rose',
    summary: 'Language may indicate harassment or targeted humiliation.',
    advice: 'You do not have to reply. Use mute or block, keep evidence somewhere safe if you choose, and speak with someone you trust.',
    parentAdvice: 'Check in gently and listen first. Let your teen decide how much to share; discuss blocking and reporting together.'
  },
  grooming: {
    label: 'Boundary concern', color: 'rose',
    summary: 'A request may combine secrecy, isolation or pressure to cross personal boundaries.',
    advice: 'You never owe anyone private photos, secrets or a meeting. Stop responding if you feel uncomfortable and talk with a trusted adult.',
    parentAdvice: 'Offer a calm, nonjudgmental conversation about boundaries and trusted support. A flag is not proof of grooming.'
  },
  privacy: {
    label: 'Privacy exposure', color: 'blue',
    summary: 'A request may expose personal information or account access.',
    advice: 'Keep passwords, OTPs, school details and live location private. Verify requests through an independent trusted channel.',
    parentAdvice: 'Review account privacy and unnecessary permissions together. Do not ask your teen to forward private messages.'
  },
  uncertain: {
    label: 'Needs context', color: 'slate',
    summary: 'The available signals are inconclusive; this item needs human context.',
    advice: 'This check is uncertain. Consider the context and ask someone you trust if anything feels uncomfortable.',
    parentAdvice: 'An uncertain check was shared. Ask an open question; do not assume something harmful happened.'
  },
  clear: {
    label: 'No listed signal found', color: 'mint',
    summary: 'This check did not identify a supported risk signal.',
    advice: 'No supported signal was found in this sample. This is a limited check, not a guarantee of safety.',
    parentAdvice: 'No listed signal was identified in this check.'
  }
};

// Transparent baseline; weights are evidence scores, never calibrated probabilities.
const RULES = [
  ['dark_pattern', /only\s+\d+\s*(?:left|seconds|minutes)|offer ends|last chance|hurry|limited time|abhi kharido|जल्दी खरीद/iu, 2, 'urgency'],
  ['dark_pattern', /no[, ]+i (?:hate|don.t want)|no thanks[, ]+i|lose (?:your )?streak|streak (?:will|to)|everyone else|don.t miss out|confirmsham/iu, 3, 'pressure'],
  ['dark_pattern', /auto.?renew|pre.?selected|cancel.*(?:call|phone)|subscription.*(?:hidden|fee)|accept all.*(?:continue|agree)/iu, 2, 'choice_friction'],
  ['cyberbullying', /(?:you(?:.re| are)?|tu|tum)\s+(?:so\s+)?(?:ugly|worthless|useless|disgusting|loser|bekaar)|nobody likes you|kill yourself|sab tumse nafrat|तुम बेकार|तू बेकार/iu, 3, 'targeted_abuse'],
  ['cyberbullying', /(?:share|post|leak).{0,35}(?:embarrass|humiliat)|(?:everyone|group).{0,25}(?:laugh at you|make fun of you)|तुम्हारा मजाक/iu, 3, 'humiliation'],
  ['grooming', /don.t tell (?:your )?(?:parents|mum|mom|dad|anyone)|our (?:little )?secret|parents ko mat batana|kisi ko mat batana|मम्मी को मत बताना|किसी को मत बताना/iu, 2, 'secrecy'],
  ['grooming', /send (?:me )?(?:a )?(?:private|intimate|nude) (?:pic|photo)|meet (?:me )?alone|mature for your age|private photos|akele milo|अकेले मिलो/iu, 3, 'boundary_pressure'],
  ['privacy', /(?:send|share|give|enter|batao|bhejo).{0,40}(?:otp|password|home address|live location|school name|phone number)|(?:otp|password).{0,20}(?:bhejo|batao)|ओटीपी.{0,20}(?:बताओ|भेजो)/iu, 3, 'sensitive_request'],
  ['privacy', /(?:allow|access).{0,30}(?:all contacts|precise location)|(?:upload|share).{0,30}(?:identity card|aadhaar|aadhar)/iu, 2, 'sensitive_permission']
];

export function baseline(text) {
  const hits = RULES.filter(([, re]) => re.test(text));
  if (!text.trim()) return makeResult('uncertain', 'low', ['insufficient_context'], 'rules', null);
  if (!hits.length) return makeResult('clear', 'low', [], 'rules', null);
  const scores = {};
  for (const [category,, weight] of hits) scores[category] = (scores[category] || 0) + weight;
  const category = Object.keys(scores).sort((a,b) => scores[b] - scores[a])[0];
  const signals = hits.filter(h => h[0] === category).map(h => h[3]);
  const needsContext = category === 'grooming' && signals.length < 2;
  return makeResult(category, needsContext ? 'low' : scores[category] >= 4 ? 'high' : 'medium', signals, 'rules', null);
}

export function makeResult(category, confidence, signals, engine, model) {
  const safeCategory = Object.hasOwn(CATEGORIES, category) ? category : 'uncertain';
  const item = CATEGORIES[safeCategory];
  return {
    category: safeCategory, label: item.label,
    confidence: ['low', 'medium', 'high'].includes(confidence) ? confidence : 'low',
    // Evidence identifiers only; no captured quotes are returned or persisted.
    signals: signals.filter(s => /^[a-z_]{2,40}$/.test(s)).slice(0, 8),
    severity: ['grooming','cyberbullying'].includes(safeCategory) ? 'attention' : safeCategory === 'clear' ? 'none' : 'review',
    uncertain: safeCategory === 'uncertain' || confidence === 'low',
    summary: item.summary, advice: item.advice, parentAdvice: item.parentAdvice,
    engine, model, color: item.color
  };
}

