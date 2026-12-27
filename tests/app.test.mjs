import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { createApp } from "../netlify/lib/app.mjs";
import { memoryStore } from "./memory-store.mjs";

const env = { MDK_FILE_KEY: randomBytes(32).toString("base64"), RAZORPAY_KEY_ID: "rzp_test", RAZORPAY_KEY_SECRET: "s", RAZORPAY_WEBHOOK_SECRET: "hook",
  MDK_ADMIN_EMAIL: "admin@example.com", MDK_ADMIN_PASSWORD: "admin-password-1" };
const app = createApp({ store: memoryStore(), env, qr: async () => "<svg></svg>", fetcher: async () => new Response('{"id":"order_t1"}') });
const call = async (path, { body, cookie, headers = {}, raw } = {}) => {
  const r = await app(new Request("https://x.test/api/" + path, { method: body || raw ? "POST" : "GET",
    headers: { "x-requested-with": "mdk", ...(cookie ? { cookie } : {}), ...headers }, body: raw ?? (body && JSON.stringify(body)) }));
  const text = await r.text();
  return { status: r.status, text, data: text.startsWith("{") ? JSON.parse(text) : null, cookie: r.headers.get("set-cookie")?.split(";")[0] };
};

test("register, order, pay, download, verify, admin", async () => {
  const reg = await call("register", { body: { email: "a@example.com", password: "password-123", fullName: "<b>नमुना</b>" } });
  assert.equal(reg.status, 201);
  const cookie = reg.cookie;
  assert.equal((await call("register", { body: { email: "a@example.com", password: "password-123", fullName: "xx" } })).status, 409);
  assert.equal((await call("orders", { cookie, body: { cardType: "FARMER_ID" } })).status, 422);
  assert.equal((await call("me", { cookie, body: { fullName: "<b>नमुना</b>", village: "गुजरी", taluka: "बिलोली", district: "नांदेड" } })).status, 200);
  assert.equal((await call("me", { cookie })).data.profile.village, "गुजरी");

  const form = new FormData();
  form.append("file", new Blob([Buffer.from("89504e470d0a1a0a", "hex")]), "p.png");
  assert.equal((await call("documents?photo=1", { cookie, raw: form })).status, 201);
  assert.equal((await call("me", { cookie })).data.profile.photo, "yes");

  const order = await call("orders", { cookie, body: { cardType: "FARMER_ID" } });
  assert.equal(order.data.providerOrderId, "order_t1");
  const event = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_t1", amount: 1800, currency: "INR" } } } });
  assert.equal((await call("webhook/razorpay", { raw: event, headers: { "x-razorpay-signature": "bad" } })).status, 403);
  assert.equal((await call("me", { cookie })).data.orders[0].status, "PENDING");
  const sig = createHmac("sha256", "hook").update(event).digest("hex");
  for (let i = 0; i < 2; i++) assert.equal((await call("webhook/razorpay", { raw: event, headers: { "x-razorpay-signature": sig } })).status, 200);
  const me = (await call("me", { cookie })).data;
  assert.equal(me.orders[0].status, "SUCCESS");
  const id = me.orders[0].cardId;
  const card = await call(`cards/${id}/download`, { cookie });
  assert.equal(card.status, 200);
  assert.ok(card.text.includes("data:image/png;base64") && !card.text.includes("<b>नमुना"));
  assert.equal((await call(`cards/${id}/download`)).status, 401);
  assert.equal((await call("verify?id=" + id)).data.status, "VALID SERVICE RECORD");

  assert.equal((await call("admin/data", { cookie })).status, 403);
  const admin = (await call("auth/login", { body: { email: "admin@example.com", password: "admin-password-1" } })).cookie;
  assert.equal((await call("admin/data", { cookie: admin })).data.stats[0].paid, 1);
  assert.equal((await call("admin/action", { cookie: admin, body: { action: "revoke", id } })).status, 200);
  assert.equal((await call("verify?id=" + id)).data.status, "REVOKED");
  assert.equal((await call(`cards/${id}/download`, { cookie })).status, 403);
  assert.equal((await call("auth/logout", { cookie, body: {} })).status, 200);
  assert.equal((await call("me", { cookie })).status, 401);
});

test("Farmer ID text is parsed and Aadhaar is never returned", async () => {
  await import("../backend/src/main/webapp/assets/farmer-id.js");
  const text = ["नाव : नमुना", "Namuna Ramrao Shetkari", "DOB : 01-02-1990", "Mobile : 9000000001", "Aadhaar No :", "000011112222", "Farmer ID 11112222333", "Gujari, Biloli, Nanded - 431710", "Nanded Biloli Gujari 10 0.50"].join("\n");
  const got = globalThis.parseFarmerId(text, "नाव : नमुना रामराव शेतकरी\nगुजरी , बिलोली , नांदेड");
  assert.deepEqual(got, { fullName: "नमुना रामराव शेतकरी / Namuna Ramrao Shetkari", dob: "1990-02-01", mobile: "9000000001", farmerReference: "11112222333", pincode: "431710",
    village: "गुजरी", taluka: "बिलोली", district: "नांदेड", address: "गुजरी, बिलोली, नांदेड", landInfo: "गट नं. 10, क्षेत्र 0.50 हे.आर" });
  assert.ok(!JSON.stringify(got).includes("000011112222"));
});

test("Farmer ID sign-in, admin issues a card, a changed card replaces the old one", async () => {
  const env = { MDK_FILE_KEY: "k".repeat(40), MDK_ADMIN_EMAIL: "admin@example.com", MDK_ADMIN_PASSWORD: "admin-password-1" };
  const app = createApp({ store: memoryStore(), env, qr: async () => "<svg></svg>" });
  const client = () => { let cookie = ""; return async (path, body) => {
    const r = await app(new Request("http://x/api/" + path, { method: body ? "POST" : "GET", body: body && JSON.stringify(body), headers: { cookie, "x-requested-with": "mdk" } }));
    const c = r.headers.get("set-cookie"); if (c) cookie = c.split(";")[0];
    return { status: r.status, data: r.headers.get("content-type").includes("json") ? await r.json() : await r.text() };
  }; };
  const farmer = client(), admin = client();
  const reg = { farmerId: "11112222333", mobile: "9000000001", aadhaarLast4: "5678", password: "password-123", fullName: "नमुना" };
  assert.equal((await farmer("register", { ...reg, aadhaarLast4: "123456789012" })).status, 400, "full Aadhaar is refused");
  assert.equal((await farmer("register", reg)).status, 201);
  assert.equal((await client()("register", reg)).status, 409);
  assert.equal((await client()("auth/login", { farmerId: "11112222333", password: "password-123" })).status, 200);
  assert.equal((await client()("forgot", { farmerId: "11112222333", mobile: "9000000001" })).status, 200);
  const profile = { fullName: "नमुना", farmerReference: "11112222333", aadhaarLast4: "5678", mobile: "9000000001", village: "गुजरी", taluka: "बिलोली", district: "नांदेड" };
  await farmer("me", profile);
  await admin("auth/login", { farmerId: "admin@example.com", password: "admin-password-1" });
  const pay = async () => { await farmer("orders", { cardType: "FARMER_ID" }); const p = (await admin("admin/data")).data.pending[0]; assert.equal((await admin("admin/action", { action: "cash", id: p.id })).status, 200); };
  await pay();
  assert.equal((await farmer("orders", { cardType: "FARMER_ID" })).status, 409, "unchanged card is not charged twice");
  await farmer("me", { ...profile, village: "आरळी" });
  await pay();
  const orders = (await farmer("me")).data.orders;
  assert.equal(orders.filter((o) => o.cardId && !o.revoked).length, 1);
  const live = orders.find((o) => !o.revoked), old = orders.find((o) => o.revoked);
  assert.equal((await farmer(`cards/${live.cardId}/download`)).status, 200);
  assert.equal((await farmer(`cards/${old.cardId}/download`)).status, 403);
  assert.equal((await farmer("admin/action", { action: "cash", id: "x:y" })).status, 403);
});

test("Aadhaar scan keeps only the last four digits", async () => {
  await import("../web/assets/farmer-id.js?portal");
  const got = globalThis.parseAadhaar("DOB : 01/02/1990\n0000 1111 2222\nVID : 9999 8888 7777 6666");
  assert.deepEqual(got, { aadhaarLast4: "2222", dob: "1990-02-01" });
});
