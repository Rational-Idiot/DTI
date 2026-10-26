"""Generate the course PPTX, editable report and source archive.
Uses an existing python-pptx installation plus package-managed pandoc.
Example: python3 scripts/create-deliverables.py
"""
from pathlib import Path
import json
import shutil
import subprocess
import zipfile
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'deliverables'
OUT.mkdir(exist_ok=True)
GREEN = '173E35'
LIME = 'D6EFAA'
INK = '203832'
MUTED = '75816F'
BG = 'F5F6F1'
WHITE = 'FFFFFF'

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)

def rect(slide, x, y, w, h, color, radius=False):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid(); shape.fill.fore_color.rgb = RGBColor.from_string(color)
    shape.line.fill.background()
    return shape

def text(slide, value, x, y, w, h, size=20, color=INK, bold=False):
    tf = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    tf.word_wrap = True
    for i, line in enumerate(value.split('\n')):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = line; p.font.name = 'Aptos'; p.font.size = Pt(size); p.font.bold = bold
        p.font.color.rgb = RGBColor.from_string(color); p.space_after = Pt(13)
    return tf

def slide(title, subtitle='', dark=False):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.background.fill.solid();s.background.fill.fore_color.rgb=RGBColor.from_string(GREEN if dark else BG)
    text(s, 'KAVACH  /  DESIGN THINKING & INNOVATION', .6, .34, 11, .3, 10, LIME if dark else MUTED, True)
    text(s, title, .65, .95, 12, 1.15, 31, WHITE if dark else INK, True)
    if subtitle:text(s, subtitle, .68, 2.02, 11.7, .65, 15, 'C6D7C8' if dark else MUTED)
    text(s, 'Academic prototype · Synthetic demonstration · India', .68, 7.02, 11, .25, 9, 'B3C7B6' if dark else MUTED)
    text(s, f'{len(prs.slides):02d}', 12.1, 7.0, .5, .3, 10, LIME if dark else MUTED)
    return s

def columns(s, items, top=2.95):
    width = (12.0 - .25*(len(items)-1))/len(items)
    for i, (heading, body) in enumerate(items):
        x=.67+i*(width+.25)
        rect(s,x,top,width,3.4,WHITE,True)
        text(s,heading,x+.23,top+.25,width-.46,.65,20,GREEN,True)
        text(s,body,x+.23,top+1,width-.46,2.15,16,MUTED)

s=slide('A little more peace of mind.', 'Kavach: an online safety companion for teenagers and parents.', True)
text(s, 'Notice the moment.\nProtect the conversation.\nBuild digital confidence.', .7, 3.1, 8.8, 2.5, 30, WHITE)
rect(s,10.5,3.2,1.6,1.8,LIME,True);text(s,'K',10.85,3.5,1.1,1.2,60,GREEN,True)

s=slide('The problem has two sides.', 'Protection and privacy both matter.')
columns(s,[('Teenagers','Pressure to buy or keep scrolling.\nHurtful messages and boundary-crossing requests.\nFear of losing privacy or being punished.'),('Parents','Want to help before harm grows.\nNeed understandable signals and next steps.\nCan mistake an uncertain alert for proof.')])

s=slide('How might we help without exposing everything?', 'A shared safety space, rather than routine transcript access.')
columns(s,[('Notice','Supported screen signals for manipulation, harassment and privacy risks.'),('Explain','A calm, actionable next step with explicit uncertainty.'),('Support','A generic summary for parents and a conversation that starts with listening.')])

s=slide('Design thinking: evidence before claims.', 'Current personas and journeys are hypotheses; user research has not yet been conducted.')
columns(s,[('Explore & define','Interview kit and provisional personas.\nMap what each person expects the app to share.'),('Prototype & test','Six-screen interactive prototype.\nMeasure task completion and whether users understand uncertain findings.'),('Review in December','Add approved research evidence.\nInspect false alerts, trust and unsafe-parent scenarios.')])

s=slide('A thoughtful family dashboard.', 'No captured message text or screen images in the parent view.')
img=ROOT/'docs/screenshots/desktop-overview.png'
if img.exists():s.shapes.add_picture(str(img),Inches(3.0),Inches(2.7),height=Inches(3.95))

s=slide('One interface. Native Android capabilities.', 'A hybrid architecture sized for a one-week academic build.')
columns(s,[('Android','Bundled trusted WebView UI.\nSupported active-window accessibility capture.\nVisible notifications and encrypted pending queue.'),('Backend','Role and consent checks.\nLocal ML or optional cloud analysis.\nFixed summary mapping and SQLite events.'),('Parent space','Separate paired session.\nGeneric concerns and uncertainty.\nLearning prompts, export and shared settings.')])

s=slide('Mutual agreement is a state machine.', 'Changing a processing setting resets both approvals.')
for i,(title,desc) in enumerate([('Pair','Separate teen and parent sessions'),('Review','Cloud, images and sharing explained'),('Agree','Both approve the same revision'),('Control','Either person can pause or revoke')]):
    x=.7+i*3.14;rect(s,x,3.1,2.9,2.7,WHITE,True);text(s,str(i+1).zfill(2),x+.2,3.3,2.3,.5,16,'8FA86E',True);text(s,title,x+.2,3.9,2.4,.6,23,GREEN,True);text(s,desc,x+.2,4.6,2.4,1,16,MUTED)

s=slide('Machine learning you can reproduce on a CPU.', 'No GPU or cloud key is needed for the text demonstration.')
columns(s,[('Training','96 authored synthetic examples.\nSix classes, 943 word/bigram features.\nLaplace-smoothed Naive Bayes.'),('Inference','Vocabulary coverage and score margin.\nAbstention and transparent rule fusion.\nOrdinal confidence, never a validated probability.'),('Vision extension','Optional pretrained cloud image analysis.\nNeeds shared permission and a server key.\nNo local OCR or trained visual model claimed.')])

metrics=json.loads((ROOT/'ml/evaluation.json').read_text())
s=slide('The result is useful—and deliberately limited.', 'A small synthetic holdout demonstrates the pipeline, not real-world safety effectiveness.')
for i,(key,name) in enumerate([('rules','Rules'),('naiveBayes','Naive Bayes'),('hybrid','ML + rules')]):
    x=.7+i*4.15;rect(s,x,3.0,3.9,2.4,WHITE,True);text(s,name,x+.25,3.25,3.3,.5,18,MUTED);text(s,f'{round(metrics[key]["accuracy"]*24)}/24',x+.25,3.9,3.3,.9,46,GREEN,True);text(s,f'Macro F1: {metrics[key]["macroF1"]:.3f}',x+.25,4.85,3.3,.4,14,MUTED)
text(s,'24 authored test examples · Similar linguistic patterns across splits · No representative performance claim',.8,5.85,11.8,.7,17,MUTED)

s=slide('The mistakes are part of the evidence.', 'Keep the failure cases visible instead of designing a demo that hides them.')
columns(s,[('Ordinary urgency','“Hurry we need to get going”\nFalsely flagged as design pressure.'),('Negation','“Never share a verification code with strangers”\nFalsely flagged as a privacy concern.'),('Benign family context','“Please ask your mum if you can join our group study”\nFalsely flagged as a boundary concern.')])

s=slide('Offline is a queue—not a promise of instant insight.', 'Pending capture is encrypted; uploads revalidate the current agreement.')
columns(s,[('Capture','Android Keystore + AES-GCM.\nAt most 25 entries.\n24-hour queue expiry and cached-consent lease.'),('Reconnect','Recheck approval before upload.\nStable retry IDs avoid duplicate alerts.\nClear queue after revocation or policy change.'),('Limit','Remote revocation is not instant while offline.\nParent updates poll while open.\nNo emergency delivery guarantee.')])

s=slide('India-first means confronting the constraints.', 'No legal compliance or exemption claim is made.')
columns(s,[('DPDP framework','Child-data safeguards and behavioural-monitoring restrictions.\nPhased commencement and conditional exceptions require review.'),('Dark patterns','CCPA guidance informs a narrow educational taxonomy.\nA cue is not proof of deception or a legal violation.'),('Unresolved gaps','No verified guardianship.\nUnsafe-parent recipient risk.\nProvider handling and device validation remain open.')])

s=slide('A working demo, with a clear verification boundary.', 'Source code alone is not evidence that Android monitoring works on a phone.')
columns(s,[('Verified','Eight analysis/API tests.\nSix UI routes on desktop and mobile.\nHinglish inference, dual approvals and quiz.\nReproducible evaluation.'),('To verify on device','Android compilation and installation.\nCapture, secure-screen behaviour and notifications.\nEncrypted retry and revocation.\nLive cloud vision call.')])

s=slide('Demo: one concern, two perspectives.', 'A five-minute story that connects the model to a human decision.')
text(s,'1   Open the family dashboard and a privacy-safe alert.\n2   Run the Hinglish example in Safety lab.\n3   Compare teen guidance with the parent summary.\n4   Change a setting and obtain both approvals again.\n5   Complete a learning exercise; explain the known limitations.',.9,2.95,11.5,3.5,22,GREEN)

s=slide('The next review should add evidence, not just features.', 'A realistic plan for a ten-person team with one experienced developer.')
columns(s,[('This week','Reliable synthetic demo.\nSource, report and presentation.\nPackage-managed Android build once sudo/SDK is available.'),('Before December','Physical-device acceptance tests.\nApproved research and teach-back tasks.\nIndependent benign lookalikes and error analysis.'),('Before real deployment','Qualified legal and safeguarding review.\nVerified guardian consent and strong accounts.\nIndependent ML/privacy/security validation.')])

s=slide('Protection should build confidence.', 'Kavach is a conversation starter—not a verdict.', True)
text(s,'A teen who understands the risk.\nA parent who knows how to help.\nA system honest about what it cannot know.',.75,3.1,11.7,2.6,29,WHITE)
prs.save(OUT/'Kavach-Presentation.pptx')

if shutil.which('pandoc'):
    subprocess.run(['pandoc',str(ROOT/'docs/REPORT.md'),'-o',str(OUT/'Kavach-Report.docx')],check=True)

# Use A4 for the Indian course submission.
report = OUT/'Kavach-Report.docx'
if report.exists():
    with zipfile.ZipFile(report) as z:
        members = {name:z.read(name) for name in z.namelist()}
    import re
    xml = members['word/document.xml'].decode()
    if '<w:pgSz' in xml:
        xml = re.sub(r'<w:pgSz[^>]*/>', '<w:pgSz w:w="11906" w:h="16838"/>', xml)
    else:
        xml = xml.replace('</w:sectPr>', '<w:pgSz w:w="11906" w:h="16838"/></w:sectPr>')
    members['word/document.xml'] = xml.encode()
    with zipfile.ZipFile(report, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in members.items():z.writestr(name,data)

with zipfile.ZipFile(OUT/'Kavach-Source.zip','w',zipfile.ZIP_DEFLATED) as z:
    for folder in ['web','server','android','scripts','tests','ml','docs']:
        for file in (ROOT/folder).rglob('*'):
            if file.is_file() and not any(p in ['build','.gradle','__pycache__'] for p in file.parts):z.write(file,file.relative_to(ROOT))
    for name in ['README.md','package.json','.env.example','.gitignore']:z.write(ROOT/name,name)
print('Generated deliverables/Kavach-Presentation.pptx, Kavach-Report.docx and Kavach-Source.zip')
