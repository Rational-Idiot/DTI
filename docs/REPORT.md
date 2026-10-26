---
title: "Kavach: A Privacy-Conscious Online Safety Companion"
subtitle: "Design Thinking and Innovation — Academic Prototype"
author: "Course project team — add names and roll numbers"
date: "16 November 2026"
---

# Executive overview

Kavach is an India-first academic prototype for teenage online safety. It brings together a parent space, a teen space, a shared agreement, explainable safety summaries and short learning interventions. The prototype addresses manipulative design cues, possible cyberbullying, boundary concerns associated with grooming and requests that expose private information.

The central design choice is to share general safety indicators rather than private conversations. Supported Android screen content can be processed through a native accessibility service and a backend classifier; the parent dashboard receives fixed generic summaries. A bundled responsive interface also provides a reliable synthetic browser demonstration.

The system includes a CPU-trained Naive Bayes classifier, transparent rules and optional pretrained cloud text/image inference. On a small separately authored synthetic test set, the hybrid classified 21 of 24 examples correctly. This is a teaching result, not a claim of real-world child-safety accuracy. The report preserves false positives and unresolved privacy, legal and platform issues.

# 1. Problem and context

Teenagers use online spaces for learning, friendships, entertainment and identity development. Safety tools must account for both potential harm and the value of privacy and autonomy. A tool that reports everything a teen says may reduce trust and create further risks, even when its intended purpose is protection.

The course brief prioritises dark patterns, cyberbullying, grooming/privacy leakage, mixed English/Hindi/Hinglish usage, Android capture, useful parental alerts and offline resilience. The first version targets ages 13–17 in India. Children below eleven are a later research and design extension rather than an implemented audience.

India is not treated merely as a language setting. The DPDP framework contains specific child-data safeguards and restrictions on tracking and behavioural monitoring, subject to prescribed exceptions. The CCPA dark-pattern guidelines provide a useful taxonomy for manipulative interface concerns. Neither framework justifies claiming that parental permission makes every form of monitoring lawful. Sources and applicability questions are recorded in the privacy appendix.

# 2. Design thinking approach

## 2.1 Empathise

At this stage, the implementation is based on the team's brief and explicit assumptions. No interviews or field studies have been performed by the implementation. Provisional personas represent a younger teen seeking help without punishment, an older teen seeking increasing autonomy and a parent needing understandable support.

These personas are hypotheses. The research kit provides parent interview prompts, approved teen scenario prompts and usability tasks. The team should replace hypotheses with observed evidence before the December review. No invented quotes, participant counts or research statistics should appear in the submission.

## 2.2 Define

The working problem statement is: how might we help Indian teenagers recognise unsafe or manipulative digital interactions and obtain support while avoiding routine disclosure of their private conversations to parents?

The design is evaluated against five needs: useful safety cues, understandable uncertainty, proportionate sharing, mutual participation and practical operation on ordinary Android devices.

## 2.3 Ideate

Alternatives included full transcript monitoring, a browser extension, a fully local multimodal system and a cloud-only demonstration. Full transcript access was rejected as the default because of privacy and safeguarding risks. A browser-only approach was insufficient for the Android-first brief. Full local vision processing was deferred because of time, device and validation constraints.

The selected approach combines native Android capture with a shared responsive interface and a small backend. This allows meaningful implementation within one week while retaining a dependable synthetic demonstration if device permissions or network connectivity fail.

## 2.4 Prototype

The interface includes Overview, Safety activity, Safety lab, Family agreement, Learn together and Settings. Parent and teen perspectives explain the same event differently: parents receive a calm conversation prompt, while teens receive a practical next step.

The academic demonstration is always identified as synthetic. A connected session is a separate mode with no seeded real activity. Screenshots of the implementation are included in the deliverable presentation and repository documentation.

## 2.5 Test

Automated tests verify core technical boundaries, while a formative research plan tests whether humans understand those boundaries. Browser automation covers route rendering, desktop/mobile layout, a Hinglish example, consent reset and the learning quiz. Physical Android testing remains separately recorded; browser verification cannot demonstrate device capture.

# 3. Product requirements and implementation

| Requirement | Implementation | Limit |
|---|---|---|
| Parents and teenagers are both users | Paired role-specific sessions and perspectives | No verified guardian identity |
| Age-sensitive boundaries | 13–15 and 16–17 guidance; same minimal sharing protection | No below-eleven experience; no age verification |
| Supported concern detection | Text classifier, rules and optional multimodal provider | Single-label classification; no proof of intent |
| Background Android analysis | Native active-window accessibility service | Some UIs/screens unavailable; not all-app coverage |
| Privacy-preserving parental alerts | Fixed classifications and guidance; no source content stored | Category/time still convey information |
| Uncertain concerns shared | Explicit uncertainty and shared events | May create alert burden or unsafe disclosures |
| Offline resilience | Encrypted bounded native queue and retry IDs | Device verification pending; cached consent has a 24-hour lease |
| Practical demonstration | Local browser ML and synthetic samples | Browser does not inspect other apps |
| Image recognition | Optional cloud multimodal input | Needs credentials, consent and independent validation |

# 4. System architecture

Kavach has three layers: the interface, native Android capabilities and the backend. The browser and Android share the same HTML, CSS and JavaScript assets. The Android WebView exposes a narrow bridge only to trusted bundled content, with external navigation and file access restricted.

The native service samples exposed text from supported active screens after a valid shared agreement. It skips password nodes and a selected set of sensitive packages. Optional screenshots require shared cloud and image permission and respect Android's secure-window restrictions. Package exclusions are heuristic and must not be described as comprehensive privacy redaction.

Pending content is encrypted using AES-GCM and a non-exportable Android Keystore key. The queue retains at most 25 entries (and an 8 MB content budget) for up to 24 hours. The service revalidates server consent before upload. Policy revisions, revocation and invalid sessions trigger queue clearing on sync. Offline capture cannot observe remote withdrawal immediately; the bounded cached-consent lease is an explicit tradeoff.

The Node backend handles family pairing, role checks, versioned approvals, inference and summary persistence. SQLite stores hashed session tokens and generic safety events. Raw text and images are not written to the application database or logs. With cloud enabled, the external provider still receives the source content and has its own handling terms.

Each upload uses a stable request ID. A uniqueness constraint prevents duplicate shared events when an offline request is retried. Shared summaries expire after seven days. Parent dashboards poll while open; there is no guaranteed remote push or emergency notification service.

# 5. Machine learning methodology

## 5.1 Dataset

The team-authored synthetic dataset has 96 training examples and 24 separately authored held-out examples. The six balanced training classes are manipulative design, cyberbullying, grooming-related boundary concern, privacy exposure, uncertainty and no listed signal. Some English, Hindi and romanised Hinglish are represented, but there is no balanced regional-language coverage.

The examples do not contain real child data. Labels are developer-authored rather than expert adjudicated. Similar semantic patterns occur across splits, so this evaluation should be presented as a reproducible demonstration rather than a generalisation benchmark.

## 5.2 Model and fusion

The local model uses lowercased unigrams and bigrams with a vocabulary of 943 features. Multinomial Naive Bayes applies Laplace smoothing and class priors. Training uses standard-library Python on CPU, without GPU access or a paid service.

Inference computes class log scores and evaluates the top-two margin and vocabulary coverage. Poorly supported input can produce an uncertain result. A transparent regex baseline contributes specific evidence for selected pressure, harassment, secrecy and sensitive-request patterns. Fusion lowers confidence when learned and rule outputs conflict. The architecture retains separate baseline evaluation so the ML contribution can be inspected.

Confidence is ordinal evidence strength rather than a calibrated probability. No raw score is marketed as the chance that grooming or abuse is occurring. Fixed generic guidance separates classification from accusations or punitive action.

## 5.3 Image and cloud path

The optional cloud adapter submits text and/or a synthetic screen image to a configured pretrained multimodal provider. Source content is treated as untrusted data. Only enumerated category/confidence output and generic allowlisted signal tags are accepted; shared events discard the tags and use fixed text templates.

This version does not train a visual model, provide local OCR, use audio or automatically consume Sarvam credits. Image inference requires a configured server-side key and independent verification. Mocked provider responses test parsing and leakage boundaries, not real-world cloud model quality.

# 6. Results

| Method | Correct / 24 | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Transparent rules | 16 | 66.7% | 0.637 |
| Naive Bayes alone | 20 | 83.3% | 0.819 |
| Hybrid with abstention | 21 | 87.5% | 0.865 |

The sample size is small and manually authored. These figures do not establish clinical, legal, operational or population-level effectiveness. Per-class metrics and confusion matrices are saved with the evaluation output.

Three hybrid mistakes are retained: an ordinary request to hurry is classified as design pressure; a warning never to share a verification code is classified as privacy exposure; and a benign request to ask a parent about group study is classified as a boundary concern. These failures illustrate poor contextual understanding, negation sensitivity and sparse training coverage.

Eight automated analysis/API tests passed. The paired-family test covers auth, roles, partial consent rejection, policy revision, pause, deduplication, deletion and absence of a private marker from the parent response and SQLite/WAL. Firefox checks passed across six routes and phone/desktop layouts, including learned Hinglish analysis, dual approvals and a lesson quiz. Two isolated browser profiles also verified live pairing, separate approvals, teen inference, a private parent summary and family deletion.

Android compilation and device checks are not inferred from these results. The initial machine lacked the Android SDK. Package-managed installation required local sudo authentication that was unavailable during this build session. The native source, Arch package list and build script are provided; physical-device acceptance is a required follow-up before claiming a functioning installed monitoring pilot.

# 7. Privacy, safeguarding and regulations

Kavach implements visible protection rather than hidden surveillance. The requested sharing policy sends all supported concerns, including uncertain ones, to parents in a minimal form. That policy remains ethically difficult if the parent is unsafe. Generic summaries reduce exposure but do not solve every safeguarding problem.

Mutual acknowledgements, role pairing and pause controls demonstrate a design pattern. They do not verify guardianship, establish legal consent or prove that the product meets an exception to child behavioural-monitoring restrictions. The DPDP Act and 2025 Rules have phased commencement and purpose-specific conditions that require qualified assessment for the precise deployment.

The CCPA dark-pattern guidelines inform a subset of detection examples. The prototype identifies possible cues rather than determining that an interface violates the law. A visible countdown, for instance, cannot alone demonstrate that scarcity is false.

Before any real child-data study, the project needs institutional ethics review, an applicable legal basis, guardian verification, age-appropriate participation, unsafe-parent safeguards, provider arrangements, security assessment and expert-reviewed evaluation. These are open requirements, not implied features.

# 8. Practical value and novelty

The prototype's contribution is the integration of interpretable safety cues, privacy-filtered parental summaries, mutual processing settings, mixed-language examples and learning interventions. Its novelty is a course-level design combination; no patent or research-first claim is made.

For teenagers, the intended value is a clear next step and increased ability to recognise pressure. For parents, it is an understandable invitation to talk without routine transcript access. Whether this improves trust or outcomes must be evaluated with appropriate research rather than assumed from the interface.

# 9. Delivery and future work

The first-week submission includes runnable source, a synthetic working browser demo, native Android source, trained model artifacts, reproducible evaluation, API tests, screenshots, a report and presentation. The December review should add physical-device evidence, approved user research and independently authored test data.

Priority improvements are negation/context handling, alert-burden evaluation, improved language coverage, asynchronous and verifiable consent handling, safer recipient alternatives, production authentication and provider-specific privacy controls. Extending to younger children requires new developmental research and interface design, not merely changing an age selector.

# References

1. MeitY. [Digital Personal Data Protection Act, 2023](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf).
2. MeitY. [Digital Personal Data Protection Rules, 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf).
3. Government of India. [Explanation of the DPDP framework and child safeguards](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2202901&lang=2&reg=3).
4. CCPA. [Guidelines for Prevention and Regulation of Dark Patterns, 2023](https://egazette.gov.in/WriteReadData/2023/250339.pdf).
5. Government of India. [Explanation of thirteen specified dark patterns](https://www.pib.gov.in/PressReleasePage.aspx?PRID=1983994&lang=2&reg=48).
6. Android Developers. [AccessibilityService API](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService).
7. Android Developers. [Android Gradle Plugin 8.9 requirements](https://developer.android.com/build/releases/agp-8-9-0-release-notes).
8. Google AI for Developers. [Gemini generateContent reference](https://ai.google.dev/api/generate-content).
9. Mozilla. [Create a WebDriver BiDi connection](https://developer.mozilla.org/en-US/docs/Web/WebDriver/How_to/Create_BiDi_connection).

# Submission fields to complete

Institution, course code, instructor, team member names/roll numbers, actual submission date, actual participant evidence if ethically collected, physical-device results, cloud model version if used, and build/APK verification details.
