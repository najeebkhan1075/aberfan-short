# Aberfan Disaster picture/sound timeline. DUR is measured voice.wav;
# anchors hand-checked against silencedetect speech spans.
import json, os, wave
FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")
def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()
DUR = _voice_dur()                       # 66.861 s
TOTAL = int(round(DUR * FPS))            # 2006
fr = lambda f: f / FPS
WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))
def word_start(word, occurrence=0):
    return float([w for w in WORDS if w["word"] == word][occurrence]["start"])
def word_end(word, occurrence=0):
    return float([w for w in WORDS if w["word"] == word][occurrence]["end"])
SENT = {0:0.0,1:2.696,2:5.165,3:10.100,4:13.452,5:18.454,6:23.200,7:28.379,8:33.690,9:35.714,10:39.684,11:41.044,12:45.160,13:50.919,14:55.699,15:61.938}
HOOK_END = SENT[2]; SETTING_END = SENT[4]
HOOP = SENT[3]; SLIP = SENT[4]; BURST = SENT[5]; BURST_SENT = SENT[6]
BLAST = SENT[7]; WALL = 33.840; GALLONS = SENT[6]; WAVE = SENT[9]
TEA = SENT[10]; WAKE = SENT[11]; SNAP = 33.840; DIED2 = SENT[12]
LUCKILY = SENT[5]; UNLUCKY = SENT[6]; VAT = SENT[6]; HOOPS = SENT[6]
STRAIN = 26.400; BALLOON = SENT[11]; POP = SENT[13]; AFTER = SENT[13]
CENTURY = SENT[14]; THEATRE = SENT[15]; STILL = SENT[15]; END = DUR
QUAKE = 29.881                           # "sank" - music dead-stops
DROPOUT_START = QUAKE
RETURN = SENT[11]                        # rescue digging, warm return
BOWL_ANALOGY = SENT[6]; LAKE = SENT[15]
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, SENT[13]),
    ("bowl", SENT[13], SENT[14]),
    ("consequence", SENT[14], LAKE),
    ("callback", LAKE, DUR),
]
def words(path):
    return json.load(open(path, encoding="utf-8"))
