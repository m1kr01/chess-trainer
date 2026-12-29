# Запись всех фраз голосом Silero (eugene): python record.py voice.json app/audio
# voice.json — вывод tools/voice-list.mjs. Уже записанные фразы не переписываются, лишние удаляются.
import json,re,subprocess,sys,os
from concurrent.futures import ThreadPoolExecutor
WORDS={'в+еди':'вед+и','г+оним':'г+оним','гон+им':'г+оним','сп+ешат':'спеш+ат','сп+ешит':'спеш+ит','д+оски':'доск+и','меньш+инства':'меньшинств+а','пар+у':'п+ару','п+олей':'пол+ей','р+авно':'равн+о','цеп+и':'ц+епи','+уже':'уж+е','п+отом':'пот+ом','гл+аза':'глаз+а','сдвоен+а':'сдв+оена','таби+я':'т+абия',
 'л+усены':'лус+ены','зем+иша':'з+емиша','лев+енфиша':'левенф+иша','ванч+уры':'в+анчуры','созин+а':'с+озина','грюнф+ельда':'гр+юнфельда','кар+о':'к+аро','мал+о':'м+ало','г+отов':'гот+ов','сп+ешим':'спеш+им','напад+ал':'нап+адал','кра+я':'кр+ая','дом+а':'д+ома','доп+устим':'допуст+им','пирц+а':'п+ирца','пирц+ем':'п+ирцем','кап+абланка':'капабл+анка','стоунв+олл':'ст+оунволл'}
B=r'(?<![а-яё+])';E=r'(?![а-яё+])'
SG=re.compile(r'(?:^|[ :,«])(?:лишён|блокада|защитника?|для|этого|темпа и|[а-яё]+[ео]го|с|от|до|у|вокруг|ослабления|захват|ради|на защиту|короля|два|три|нет) $',re.I)
STOIT=re.compile(r'^(?: ей уйти| дороже| ладьи| пешки| фигуры|, только если| только ферзю| запомнить| слону уйти| отойти)')
def fix(t,a):
    def w(m):
        k=m[0].lower();r=WORDS.get(k)
        return m[0] if r is None else (r[0].upper()+r[1:] if m[0].lstrip('+')[0].isupper() and r[0]!='+' else r)
    a=re.sub(r'[а-яё+]+',w,a,flags=re.I)
    said=iter(re.findall(r'(?<![а-яё])вс[её](?![а-яё])',t,re.I)) # в текстах «ё» проставлена, модель её не меняет
    a=re.sub(B+r'вс\+[её]'+E,lambda m:(lambda o:o[:2]+'+'+o[2])(next(said)),a,flags=re.I)
    def plain(i):return a[:i].replace('+','')
    out=[];last=0
    for m in re.finditer(B+r'(п\+оля|пол\+я|сто\+ит|ст\+оит|ст\+оят|сторон\+ы|ход\+у|х\+оду)'+E,a,re.I):
        k=m[0].lower();pre=plain(m.start());post=a[m.end():].replace('+','');r=k
        if k in('п+оля','пол+я'):r='п+оля' if SG.search(pre) else 'пол+я'
        elif k in('сто+ит','ст+оит'):r='ст+оит' if (STOIT.match(post) and not pre.endswith('Пока ')) or re.search(r'(ничего|Ждать) не $',pre) else 'сто+ит'
        elif k=='ст+оят':r='ст+оят' if post.startswith(' дороже') else 'сто+ят'
        elif k=='сторон+ы' and re.search(r'(обе|а потом) $',pre,re.I):r='ст+ороны'
        elif k in('ход+у','х+оду'):r='ход+у' if re.search(r'(^|\s)на [а-яё]+[ое]м $',pre,re.I) else 'х+оду'
        if m[0][0].isupper():r=r[0].upper()+r[1:]
        out.append(a[last:m.start()]+r);last=m.end()
    a=''.join(out)+a[last:]
    a=re.sub(r'(?<=с )больш\+им(?= [а-яё+]+(?:ым|им|ом|ем)(?![а-яё]))','б+ольшим',a)
    return a if a[-1] in '.!?' else a+'.'
def main():
    from silero import silero_tts
    src,dst=sys.argv[1:3];os.makedirs(dst,exist_ok=True)
    m=silero_tts(language='ru',speaker='v5_6_ru')[0];acc=m.packages[0].accentor
    try:old=json.load(open(dst+'/.said.json'))
    except FileNotFoundError:old={}
    said,bad={},[]
    def mp3(k,pcm):subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','48000','-ac','1','-i','-','-af',f'volume={GAIN}dB,alimiter=limit=0.95:level=0','-ar','24000','-b:a','40k','-map_metadata','-1',f'{dst}/{k}.mp3'],input=pcm,check=True)
    with ThreadPoolExecutor(6) as ex:
        jobs=[]
        for x in json.load(open(src)):
            k,s=x['k'],fix(x['t'],acc(x['t']));said[k]=s
            if old.get(k)==s and os.path.exists(f'{dst}/{k}.mp3'):continue
            a=m.apply_tts(text=s,speaker='eugene',sample_rate=48000,put_accent=False,put_yo=False,put_stress_homo=False,put_yo_homo=False,stress_single_vowel=False).numpy()
            sec=len(a)/48000;r=len(x['t'])/sec
            if len(x['t'])>25 and not 9<r<28:bad.append((k,round(sec,1),round(r,1),x['t'][:60]))
            jobs.append(ex.submit(mp3,k,a.astype('float32').tobytes()))
        for j in jobs:j.result()
    for f in os.listdir(dst):
        if f.endswith('.mp3') and f[:-4] not in said:os.remove(f'{dst}/{f}')
    json.dump(sorted(said),open(dst+'/index.json','w'),separators=(',',':'));json.dump(said,open(dst+'/.said.json','w'),ensure_ascii=False)
    print('фраз',len(said),'записано',len(jobs),'странный темп',bad)
GAIN=float(os.environ.get('GAIN','3.1'))
if __name__=='__main__':main()
