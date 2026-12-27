"""Real browser against the real app and database (run by GitHub Actions)."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE", "http://localhost:8080/")

with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []
    for name, size in (("mobile", (390, 800)), ("desktop", (1280, 800))):
        page = browser.new_context(viewport={"width": size[0], "height": size[1]}).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + "#register")
        form = page.locator("#register form")
        form.locator("[name=fullName]").fill("नमुना शेतकरी")
        form.locator("[name=email]").fill(f"{name}@example.com")
        form.locator("[name=password]").fill("ui-password-123")
        form.locator("[type=checkbox]").check()
        form.locator("button").click()
        expect(page.locator("#profile")).to_be_visible()
        expect(page.locator("#profile [name=fullName]")).to_have_value("नमुना शेतकरी")

        for field, value in (("village", "गुजरी"), ("taluka", "बिलोली"), ("district", "नांदेड")):
            page.locator(f"#profile [name={field}]").fill(value)
        page.locator("#profile button").click()
        expect(page.locator("#profile [role=status]")).to_contain_text("✅")
        page.reload()
        expect(page.locator("#profile [name=village]")).to_have_value("गुजरी")

        # synthetic Farmer-ID-like PDF: no real person's data
        maker = browser.new_page()
        maker.set_content("<canvas id=c width=120 height=170></canvas><script>const g=c.getContext('2d');g.fillStyle='#964';g.fillRect(0,0,120,170)</script>")
        face = maker.evaluate("c.toDataURL('image/png')")
        maker.set_content(f"<body style='font:20px sans-serif'><img src='{face}' style='width:110px;height:156px'><p>Name : Namuna Ramrao Shetkari</p><p>DOB : 01-02-1990</p><p>Mobile : 9000000001</p><p>Farmer ID 11112222333</p><p>Gujari, Biloli, Nanded - 431710</p>")
        sample = maker.pdf()
        maker.close()
        page.set_input_files("#idPdf", files=[{"name": "sample.pdf", "mimeType": "application/pdf", "buffer": sample}])
        expect(page.locator("#idMsg")).to_contain_text("✅", timeout=90000)
        expect(page.locator("#profile [name=farmerReference]")).to_have_value("11112222333")
        expect(page.locator("#profile [name=dob]")).to_have_value("1990-02-01")
        expect(page.locator("#idMsg")).to_contain_text("फोटो जतन झाला")

        page.click('nav a[href="#scanner"]')
        page.set_input_files("#file", "backend/src/main/webapp/assets/icons/icon-192.png")
        page.click("#upload")
        expect(page.locator("#toast")).to_contain_text("✅", timeout=15000)
        page.reload()
        expect(page.locator("#docs a")).to_have_count(2)

        page.click('nav a[href="#cards"]')
        page.click("#pay")
        # no payment keys in CI: the app must say that no money was taken
        expect(page.locator("#payMsg")).to_contain_text("पैसे घेतलेले नाहीत")

        page.click("#lang")
        expect(page.locator('nav a[href="#cards"]')).to_contain_text("My Cards")
        assert not page.evaluate("document.documentElement.scrollWidth > innerWidth"), name + " overflow"
        assert page.evaluate("navigator.serviceWorker.ready.then(r => !!r.active)"), "service worker"
        manifest = page.request.get(BASE + "manifest.webmanifest")
        assert manifest.ok and manifest.json()["icons"], "manifest"
        page.screenshot(path=f"ui-{name}.png", full_page=True)
        print(name, "ui ok")
    assert not errors, errors
    browser.close()
