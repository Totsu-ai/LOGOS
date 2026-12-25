"""Exercise the chronological picker, named capture, and all-world replay."""
import os
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
        args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width":1060,"height":740})
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(os.getenv("LOGOS_URL","http://127.0.0.1:3000"))
    def act(action): page.locator(f'[data-action="{action}"]').first.click()
    def dialog(name): page.locator(f'[data-dialog="{name}"]').first.click()
    expect(page.locator("#fatal")).to_be_hidden()
    dialog("history")
    expect(page.locator('[data-action="history-start"]')).to_be_visible()
    act("close")
    dialog("quality")
    page.uncheck("#adaptive")
    page.check("#low")
    page.select_option("#resolution","0.5")
    act("close")
    page.click('[data-mode="compare"]')
    act("four")
    page.click('[data-world="2"]')
    dialog("explore")
    page.select_option("#profile","mesh")
    act("explore")
    act("close")
    page.wait_for_timeout(3300)
    dialog("history")
    expect(page.locator(".history-preview canvas")).to_have_count(4)
    page.eval_on_selector("#moment","e=>{e.value=0;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    expect(page.locator('[data-action="earlier"]')).to_be_disabled()
    fixed_position=page.locator("#moment-position").inner_text()
    saved_time=page.locator("#moment-time").inner_text()
    page.wait_for_timeout(1200)
    assert page.locator("#moment-position").inner_text()==fixed_position
    assert page.locator("#moment-time").inner_text()==saved_time
    act("name-moment")
    page.fill("#save-name","過去の瞬間")
    act("save")
    expect(page.locator("#logos-state")).to_have_text("EXPLORING")
    data=page.evaluate("JSON.parse(localStorage.getItem('logos.records.v1'))[0]")
    assert len(data["worlds"])==4 and data["name"]=="過去の瞬間"
    dialog("history")
    page.eval_on_selector("#moment","e=>{e.value=0;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    act("recall")
    expect(page.locator("#world-state")).to_have_text("FROZEN")
    expect(page.locator(".world.selected")).to_have_attribute("data-world","2")
    assert page.locator("#time").inner_text() in saved_time
    # Compare each live canvas with an independent render of the saved conditions.
    page.wait_for_function("""()=>[...document.querySelectorAll('.world canvas')].every(c=>{
     const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     for(let i=0;i<a.length;i+=64)if(a[i]>15)return true;return false})""")
    result=page.evaluate("""async record=>{
      const {Renderer}=await import('/src/renderer.js');
      const buf=document.createElement('canvas'),r=new Renderer(buf);
      const ref=document.createElement('canvas'),ctx=ref.getContext('2d');
      return [...document.querySelectorAll('.world canvas')].map((c,i)=>{
        ref.width=c.width;ref.height=c.height;
        r.draw(record.worlds[i],c.width,c.height);ctx.drawImage(buf,0,0);
        const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        const b=ctx.getImageData(0,0,c.width,c.height).data;
        return a.every((v,j)=>v===b[j]) && a.some((v,j)=>j%4===0&&v>24);
      })}""",data)
    assert result==[True]*4,result
    page.reload()
    dialog("records")
    page.click('[data-load="0"]')
    expect(page.locator(".world canvas")).to_have_count(4)
    expect(page.locator("#world-state")).to_have_text("FROZEN")
    print("PASS selected historical moment, 4 pixel-identical worlds, active cell, persistent save",flush=True)
    assert not errors, errors
    browser.close()
