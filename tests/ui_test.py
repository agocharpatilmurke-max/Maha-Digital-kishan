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

        page.click('nav a[href="#scanner"]')
        page.set_input_files("#file", "backend/src/main/webapp/assets/icons/icon-192.png")
        page.click("#upload")
        expect(page.locator("#toast")).to_contain_text("✅", timeout=15000)
        page.reload()
        expect(page.locator("#docs a")).to_have_count(1)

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
