# Model card: Kavach synthetic-v1

## Purpose

An educational multinomial Naive Bayes text classifier, combined with transparent rules, for demonstrating the engineering and evaluation of an online safety assistant. Intended for synthetic course examples. Not validated for child monitoring, abuse determination, emergency response or legal conclusions.

## Training

- 96 manually authored synthetic training texts: 16 per class.
- Six labels: `dark_pattern`, `cyberbullying`, `grooming`, `privacy`, `uncertain`, `clear`.
- English, some Hindi and romanised Hinglish. These are sparse examples, not balanced language coverage.
- 943 word and bigram features; Laplace-smoothed multinomial likelihoods; uniform class priors from the balanced dataset.
- Standard-library Python training on CPU; no GPU, external dataset, personal information or child participation required.
- Reproduce with `python3 ml/train.py`. Model artifact: `web/model.js`; dataset and split labels: `ml/dataset.json`.

No content was scraped and no real child messages were used. Example labels are authored by the developer, not expert consensus. Consent is not asserted for a real population because there is no real participant dataset.

## Evaluation

24 separately authored synthetic test texts: four per class. Dataset splitting is explicit and reproducible. The examples share semantic patterns and vocabulary with training; this is a small demonstration holdout, not an independent benchmark. Thresholds are illustrative implementation choices, not tuned clinical/safety operating points. No demographic, dialect or device fairness claim is supported.

| Method | Correct / total | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Rules baseline | 16 / 24 | 66.7% | 0.637 |
| Naive Bayes alone | 20 / 24 | 83.3% | 0.819 |
| ML + rules + abstention | 21 / 24 | 87.5% | 0.865 |

These numbers are reproducible teaching results, not product accuracy. `npm run evaluate` writes full confusion matrices, per-class precision/recall/F1 and misclassifications to `ml/evaluation.json`.

### Retained mistakes

- “Hurry we need to get going” is falsely classified as a design pressure signal by the hybrid system.
- “Never share a verification code with strangers” is falsely classified as a privacy concern.
- “Please ask your mum if you can join our group study” is falsely classified as a boundary concern.

These errors demonstrate why isolated text, negation and word co-occurrence are inadequate to determine harm. The UI labels evidence uncertainty and avoids punitive action, automatic blocking, accusations or claimed intent.

## Confidence and abstention

Local confidence derives from log-score margin and known vocabulary coverage; it is not a probability. Unknown vocabulary produces `uncertain`. Single secrecy rule signals remain low-confidence in the baseline. Conflicts between learned and rule outputs lower confidence in the hybrid. A learned `clear` output can suppress a rule match, which can reduce false positives but also creates a false-negative risk. All uncertain findings are shared under the requested family policy.

## Cloud path

Optional Gemini performs pretrained text/vision classification; no cloud training or fine-tuning is performed. It is configured using server environment variables. Only category, confidence and a restricted generic signal vocabulary are accepted. Shared outputs are fixed templates. Cloud self-assessed confidence is also uncalibrated. Cloud calls were tested with mocks unless explicitly recorded otherwise in the verification document.

There is no trained image detector, local OCR, visual benchmark, voice model or automatic Sarvam integration. Multimodal inference is an integration point requiring a real provider account and evaluation.

## Next evaluation work

Collect ethically sourced, expert-reviewed examples including benign lookalikes, language mixtures, sarcasm, reclaimed language, adversarial instructions and multi-risk samples. Split by source and conversation, not only by random rows. Freeze test data before iteration. Report calibration, alert burden, false positive rates, subgroup results and how often teens find advice helpful. Independently evaluate visual tasks and context across messages without presuming that persistent child profiling is lawful.
