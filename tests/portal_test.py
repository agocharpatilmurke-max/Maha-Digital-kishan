"""Browser test of the Farmer ID portal (register, apply, pending, admin issues, download, verify)."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE", "http://localhost:8888/")
PDF = os.environ.get("PDF", "1") == "1"  # needs internet for PDF.js

def face_png(browser):
    p = browser.new_page()
    p.set_content("<canvas id=c width=120 height=160></canvas><script>const g=c.getContext('2d');g.fillStyle='#cfe4fb';g.fillRect(0,0,120,160);g.fillStyle='#8a5a3b';g.beginPath();g.arc(60,60,34,0,7);g.fill();g.fillStyle='#fff';g.fillRect(20,105,80,55)</script>")
    url = p.evaluate("c.toDataURL('image/png')")
    data = p.locator("#c").screenshot()
    p.close()
    return url, data

with sync_playwright() as p:
    browser = p.chromium.launch()
    face_url, face = face_png(browser)
    errors = []
    for n, (name, size) in enumerate((("mobile", (390, 844)), ("desktop", (1280, 800)))):
        fid = f"1111222233{n}"
        context = browser.new_context(viewport={"width": size[0], "height": size[1]}, service_workers="block", reduced_motion="reduce")
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        shot = lambda s: page.screenshot(path=f"portal-{name}-{s}.png", full_page=True)
        page.goto(BASE)
        expect(page.locator("#login")).to_be_visible()
        shot("1-login")
        page.click('#login a[href="#register"]')
        f = page.locator("#regForm")
        page.set_input_files("#regPhoto", files=[{"name": "f.png", "mimeType": "image/png", "buffer": face}])
        for k, v in (("fullName", "नमुना शेतकरी"), ("farmerId", fid), ("aadhaarLast4", "5678"), ("mobile", "9000000001"), ("password", "ui-password-123")):
            f.locator(f"[name={k}]").fill(v)
        shot("2-register")
        f.locator("[type=checkbox]").check()
        f.locator("button.btn").click()
        expect(page.locator("#home")).to_be_visible()
        shot("3-home")

        page.click('#home a[href="#apply"]')
        if PDF:
            maker = browser.new_page()
            maker.set_content(f"<body style='font:20px sans-serif'><img src='{face_url}' style='width:120px;height:160px'><p>Name : Namuna Ramrao Shetkari</p><p>DOB : 01-02-1990</p><p>Mobile : 9000000001</p><p>Farmer ID {fid}</p><p>Gujari, Biloli, Nanded - 431710</p>")
            sample = maker.pdf()
            maker.close()
            page.set_input_files("#idPdf", files=[{"name": "s.pdf", "mimeType": "application/pdf", "buffer": sample}])
            expect(page.locator("#idMsg")).to_contain_text("✅", timeout=90000)
            expect(page.locator("#applyForm [name=dob]")).to_have_value("1990-02-01")
        for k, v in (("dob", "1990-02-01"), ("village", "गुजरी"), ("taluka", "बिलोली"), ("district", "नांदेड"), ("landInfo", "2.50 हेक्टर")):
            page.locator(f"#applyForm [name={k}]").fill(v)
        expect(page.locator("#cPhoto")).to_have_class("ok")
        expect(page.locator("#cId")).to_have_class("ok")
        shot("4-apply")
        page.click("#applyForm button.btn")
        expect(page.locator("#pay")).to_be_visible()
        shot("5-payment")
        page.click("#payBtn")
        expect(page.locator("#upiQr svg")).to_be_visible()  # owner's UPI QR; no Razorpay keys in tests
        page.fill("#utrForm [name=utr]", "123456789012")
        page.click("#utrForm button.btn")
        expect(page.locator("#payMsg")).to_contain_text("UTR मिळाला")
        shot("5b-upi")

        admin = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block", reduced_motion="reduce").new_page()
        admin.on("pageerror", lambda e: errors.append(str(e)))
        admin.on("dialog", lambda d: d.accept())
        admin.goto(BASE)
        admin.click('a[href="#adminlogin"]')
        admin.fill("#adminForm [name=email]", os.environ.get("ADMIN_EMAIL", "admin@example.com"))
        admin.fill("#adminForm [name=password]", os.environ.get("ADMIN_PASSWORD", "admin-password-1"))
        admin.click("#adminForm button.btn")
        expect(admin.locator("#stats div")).to_have_count(8)
        expect(admin.locator("#aPending")).to_contain_text("UTR 123456789012")
        admin.locator("#aPending button").first.click()
        expect(admin.locator("#toast")).to_contain_text("✅")
        expect(admin.locator("#stats")).to_contain_text("Cards")
        admin.screenshot(path=f"portal-{name}-9-admin.png", full_page=True)

        page.goto(BASE + "#cards")
        page.reload()
        link = page.locator("#myCards a")
        expect(link).to_have_count(1)
        shot("6-cards")
        link.click()
        expect(page.locator("svg.c")).to_have_count(2)
        expect(page.locator("body")).to_contain_text("**** **** 5678")
        page.wait_for_load_state("networkidle")
        shot("7-card")
        page.goto(BASE + "#home")
        expect(page.locator("#home")).to_be_visible()  # wait for the session to load before tapping
        page.click("#menu")
        expect(page.locator("#drawer")).to_be_visible()
        shot("8-menu")
        page.mouse.click(size[0] - 5, 400)
        page.click("#lang")
        expect(page.locator("#title")).to_have_text("Farmer Dashboard")
        assert not page.evaluate("document.documentElement.scrollWidth > innerWidth"), name + " overflow"
        print(name, "portal ok")
    assert not errors, errors
    browser.close()
