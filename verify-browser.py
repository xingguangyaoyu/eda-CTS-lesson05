"""Run the real lesson in local Chrome and save reproducible browser evidence."""
import argparse
import base64
import functools
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import time
import urllib.request

import websocket

from serve import RangeHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "evidence" / "v3.2"
OUT.mkdir(exist_ok=True,parents=True)
CHROME = Path(os.environ.get("CTS_CHROME", r"C:\Program Files\Google\Chrome\Application\chrome.exe"))
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def wait(predicate, timeout=10):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        result = predicate()
        if result:
            return result
        time.sleep(.07)
    raise TimeoutError("Failed waiting for " + str(predicate))


class CDP:
    def __init__(self, url):
        self.socket = websocket.create_connection(url, suppress_origin=True, timeout=15)
        self.index = 0
        self.errors, self.external = [], []

    def call(self, method, **params):
        self.index += 1
        self.socket.send(json.dumps({"id": self.index, "method": method, "params": params}))
        while True:
            message = json.loads(self.socket.recv())
            if message.get("id") == self.index:
                if "error" in message:
                    raise RuntimeError(message)
                return message.get("result", {})
            event, data = message.get("method"), message.get("params", {})
            if event == "Runtime.exceptionThrown":
                self.errors.append(data["exceptionDetails"])
            if event == "Log.entryAdded" and data["entry"]["level"] in ("warning", "error"):
                self.errors.append(data["entry"])
            if event == "Network.requestWillBeSent" and data["request"]["url"].startswith(("http:", "https:")):
                self.external.append(data["request"]["url"])

    def js(self, expr):
        value = self.call("Runtime.evaluate", expression=expr, returnByValue=True, awaitPromise=True, userGesture=True)
        if "exceptionDetails" in value:
            raise RuntimeError(value["exceptionDetails"])
        return value["result"].get("value")

    def click(self, selector):
        x, y = self.js(f"""(() => {{
          const el = document.querySelector({json.dumps(selector)});
          el.scrollIntoView({{block:'center',inline:'center'}});
          const r = el.getBoundingClientRect();
          return [r.x+r.width/2,r.y+r.height/2];
        }})()""")
        self.call("Input.dispatchMouseEvent", type="mousePressed", x=x, y=y, button="left", clickCount=1)
        self.call("Input.dispatchMouseEvent", type="mouseReleased", x=x, y=y, button="left", clickCount=1)

    def fill(self, selector, value):
        self.click(selector)
        self.call("Input.dispatchKeyEvent", type="rawKeyDown", key="a", code="KeyA",
                  modifiers=2, windowsVirtualKeyCode=65)
        self.call("Input.dispatchKeyEvent", type="keyUp", key="a", code="KeyA",
                  modifiers=2, windowsVirtualKeyCode=65)
        self.call("Input.insertText", text=str(value))
        assert self.js(f"document.querySelector({json.dumps(selector)}).value") == str(value)

    def change(self, selector, value):
        self.js(f"""(() => {{
          const el = document.querySelector({json.dumps(selector)}); el.value = {json.dumps(str(value))};
          el.dispatchEvent(new Event('input',{{bubbles:true}})); el.dispatchEvent(new Event('change',{{bubbles:true}}));
        }})()""")

    def shot(self, name, target=None):
        if target:
            self.js(f"document.querySelector({json.dumps(target)}).scrollIntoView({{block:'start'}})")
        pic = self.call("Page.captureScreenshot", format="png", fromSurface=True)
        (OUT / f"{name}.png").write_bytes(base64.b64decode(pic["data"]))


def test(b, url):
    for domain in ("Page","Runtime","Network","Log"):
        b.call(f"{domain}.enable")
    b.call("Emulation.setDeviceMetricsOverride",width=1440,height=900,deviceScaleFactor=1,mobile=False)
    b.call("Page.navigate",url=url)
    wait(lambda:b.js("!document.querySelector('#play').disabled && document.querySelector('#stage').dataset.scene==='problem' && document.querySelector('audio').readyState>=2"))
    b.js("""window.frame=()=>{const s=document.querySelector('#stage'),a=document.querySelector('audio');
      return {scene:s.dataset.scene,lang:s.dataset.lang,trial:s.dataset.trial,time:a.currentTime,
      phase:s.dataset.questionPhase,paused:a.paused,caption:document.querySelector('#caption').textContent,
      readout:document.querySelector('#readout-content').innerText,
      wires:[...s.querySelectorAll('polyline')].map(p=>p.getAttribute('points'))};}""")
    state = lambda:b.js("frame()")
    timing = {lang:json.loads((ROOT/"authoring"/f"timing-{lang}.json").read_text(encoding="utf-8")) for lang in ("zh","en")}

    def scene(lang,key):
        return next(c for c in timing[lang]["scenes"] if c["key"]==key)

    def seek(time_point):
        b.change("#seek",time_point)
        assert abs(state()["time"]-time_point)<.075, state()
        assert abs(b.js("Number(document.querySelector('#seek').value)")-time_point)<.075,"Seek thumb lagged the paused audio."

    def first_screen(name):
        metrics=b.js("""(() => {
          scrollTo(0,0);
          const r=[...document.querySelector('.controls').children].filter(n=>!n.hidden).map(n=>{
            const box=n.getBoundingClientRect();
            return [n.id, Math.round(box.top), Math.round(box.bottom), Math.round(box.right)];
          });
          return {width:innerWidth,height:innerHeight,client:document.documentElement.clientWidth,
            body:document.documentElement.scrollWidth,controls:r};
        })()""")
        assert metrics["body"]==metrics["client"]<=metrics["width"],metrics
        assert all(top>=0 and bottom<=metrics["height"] and right<=metrics["width"] for _,top,bottom,right in metrics["controls"]),metrics
        b.shot(name)
        return metrics

    fold={"desktopZh":first_screen("00-desktop-zh-first-screen")}
    b.click('[data-lang="en"]')
    wait(lambda:state()["lang"]=="en")
    fold["desktopEn"]=first_screen("00-desktop-en-first-screen")
    b.click('[data-lang="zh"]')
    wait(lambda:state()["lang"]=="zh")

    def drag(sink,x,y,device="mouse"):
        coords = b.js(f"""(() => {{
          const s=document.querySelector('#stage');
          s.scrollIntoView({{block:'center'}});
          const n=s.querySelector('[data-cell="{sink}"] .point-target');
          const m=s.getScreenCTM(), a=new DOMPoint(+n.getAttribute('cx'),+n.getAttribute('cy')).matrixTransform(m);
          const z=new DOMPoint({43+x*33},{300-y*25}).matrixTransform(m);
          return [a.x,a.y,z.x,z.y];
        }})()""")
        ax,ay,zx,zy=coords
        if device == "touch":
            b.call("Input.dispatchTouchEvent",type="touchStart",touchPoints=[{"x":ax,"y":ay}])
            b.call("Input.dispatchTouchEvent",type="touchMove",touchPoints=[{"x":(ax+zx)/2,"y":(ay+zy)/2}])
            b.call("Input.dispatchTouchEvent",type="touchMove",touchPoints=[{"x":zx,"y":zy}])
            b.call("Input.dispatchTouchEvent",type="touchEnd",touchPoints=[])
        else:
            b.call("Input.dispatchMouseEvent",type="mousePressed",x=ax,y=ay,button="left",buttons=1,clickCount=1)
            b.call("Input.dispatchMouseEvent",type="mouseMoved",x=(ax+zx)/2,y=(ay+zy)/2,button="left",buttons=1)
            b.call("Input.dispatchMouseEvent",type="mouseMoved",x=zx,y=zy,button="left",buttons=1)
            b.call("Input.dispatchMouseEvent",type="mouseReleased",x=zx,y=zy,button="left",clickCount=1)

    median=scene("zh","median")
    seek(median["cues"]["project"]["start"]+.35)
    b.click("#play")
    wait(lambda: (x:=state())["caption"] and not x["paused"])
    before=state()
    drag("D",3,8)
    moved=state()
    assert moved["paused"] and moved["trial"]=="true" and "A, D" in moved["readout"] and "差 · 7 − 6 = 1" in moved["readout"], moved
    assert abs(moved["time"]-before["time"])<.65 and moved["wires"]!=before["wires"]
    assert "(3,8)" in b.js("document.querySelector('[data-cell=D]').getAttribute('aria-label')")
    b.shot("01-drag-zh","#lecture")
    b.js("document.querySelector('[data-cell=D]').focus()")
    b.call("Input.dispatchKeyEvent",type="rawKeyDown",key="ArrowRight",code="ArrowRight",windowsVirtualKeyCode=39)
    b.call("Input.dispatchKeyEvent",type="keyUp",key="ArrowRight",code="ArrowRight",windowsVirtualKeyCode=39)
    assert "(4,8)" in b.js("document.querySelector('[data-cell=D]').getAttribute('aria-label')")
    b.click("#undo")
    assert "(3,8)" in b.js("document.querySelector('[data-cell=D]').getAttribute('aria-label')")
    b.click('[data-lang="en"]')
    preserved=wait(lambda:(x:=state())["lang"]=="en" and x)
    assert preserved["trial"]=="true" and "Path spread" in preserved["readout"] and "A, D" in preserved["readout"]
    assert b.js("document.querySelectorAll('#readout-content [data-extreme]').length") == 2
    b.click('[data-preset="odd"]')
    assert "Root edges · 4 / 2" in state()["readout"] and "different sizes" in state()["readout"]
    b.click("#axis-y")
    assert "Use x to rank sinks tied on y." in b.js("document.querySelector('[data-axis-tie]').textContent")
    b.shot("02-odd-en","#lecture")
    b.click("#undo")
    b.click("#undo")
    b.click('[data-preset="tie"]')
    assert "A, C" in state()["readout"] and "B, D" in state()["readout"]
    b.click("#undo")
    b.click("#axis-y")
    assert "First split · y" in state()["readout"]
    b.click("#undo")
    assert "First split · x" in state()["readout"]
    b.click("#try-connect")
    assert not state()["wires"]
    b.click('#stage [data-cell="D"] .point-target')
    assert "a level too low" in state()["readout"] and b.js("!!document.querySelector('.wrong-connection')")
    b.click('#stage [data-cell="R0"] .point-target')
    assert len(state()["wires"])==1
    b.click('#stage [data-cell="R1"] .point-target')
    connected=state()
    assert len(connected["wires"])==2 and "root edges are in place" in connected["readout"]
    b.click("#next-branch")
    b.click('#stage [data-cell="B"] .point-target')
    assert "active parent" in state()["readout"] and b.js("!!document.querySelector('.wrong-connection')")
    for sink in "ADCB":
        b.click(f'#stage [data-cell="{sink}"] .point-target')
    full_tree=state()
    assert len(full_tree["wires"])==6 and "full tree is connected" in full_tree["readout"]
    b.shot("03-connect-en","#lecture")
    b.click("#return")
    returned=state()
    assert returned["trial"]=="false" and returned["paused"] and returned["scene"]=="median"
    assert abs(returned["time"]-preserved["time"])<.075
    assert "(16,9)" in b.js("document.querySelector('[data-cell=D]').getAttribute('aria-label')")
    b.click("#play")
    wait(lambda:(x:=state())["time"]>returned["time"]+.20 and not x["paused"])
    wait(lambda:len(state()["caption"])>0)

    b.click("#open-quiz")
    assert state()["paused"] and b.js("!!document.querySelector('.player .readout #quiz-panel:not([hidden])')")
    assert state()["caption"]==""
    assert b.js("document.querySelector('[data-quiz-diagram][data-quiz-reveal=false]').dataset.quizDiagram")=="1"
    b.click('#quiz-panel [data-pick="0"]')
    assert "Look at the calculation" in b.js("document.querySelector('#quiz-panel [role=status]').innerText")
    bad_color=b.js("getComputedStyle(document.querySelector('#quiz-panel [data-answer=wrong]')).backgroundColor")
    assert bad_color=="rgb(248, 196, 153)",bad_color
    b.click('#quiz-panel [data-pick="1"]')
    assert b.js("document.querySelector('[data-quiz-diagram][data-quiz-reveal=true]').dataset.quizDiagram")=="1"
    assert b.js("document.querySelector('[data-quiz-diagram]').textContent.includes('R = 5.75')")
    b.shot("04-question-en","#lecture")
    for idx,answer in [(1,0),(2,2)]:
        b.click(f'[data-quiz-index="{idx}"]')
        assert b.js(f"!!document.querySelector('[data-quiz-diagram=\"{idx+1}\"][data-quiz-reveal=false]')")
        b.click(f'#quiz-panel [data-pick="{answer}"]')
        assert "Correct." in b.js("document.querySelector('#quiz-panel [role=status]').innerText")
    assert b.js("document.querySelector('[data-quiz-diagram]').textContent.includes('5 + 9 = 14')")
    b.click('[data-lang="zh"]')
    wait(lambda:state()["lang"]=="zh")
    assert "对。" in b.js("document.querySelector('#quiz-panel [role=status]').innerText")
    b.click('[data-quiz-close]')

    keyframes={}
    for phase,offset,selector in [
        ("tie",scene("zh","median")["cues"]["rank"]["marks"]["order"],'[data-animation="tie"]'),
        ("axis",scene("zh","recurse")["cues"]["rec-left"]["marks"]["switch"]+.8,'[data-animation="axis-example"]'),
        ("timing",scene("zh","scope")["cues"]["limit"]["marks"]["late"],'[data-animation="timing"]')
    ]:
        seek(offset+.35)
        keyframes[phase]=b.js(f"document.querySelector({json.dumps(selector)}).textContent.trim()")
        b.shot(f"animation-{phase}-zh","#lecture")
        if phase=="tie":
            assert "A, C | B, D" in state()["readout"] and "左组 A、B" not in state()["readout"]
        if phase=="axis":
            assert b.js("""[...document.querySelectorAll('[data-axis-strip]')].map(g=>{
              const r=g.querySelector('rect');return [r.getAttribute('width'),r.getAttribute('height')];
            })""")==[["84","156"],["84","156"]]
    assert "Δt" in keyframes["timing"] and "A, C" in keyframes["tie"]
    marks=scene("zh","mean")["cues"]["top"]["marks"]
    for key,label in [("horizontal","Δx = 5"),("vertical","Δy = 1"),("total","5 + 1 = 6")]:
        seek(marks[key]+.2)
        assert label in state()["readout"]
        b.shot(f"animation-root-{key}-zh","#lecture")
        keyframes[key]=state()
    for id,length in [("rec-left",3),("rec-right",6)]:
        at=scene("zh","recurse")["cues"][id]["marks"]["length"]
        seek(at-.15)
        assert not b.js(f"!!document.querySelector('[data-edge-length=\"{length}\"]')")
        seek(at+.15)
        assert b.js(f"!!document.querySelector('[data-edge-length=\"{length}\"]')")

    seek(scene("zh","recurse")["end"]-1.1)
    b.click("#play")
    prediction=wait(lambda:(x:=state())["paused"] and x["phase"]=="thinking" and x)
    assert b.js("!!document.querySelector('.player .readout #question:not([hidden])')")
    b.click("#try-drag")
    time.sleep(1.1)
    assert state()["trial"]=="true" and state()["paused"] and abs(prediction["time"]-state()["time"])<.06
    b.click("#return")
    assert b.js("!document.querySelector('#question').hidden")
    b.click("#choices button:first-child")
    assert b.js("getComputedStyle(document.querySelector('#question [data-answer=wrong]')).backgroundColor")==bad_color
    b.click("#choices button:last-child")
    assert "对。" in b.js("document.querySelector('#answer').textContent")
    b.click("#continue")
    wait(lambda:(x:=state())["scene"]=="measure" and not x["paused"])
    b.click("#play")
    measure=scene("zh","measure")
    m=measure["cues"]["walk-a"]["marks"]
    frames=[]
    for at in [m["first"]-.15,m["first"]+.4,m["total"]+.3,measure["cues"]["spread"]["end"]-.22]:
        seek(at)
        frames.append(state())
    assert len(frames[0]["wires"])<len(frames[1]["wires"]) and '6 + 3 = 9' in frames[2]["readout"]
    assert "12 − 9 = 3" in frames[-1]["readout"] and len(frames[-1]["caption"])>0
    seek(scene("zh","recurse")["end"]-.8)
    b.click("#play")
    wait(lambda:(x:=state())["paused"] and x["phase"]=="thinking")
    auto_start=time.monotonic()
    wait(lambda:state()["phase"]=="explanation",timeout=11)
    reveal=time.monotonic()-auto_start
    wait(lambda:(x:=state())["scene"]=="measure" and not x["paused"],timeout=5)
    auto_time=time.monotonic()-auto_start
    assert 9.5<reveal<10.7 and 13.5<auto_time<15,(reveal,auto_time)

    b.click('nav a[href="#lab"]')
    assert "40 > 38" in b.js("document.querySelector('.lab-example').textContent")
    assert "0/4" in b.js("document.querySelector('#measure-count').textContent")
    b.click('a.lab-start')
    assert b.js("location.hash")=="#measure-candidates"
    b.shot("lab-start-zh","#lab")
    assert b.js("document.querySelector('#repair-context').hidden")
    assert b.js("[...document.querySelectorAll('#audit-evidence select')].every(n=>n.value==='')")
    assert b.js("[...document.querySelectorAll('#audit-evidence legend')].map(n=>n.textContent).join('|')")=="变更前|变更后"
    b.click('#lab-form [type="submit"]')
    assert "量测" in b.js("document.querySelector('#lab-feedback').textContent")
    for v in ("before","after"):
        b.click(f'[data-version="{v}"]')
        for a in ("x","y"):
            b.click(f'[data-run="{a}"]')
    candidates=b.js("[...document.querySelectorAll('[data-case]')].map(n=>n.innerText)")
    assert all(x in "".join(candidates) for x in ["总和 37","长度差 4","总和 41","长度差 3"]), candidates
    assert not any(word in "".join(candidates) for word in ["超限","满足"])
    assert b.js("document.querySelector('#ledger details').open")
    assert "4/4" in b.js("document.querySelector('#measure-count').textContent")
    b.click("#open-lab-comparison")
    assert b.js("document.activeElement.matches('#lab-comparison summary')")
    assert not b.js("document.querySelector('#repair-context').hidden")
    assert "线长 41" in b.js("document.querySelector('#repair-context').textContent")
    assert b.js("document.querySelectorAll('.compare-trees svg').length")==2
    b.shot("05-compare-zh","#lab")
    b.click('[data-leaf="P"]')
    assert b.js("!!document.querySelector('#lab-stage [stroke-width=\"6\"]')")
    for id,value in {"before":"x","after":"x","beforeRejected":"y","afterRejected":"x",
                     "beforeMetric":"spread","afterMetric":"wire","layer":"1","crossed":"P","repairAxis":"x"}.items():
        b.change("#"+id,value)
    b.fill("#beforeValue",4)
    b.fill("#afterValue",3)
    b.click('#lab-form [type="submit"]')
    assert "41" in b.js("document.querySelector('#lab-feedback').textContent")
    b.change("#after","y")
    b.click('#lab-form [type="submit"]')
    assert "实测值" in b.js("document.querySelector('#lab-feedback').textContent")
    b.fill("#afterValue",41)
    b.click('#lab-form [type="submit"]')
    assert "最大" in b.js("document.querySelector('#lab-feedback').textContent")
    b.change("#layer","3")
    b.click('#lab-form [type="submit"]')
    assert "原来在右组" in b.js("document.querySelector('#lab-feedback').textContent")
    b.change("#crossed","Q")
    b.fill("#repairX",9)
    b.fill("#repairY",7)
    b.click('#lab-form [type="submit"]')
    assert "总边长 41" in b.js("document.querySelector('#lab-feedback').textContent")
    def repair_xy(x,y):
        return b.js(f"""(() => {{
          const s=document.querySelector('#repair-stage');
          s.scrollIntoView({{block:'center'}});
          const p=new DOMPoint({43+x*33},{300-y*25}).matrixTransform(s.getScreenCTM());
          return [p.x,p.y];
        }})()""")

    def mouse_on_repair(kind,x,y):
        cx,cy=repair_xy(x,y)
        b.call("Input.dispatchMouseEvent",type=kind,x=cx,y=cy,button="left",
               buttons=0 if kind=="mouseReleased" else 1,clickCount=1)

    def click_repair(x,y):
        mouse_on_repair("mousePressed",x,y)
        mouse_on_repair("mouseReleased",x,y)

    def repair_fields():
        return b.js("['repairX','repairY'].map(id=>+document.getElementById(id).value)")

    click_repair(6,7)
    assert repair_fields()==[9,7]
    click_repair(8,7)
    assert repair_fields()==[8,7]
    assert "36.75" in b.js("document.querySelector('#repair-summary').textContent")
    assert b.js("document.querySelector('#repair-stage').getBoundingClientRect().height") > 100
    mouse_on_repair("mousePressed",8,7)
    mouse_on_repair("mouseMoved",8,8)
    assert repair_fields()==[8,8] and "36.5" in b.js("document.querySelector('#repair-summary').textContent")
    mouse_on_repair("mouseMoved",12,8)
    assert repair_fields()==[8,8]
    mouse_on_repair("mouseReleased",8,8)
    click_repair(8,7)
    b.click('#lab-form [type="submit"]')
    assert "评审通过" in b.js("document.querySelector('#lab-feedback').textContent")
    b.click('[data-lang="en"]')
    wait(lambda:state()["lang"]=="en")
    assert b.js("document.querySelector('#afterValue').value")== "41"
    assert b.js("document.querySelector('#repair-stage').getBoundingClientRect().height") > 100
    outcome=b.js("document.querySelector('#lab-feedback').textContent")
    assert "P (8,7), starting axis x, total length 36.75, path spread 2.25" in outcome
    b.shot("06-audit-en","#lab")
    b.shot("07-repair-en","#repair-stage")
    with tempfile.TemporaryDirectory() as downloads:
        b.call("Page.setDownloadBehavior",behavior="allow",downloadPath=downloads)
        b.click("#download")
        saved=Path(downloads)/"mmm-layout-review.json"
        record=wait(lambda:saved.is_file() and json.loads(saved.read_text(encoding="utf-8")))
        assert record["review"]["after"]=="y" and record["calculations"]["after"]["x"]["wire"]==41
        assert record["diagnosis"]["crossed"]==["Q"] and record["diagnosis"]["increments"]==[1,-1,4]
        assert record["repair"]["moved"]=={"id":"P","x":8,"y":7} and record["repair"]["spread"]==2.25
        (OUT/"student-review.json").write_text(json.dumps(record,indent=2)+"\n",encoding="utf-8")
    b.fill("#afterValue",37)
    assert b.js("document.querySelector('#download').hidden")
    b.click('nav a[href="#practice"]')
    assert b.js("location.hash")=="#practice"
    first='[data-practice-question="unequal-root"]'
    b.click(first+' button')
    assert "Choose an answer first." in b.js(f"document.querySelector({json.dumps(first+' [role=status]')}).textContent")
    b.click(first+' input[value="0"]')
    b.click(first+' button')
    assert "Average all five" in b.js(f"document.querySelector({json.dumps(first+' [role=status]')}).textContent")
    for question,answer in [("unequal-root",1),("limits",0),("arrival-times",2)]:
        card=f'[data-practice-question="{question}"]'
        b.click(card+f' input[value="{answer}"]')
        b.click(card+' button')
        assert b.js(f"!!document.querySelector({json.dumps(card+' [data-result=pass]')})")
    b.shot("practice-results-en","#practice")
    for key,selector,anchor in [
        ("enTie",'[data-animation="tie"]',scene("en","median")["cues"]["rank"]["marks"]["order"]),
        ("enRoot",'[data-animation="root-legs"]',scene("en","mean")["cues"]["top"]["marks"]["total"]),
        ("enTiming",'[data-animation="timing"]',scene("en","scope")["cues"]["limit"]["marks"]["late"])
    ]:
        seek(anchor+.18)
        keyframes[key]=b.js(f"document.querySelector({json.dumps(selector)}).textContent.trim()")
    assert "6" in keyframes["enRoot"] and "Δt" in keyframes["enTiming"]

    b.call("Emulation.setDeviceMetricsOverride",width=390,height=844,deviceScaleFactor=1,mobile=True)
    b.call("Emulation.setTouchEmulationEnabled",enabled=True)
    touch_x,touch_y=repair_xy(7,8)
    b.call("Input.dispatchTouchEvent",type="touchStart",touchPoints=[{"x":touch_x,"y":touch_y}])
    b.call("Input.dispatchTouchEvent",type="touchEnd",touchPoints=[])
    assert repair_fields()==[7,8]
    assert "P (7,8)" in b.js("document.querySelector('#repair-summary').textContent")
    seek(.1)
    fold["mobileEn"]=first_screen("08-mobile-en-first-screen")
    b.click('[data-lang="zh"]')
    wait(lambda:state()["lang"]=="zh")
    assert b.js("[...document.querySelectorAll('#practice-items [data-result=pass]')].every(n=>n.textContent.startsWith('答对了。'))")
    assert b.js("document.querySelectorAll('#practice-items input:checked').length") == 3
    fold["mobileZh"]=first_screen("09-mobile-zh-first-screen")
    b.click('[data-lang="en"]')
    wait(lambda:state()["lang"]=="en")
    mobile=b.js("({viewport:innerWidth,body:document.documentElement.scrollWidth})")
    assert mobile["viewport"]==mobile["body"]==390,mobile
    seek(scene("en","median")["start"]+.08)
    drag("D",3,8,device="touch")
    touch=state()
    assert touch["trial"]=="true" and "A, D" in touch["readout"], touch
    b.shot("10-touch-en","#lecture")
    assert b.js("!/[\u3400-\u9fff]/.test(document.querySelector('main').innerText)"),"Untranslated visible lesson text."
    assert not b.errors,b.errors
    assert all(request.startswith(url.split("?")[0]) for request in b.external), b.external
    return {"browser":b.js("navigator.userAgent"),"startedPlaying":before,"dragged":moved,
      "switchedDuringTrial":preserved,"connected":connected,"fullConnection":full_tree,"returned":returned,
      "prediction":{"pausedFrame":prediction,"autoRevealSeconds":reveal,"autoContinueSeconds":auto_time},
      "pathAnimationSamples":frames,"semanticKeyframes":keyframes,"firstScreen":fold,"responsive":mobile,
      "wrongChoiceColor":bad_color,"touchDrag":touch,"cases":candidates,"auditOutcome":outcome,
      "repairGrid":{"desktopClicked":[8,7],"desktopDragged":[8,8],"touchTapped":[7,8],
                    "outOfRegionIgnored":True,"liveTreePreview":True},
      "labFirstRun":{"exampleUsesIndependentNumbers":True,"measurementCounter":"0/4 → 4/4","comparisonJump":True},
      "postLessonPractice":{"checkedQuestions":3,"wrongAnswerHint":True,"statePreservedAcrossLanguages":True},
      "downloadedReview":record,"consoleErrors":b.errors,"outsideLessonRequests":[]}


class QuietHandler(RangeHandler):
    def log_message(self, *_args):
        pass


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--url",help="Use an existing local lesson URL instead of starting a temporary server.")
    args=parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1",0),functools.partial(QuietHandler,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with tempfile.TemporaryDirectory(prefix="cts-mmm-chrome-") as temp:
        browser = subprocess.Popen([str(CHROME),"--headless=new","--no-first-run","--disable-gpu",
                                    "--disable-background-networking","--remote-debugging-port=0",
                                    f"--user-data-dir={temp}","about:blank"],stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL)
        try:
            portfile = Path(temp) / "DevToolsActivePort"
            port = wait(lambda:portfile.exists() and int(portfile.read_text().splitlines()[0]))
            tabs = json.load(OPENER.open(f"http://127.0.0.1:{port}/json/list"))
            tab = next(tab for tab in tabs if tab["type"] == "page")
            b = CDP(tab["webSocketDebuggerUrl"])
            url=args.url or f"http://127.0.0.1:{server.server_port}/"
            report = test(b,url+("&" if "?" in url else "?")+"qa=1")
            report["url"]=url
            (OUT/"browser.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
            print("Browser checks complete: first screens, semantic frames, both branch layers, quizzes, diagnosis and repair.")
        finally:
            browser.terminate()
            browser.wait(timeout=12)
            server.shutdown()


if __name__ == "__main__":
    main()
