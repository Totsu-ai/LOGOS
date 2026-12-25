"""Measure a real-time Chromium session. Run one process per comparison layout."""
import argparse
import json
import os
import shutil
import time
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument("--worlds", type=int, choices=[1,4], required=True)
parser.add_argument("--seconds", type=int, default=7200)
parser.add_argument("--interval", type=int, default=60)
args = parser.parse_args()
assert args.seconds > 0 and args.interval > 0

def emit(**row):
    print(json.dumps({"utc":datetime.now(timezone.utc).isoformat(),"worlds":args.worlds,**row}),flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
        args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    page=browser.new_page(viewport={"width":960,"height":740})
    errors=[]
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("crash", lambda _: errors.append("page crash"))
    page.add_init_script("""window.measuredFrames=0;
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
      const cell=this.canvas.parentElement;
      if(cell?.dataset.world==='0')window.measuredFrames++;
      return draw.apply(this,args);
    }""")
    page.goto(os.getenv("LOGOS_URL","http://127.0.0.1:3000"))
    expect(page.locator("#fatal")).to_be_hidden()
    if args.worlds==4:
        page.click('[data-mode="compare"]')
        page.click('[data-action="four"]')
    page.click('[data-dialog="quality"]')
    page.check("#low")
    page.click('[data-action="close"]')
    page.keyboard.press("a")
    expect(page.locator("#logos-state")).to_have_text("EXPLORING")
    cdp=page.context.new_cdp_session(page)
    start=last=time.monotonic()
    frames=page.evaluate("window.measuredFrames")
    elapsed=0
    emit(event="start",seconds=args.seconds,version=browser.version)
    while elapsed<args.seconds:
        page.wait_for_timeout(1000*min(args.interval,max(0,args.seconds-elapsed)))
        now=time.monotonic()
        elapsed=now-start
        data=page.evaluate("""()=>{const c=document.querySelector('.world canvas');
          return {frames:window.measuredFrames,buffer:[c.width,c.height],css_width:c.clientWidth,
           time:document.querySelector('#time').textContent,hidden:document.hidden}}""")
        fps=(data["frames"]-frames)/(now-last)
        cdp.send("HeapProfiler.collectGarbage")
        heap=cdp.send("Runtime.getHeapUsage")["usedSize"]/1048576
        emit(event="sample",seconds=round(elapsed,2),fps=round(fps,2),
             heap_mib=round(heap,3),errors=errors,**data)
        assert not errors and fps>0 and not data["hidden"], "rendering stopped"
        last,frames=now,data["frames"]
    page.click('[data-dialog="history"]')
    entries=int(page.locator("#moment-position").inner_text().split("/")[-1])
    assert 0<entries<=300
    page.click('[data-action="recall"]')
    expect(page.locator("#world-state")).to_have_text("FROZEN")
    page.click('[data-dialog="quality"]')
    page.click('[data-action="verify"]')
    expect(page.locator("#verify-result")).to_contain_text("一致を確認")
    emit(event="complete",seconds=round(elapsed,2),entries=entries,errors=errors,
         verification=page.locator("#verify-result").inner_text())
    browser.close()
