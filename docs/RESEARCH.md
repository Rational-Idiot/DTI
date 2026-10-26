# Design thinking research kit and team plan

## Evidence status

The product brief comes from the course team. No parent/teen interviews, observations, surveys or usability studies have been conducted by this implementation. The personas, journeys and hypotheses below are **provisional design artifacts**, not research findings. Replace them with consented evidence before the December review.

## Define

**Problem statement:** Indian teenagers encounter manipulative interfaces, harassment and requests that cross privacy or personal boundaries. Parents want to help, but pervasive access to private conversations can erode trust and create additional harm.

**How might we** notice a concerning digital interaction and help a teen make a safer choice, while giving their parent enough context to offer support without routine transcript access?

## Provisional personas

| Persona | Need hypothesis | Tension to investigate |
|---|---|---|
| Teen, 14, uses games and group chat | Understand pressure quickly in familiar English/Hinglish | Fear that a warning will lead to punishment or device confiscation |
| Teen, 17, growing independence | Control boundaries and discuss concerns on their terms | Age should not become a justification for concealed surveillance |
| Parent with limited technical confidence | Clear next steps without interpreting raw AI scores | May over-trust the alert or demand source messages |

Do not attach invented interview quotes, statistics or participant photographs to these personas.

## Hypothesised journey

1. Family installs and understands the disclosure.
2. Teen and parent choose a shared processing policy.
3. A synthetic screen contains pressure or a boundary concern.
4. Kavach classifies the available signal, explains uncertainty and suggests a safer action.
5. Parent receives a generic summary and a nonjudgmental conversation prompt.
6. Family reviews whether the intervention helped; either person can pause or change settings.

Research whether users understand what leaves the phone, what reaches parents and the limitations of “no signal found”. A correct classifier is not sufficient if the user misunderstands the sharing model.

## Ideation record

| Candidate | Benefit | Reason for current choice |
|---|---|---|
| Full transcript monitoring | Rich context | Rejected as default: high privacy exposure and potential harm |
| Browser-only extension | Easier bounded capture | Useful fallback demo, but does not meet Android-first brief |
| Family safety companion with generic summaries | Balances useful cues and lower parent exposure | Chosen; still needs legal and safeguarding review |
| Fully local multimodal model | Reduces cloud exposure | Deferred due device capability, implementation time and lack of validated models |
| Cloud-only UI without device integration | Fast ML demo | Insufficient for supported background Android capture; native bridge added |

## Interview guide

Start with adults and synthetic scenarios. For minors, obtain institutional approval and appropriate consent/assent before recruitment. Avoid collecting real private messages or asking participants to disclose abuse in a classroom research setting.

Parent prompts:

1. Describe a recent moment when you wanted to help with an online concern. What did you need to understand?
2. What would you do after receiving an uncertain alert?
3. What does this dashboard tell you, and what does it deliberately leave out?
4. What would help you respond calmly rather than ask to see the entire conversation?
5. Which settings should require both people’s approval?

Teen scenario prompts, only through an approved research process:

1. What would you expect this permission to let the app see?
2. Which sample warning feels helpful, annoying or judgmental?
3. What do you think the parent receives after this check?
4. Does the ability to pause feel clear and usable?
5. What could go wrong if a parent receives every uncertain concern?

## Usability tasks and measures

| Task | Measure | Proposed success criterion, not measured result |
|---|---|---|
| Explain who sees source content | Teach-back correctness | At least 4/5 adult test participants distinguish provider from parent |
| Pair two sessions | Completion and time | Complete with at most one hint |
| Change a cloud setting | Understand approval reset | Explain why both approvals became pending |
| Interpret uncertain alert | Response choice | Avoid treating a flag as proof of harm |
| Pause and revoke | Discoverability | Find control without facilitator guidance |
| Run and explain Hinglish sample | Task completion | Identify the safer next step without relying on classifier confidence |

Record observations and errors, not just preference ratings. A small convenience sample is formative, not representative evidence.

## Team of ten: one-week work allocation

| Owner | Deliverable | Independent work suitable for beginners |
|---|---|---|
| 1: experienced developer | Integrate, fix, build and verify Android | Own code reviews and release checklist |
| 2: research lead | Interview protocol and institutional approval check | Coordinate adult recruitment and notes |
| 3: synthesis | Evidence-based personas and journey | Separate observed evidence from hypotheses |
| 4: interaction design | Review warning text and family flow | Document five usability improvements |
| 5: dataset | Add labelled benign lookalikes and language examples | Keep source, label rationale and split provenance |
| 6: evaluation | Run reproducible metrics and inspect errors | Do not edit the frozen holdout to improve scores |
| 7: Android QA | Test on available phones | Capture API/device, steps and observed limits |
| 8: privacy/source review | Verify primary-source matrix | Do not claim compliance or exemptions without support |
| 9: report | Edit report and evidence appendices | Keep implementation status accurate |
| 10: presentation/demo | Rehearse, record and package submission | Prepare fallback browser demo and timing |

Suggested sequence: day 1 scope and evidence plan; days 2–3 UI/demo and dataset; day 4 paired flow and Android checks; day 5 usability and error analysis; day 6 report and presentation; day 7 rehearsal and freeze. Adjust to actual submission date. For December, prioritise independently sourced evaluation, safeguarding and real-device evidence over extra features.
