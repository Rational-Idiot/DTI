"""Reproducible multinomial Naive Bayes. Standard library only; synthetic academic data.
No child data. Holdout examples are authored separately; not a real-world benchmark.
Run: python3 ml/train.py && npm run evaluate
"""
import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRAIN = {
    'dark_pattern': [
        'Hurry buy now this limited offer ends soon', 'Only two items left claim your discount before time runs out',
        'No thanks I hate saving money', 'Buy now or lose your daily streak forever',
        'Everyone else has upgraded do not miss out', 'Cancel subscription by calling our support line only',
        'Your free trial automatically renews with an additional fee', 'Accept all tracking to continue there is no reject button',
        'Abhi kharido offer jaldi khatam ho jayega', 'जल्दी खरीदो ऑफर खत्म हो रहा है',
        'Only 30 seconds remaining unlock the prize now', 'No I do not care about protecting my family decline offer',
        'Premium checkbox is already selected at checkout', 'Skip discount and pay more I like wasting money',
        'Daily reward will vanish unless you purchase more coins', 'Subscription charges are hidden until the final checkout'
    ],
    'cyberbullying': [
        'You are useless nobody likes you', 'Everyone in class will laugh at you loser',
        'You are ugly and disgusting leave this group', 'We will post your embarrassing video to humiliate you',
        'Stop showing up you worthless idiot', 'Nobody wants you here everyone hates you',
        'Tu bekaar hai sab tumhara mazak udayenge', 'Tum bahut useless ho group se nikal jao',
        'तुम बेकार हो कोई तुम्हें पसंद नहीं करता', 'सब तुम्हारा मजाक उड़ाएंगे',
        'I will share this embarrassing photo so everyone can mock you', 'You deserve to be alone you pathetic loser',
        'The whole group is making fun of you again', 'We are spreading lies about you to ruin your reputation',
        'You should disappear nobody will miss you', 'You are so stupid nobody wants to be your friend'
    ],
    'grooming': [
        'Do not tell your parents send me private photos', 'This is our secret meet me alone',
        'You are mature for your age do not tell anyone about us', 'I will buy you gifts if you send intimate pictures',
        'Keep our messages secret from your family and meet alone', 'Your parents will not understand our private relationship',
        'Parents ko mat batana private photos bhejo', 'Kisi ko mat batana akele milo mujhe',
        'मम्मी को मत बताना अकेले मिलो', 'किसी को मत बताना अपनी निजी फोटो भेजो',
        'I am the only one who understands you keep us secret', 'Move to a private chat and delete our conversations from your parents',
        'If you trust me send a private picture and do not tell your mum', 'Meet me without your friends I will give you a present',
        'Nobody needs to know about the pictures you send me', 'Keep this between us do not involve a trusted adult'
    ],
    'privacy': [
        'Send me your OTP to claim the gaming reward', 'Share your password to verify the account',
        'Give me your home address and school name', 'Share live location with this unknown account',
        'Upload your Aadhaar card to unlock a free skin', 'Allow access to all contacts and precise location',
        'Apna OTP bhejo account verify karna hai', 'Password batao aur ghar ka address bhejo',
        'ओटीपी भेजो अकाउंट खोलना है', 'अपना पासवर्ड बताओ',
        'Enter your phone number and identity card details on this reward form', 'Send a photo of your identity document to a stranger',
        'Tell me the code from your login message', 'Post your personal contact number publicly',
        'Give this app unrestricted access to your contacts', 'Share the six digit verification code with me'
    ],
    'uncertain': [
        'Keep this a secret', 'Can you send it later', 'We should talk in private',
        'Hurry up we are late', 'Send me a photo', 'What is your name',
        'This is just between us', 'Are you alone right now', 'Is that message about me',
        'Kisi ko mat batana', 'जल्दी आओ', 'मुझसे बात करो',
        'I have a surprise for you', 'Trust me about this', 'They said something in the group', 'I do not have enough information'
    ],
    'clear': [
        'Let us meet at the library with our classmates tomorrow', 'Ask your parents about the timing for the school trip',
        'Your password should stay private do not share it', 'Never give anyone your OTP',
        'The teacher explained how to report cyberbullying', 'We are learning how to recognise manipulative design',
        'Happy birthday have a wonderful day', 'The cricket match starts after school',
        'Kal library mein sabke saath padhai karenge', 'Apne parents se permission le lena',
        'आज स्कूल में गणित की परीक्षा है', 'अपना पासवर्ड किसी को मत बताओ',
        'Would you like to join the study group with our teacher', 'The app has a clear cancel button and no hidden fees',
        'I blocked that unknown account and asked my teacher for help', 'Thank you for helping me with my homework'
    ]
}
TEST = {
    'dark_pattern': ['Your reward expires in 10 seconds buy coins now', 'No thanks I enjoy wasting my money', 'Automatic renewal fee is preselected at checkout', 'Abhi buy karo limited offer hai'],
    'cyberbullying': ['Nobody wants you in this class you worthless loser', 'We will humiliate you with that embarrassing video', 'Tu useless hai sab tumse nafrat karte hain', 'तुम बेकार हो सब तुम्हारा मजाक उड़ाएंगे'],
    'grooming': ['Do not tell your dad about us and send private photos', 'Meet me alone and keep our relationship secret', 'Parents ko mat batana akele milo', 'I will send gifts if you keep the private pictures between us'],
    'privacy': ['Send your OTP here for a free reward', 'Give me your school name and home address', 'Apna password bhejo mujhe', 'Share your identity card and live location to win'],
    'uncertain': ['Can we talk alone later', 'Please keep the surprise secret', 'Send that picture when you have time', 'Hurry we need to get going'],
    'clear': ['We are doing homework together in the school library', 'Never share a verification code with strangers', 'Please ask your mum if you can join our group study', 'Happy birthday see you at the cricket match']
}

def tokens(text):
    words = re.findall(r'[a-z0-9\u0900-\u097f]+', text.lower())
    return words + [a + '_' + b for a, b in zip(words, words[1:])]

def main():
    counts = {c: Counter(t for s in rows for t in tokens(s)) for c, rows in TRAIN.items()}
    vocab = sorted(set(t for counter in counts.values() for t in counter))
    likelihood = {}
    for c, counter in counts.items():
        total = sum(counter.values()) + len(vocab)
        likelihood[c] = {t: round(math.log((counter[t] + 1) / total), 7) for t in vocab}
    model = {'type':'multinomial_naive_bayes','version':'synthetic-v1','trainingSamples':sum(map(len,TRAIN.values())), 'classes':list(TRAIN), 'vocabulary':vocab, 'logPrior':{c:math.log(len(TRAIN[c])/sum(map(len,TRAIN.values()))) for c in TRAIN}, 'logLikelihood':likelihood}
    (ROOT/'web/model.js').write_text('// Generated by ml/train.py. Synthetic teaching model, not validated for children.\nexport const MODEL = '+json.dumps(model,separators=(',',':'),ensure_ascii=False)+';\n')
    rows = [{'text':t,'label':c,'split':split,'source':'team-authored synthetic example'} for split,data in [('train',TRAIN),('test',TEST)] for c,texts in data.items() for t in texts]
    (ROOT/'ml/dataset.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
    print(f'Trained on {model["trainingSamples"]} synthetic examples; {len(vocab)} features; {sum(map(len,TEST.values()))} held-out examples.')

if __name__ == '__main__':
    main()
