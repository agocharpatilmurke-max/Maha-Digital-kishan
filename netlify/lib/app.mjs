// MAHA DIGITAL KISAN server for Netlify Functions + Netlify Blobs.
import { randomBytes, randomUUID, randomInt, scryptSync, timingSafeEqual, createHash, createHmac, createCipheriv, createDecipheriv } from "node:crypto";

export const blobStore = (s) => ({
  read: (key) => s.getWithMetadata(key, { type: "json" }), // {data, etag} | null
  write: async (key, value, options) => (await s.setJSON(key, value, options)).modified,
  putBytes: (key, bytes) => s.set(key, new Blob([bytes])),
  getBytes: async (key) => { const b = await s.get(key, { type: "arrayBuffer" }); return b && Buffer.from(b); },
  keys: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key),
  remove: (key) => s.delete(key),
});

const TYPES = { FARMER_ID: "शेतकरी सेवा कार्ड", MAHA_ID: "महा सेवा कार्ड", BACHAT_GAT: "बचत गट सेवा कार्ड" };
const FIELDS = ["fullName", "guardianName", "dob", "mobile", "address", "village", "taluka", "district", "state", "pincode", "farmerReference", "landInfo"];
const MAX_FILE = 4 * 1024 * 1024;
const sha = (v) => createHash("sha256").update(v).digest("hex");
const now = () => new Date().toISOString();
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hashPassword = (p, salt = randomBytes(16).toString("hex")) => salt + ":" + scryptSync(p, salt, 64).toString("hex");
const checkPassword = (p, stored) => !!stored && same(hashPassword(p, stored.split(":")[0]), stored);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });
const file = (body, type, name) => new Response(body, { headers: { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(name ? { "Content-Disposition": `attachment; filename=${name}` } : {}) } });

export function createApp({ store, env, qr, fetcher = fetch }) {
  const get = async (key) => (await store.read(key))?.data ?? null;
  // Safe read-modify-write: retries if someone else wrote in between.
  async function mutate(key, change, initial = null) {
    for (let i = 0; i < 8; i++) {
      const cur = await store.read(key);
      if (!cur && initial === null) throw new Fail(404, "Not found");
      const data = cur ? cur.data : structuredClone(initial);
      const result = await change(data);
      if (await store.write(key, data, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true })) return result;
    }
    throw new Fail(503, "Busy, try again");
  }
  const userKey = (id) => "u/" + id;
  const idFor = (email) => sha(email).slice(0, 32);
  const log = (u, event) => { u.activity.unshift({ event, created: now() }); u.activity.length = Math.min(u.activity.length, 30); };
  const notify = (u, message) => { u.notifications.unshift({ message, created: now() }); u.notifications.length = Math.min(u.notifications.length, 30); };
  const newUser = (email, password, fullName = "", role = "FARMER") => ({
    id: idFor(email), email, password: hashPassword(password), role, disabled: false, verified: false, version: 1,
    profile: { ...Object.fromEntries(FIELDS.map((f) => [f, ""])), fullName, state: "Maharashtra", photo: "" },
    orders: [], documents: [], notifications: [], tickets: [], activity: [], codes: {}, fails: { n: 0, until: 0 }, created: now(),
  });

  const mailReady = () => !!(env.MDK_MAIL_FROM && env.MDK_MAIL_API_KEY);
  async function sendMail(to, subject, text) {
    const r = await fetcher("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": env.MDK_MAIL_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ sender: { email: env.MDK_MAIL_FROM }, to: [{ email: to }], subject, textContent: text }) });
    if (!r.ok) throw new Fail(502, "Could not send email");
  }
  async function sendCode(u, kind, subject) {
    if ((u.codes[kind]?.sent ?? 0) > Date.now() - 60000) throw new Fail(429, "Wait a minute");
    const code = String(randomInt(1000000)).padStart(6, "0");
    await mutate(userKey(u.id), (x) => { x.codes[kind] = { hash: hashPassword(code), expires: Date.now() + 600000, sent: Date.now(), tries: 0 }; });
    await sendMail(u.email, subject, `Your code is ${code}. It expires in 10 minutes.`);
  }
  async function useCode(id, kind, code) {
    const ok = await mutate(userKey(id), (u) => {
      const c = u.codes[kind];
      if (!c || c.expires < Date.now() || ++c.tries > 5) return false;
      if (!checkPassword(String(code), c.hash)) return false;
      delete u.codes[kind]; return true;
    });
    if (!ok) throw new Fail(400, "Wrong or expired code");
  }

  async function startSession(u, url) {
    const token = randomBytes(32).toString("hex");
    await store.write("s/" + sha(token), { uid: u.id, version: u.version, expires: Date.now() + 7 * 864e5 });
    return { "Set-Cookie": `mdk=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${url.protocol === "https:" ? "; Secure" : ""}` };
  }
  const token = (req) => req.headers.get("cookie")?.match(/(?:^|;\s*)mdk=([a-f0-9]{64})/)?.[1];
  async function current(req) {
    const t = token(req), s = t && (await get("s/" + sha(t)));
    const u = s && s.expires > Date.now() && (await get(userKey(s.uid)));
    if (!u || u.disabled || u.version !== s.version) throw new Fail(401, "Sign in first");
    return u;
  }
  const allUsers = async () => (await Promise.all((await store.keys("u/")).map(get))).filter(Boolean);

  function encryptionKey() {
    const secret = env.MDK_FILE_KEY ?? "";
    if (secret.length < 32) throw new Fail(503, "File storage is not set up");
    return createHash("sha256").update(secret).digest();
  }
  const seal = (b) => { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", encryptionKey(), iv); const d = Buffer.concat([c.update(b), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); };
  const open = (b) => { const d = createDecipheriv("aes-256-gcm", encryptionKey(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };

  async function findOrder(cardId) {
    const ref = await get("c/" + cardId), u = ref && (await get(userKey(ref.uid)));
    const order = u?.orders.find((o) => o.orderId === ref.orderId);
    return order ? { u, order } : null;
  }
  const publicOrder = (o) => ({ orderId: o.orderId, type: o.type, status: o.status, amount: "1800", created: o.created, paidAt: o.paidAt ?? "",
    cardId: o.card?.id ?? "", cardNo: o.card?.no ?? "", issued: o.card?.issued ?? "", revoked: o.card?.revoked ? "yes" : "",
    holder: o.card?.holder ?? "", farmerReference: o.card?.farmerReference ?? "", village: o.card?.village ?? "", taluka: o.card?.taluka ?? "", district: o.card?.district ?? "" });
  const snapshot = (u) => ({ holder: u.profile.fullName, guardian: u.profile.guardianName, village: u.profile.village, taluka: u.profile.taluka, district: u.profile.district, photo: u.profile.photo, dob: u.profile.dob, farmerReference: u.profile.farmerReference, landInfo: u.profile.landInfo });

  async function cardPage(u, o, url) {
    const c = o.card;
    let photo = "";
    if (c.photo) { const d = u.documents.find((x) => x.id === c.photo); if (d) photo = `data:${d.type};base64,${open(await store.getBytes("f/" + u.id + "/" + d.id)).toString("base64")}`; }
    const code = await qr(`${env.MDK_BASE_URL || url.origin}/index.html?id=${c.id}`);
    const logo = `${url.origin}/assets/logos/${o.type === "MAHA_ID" ? "maha" : "farmer"}.svg`;
    const dob = c.dob ? c.dob.split("-").reverse().join("-") : "";
    const rows = (list) => list.filter(([, v]) => v).map(([k, v]) => `<p><span>${k}</span><b>${esc(v)}</b></p>`).join("");
    return `<!doctype html><html lang="mr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>सेवा कार्ड ${esc(c.no)}</title>
<style>body{font-family:system-ui,"Noto Sans Devanagari",sans-serif;background:#eef5ec;margin:0;padding:12px;color:#10301f;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.c{width:86mm;height:54mm;box-sizing:border-box;margin:10px auto;border-radius:3.5mm;overflow:hidden;position:relative;background:linear-gradient(145deg,#fff 45%,#e6f4de);box-shadow:0 8px 22px #0d4a2b40;border:.5mm solid #d99a0b;font-size:7pt;line-height:1.3}
header{display:flex;align-items:center;gap:2mm;height:11mm;padding:0 3mm;color:#fff;background:linear-gradient(120deg,#052e1b,#167a40);border-bottom:.9mm solid #f5b301}header img{width:9mm;height:9mm}header b{font-size:9.5pt;display:block}header small{color:#ffd66b;font-size:6.5pt}
.r{display:flex;gap:3mm;padding:2mm 3mm 0}.ph{width:19mm;height:25mm;object-fit:cover;border:.5mm solid #d99a0b;border-radius:2mm;background:#dfe9da;flex:none}
p{margin:0 0 .7mm;display:flex;gap:1.5mm}p span{color:#4d6b57;flex:none;min-width:12mm}
.id{position:absolute;left:0;right:0;bottom:4.2mm;background:#0d4a2b;color:#fff;display:flex;justify-content:space-between;padding:.8mm 3mm;font-weight:700;letter-spacing:.3px}.id span{color:#ffd66b}
.n{position:absolute;bottom:.8mm;left:3mm;right:3mm;font-size:6pt;text-align:center;color:#a3261b}svg{width:25mm;height:25mm;flex:none}.w{position:absolute;right:-7mm;bottom:2mm;width:34mm;opacity:.08}
nav{text-align:center}button,a{font:inherit;padding:10px 16px;border-radius:8px;border:0;background:#0d4a2b;color:#fff;text-decoration:none;margin:4px;display:inline-block}@media print{body{background:#fff;padding:0}nav{display:none}.c{box-shadow:none;break-inside:avoid}}</style>
<nav><button onclick="print()">प्रिंट / PDF जतन करा</button><a href="/index.html#cards">परत</a></nav>
<div class="c"><header><img alt="" src="${logo}"><div><b>${TYPES[o.type]}</b><small>MAHA DIGITAL KISAN • खाजगी सेवा</small></div></header><div class="r">${photo ? `<img class="ph" alt="फोटो" src="${photo}">` : '<div class="ph"></div>'}<div>${rows([["नाव", c.holder], ["जन्म", dob], ["वडील/पती", c.guardian], ["गाव", c.village], ["तालुका", c.taluka], ["जिल्हा", c.district]])}</div></div><div class="id"><span>कार्ड क्र.</span>${esc(c.no)}</div><div class="n">खाजगी सेवा कार्ड. शासकीय ओळखपत्र नाही.</div></div>
<div class="c"><header><img alt="" src="${logo}"><div><b>कार्ड तपशील</b><small>दिनांक: ${esc(c.issued.slice(0, 10))}</small></div></header><img class="w" alt="" src="${logo}"><div class="r">${code}<div>${rows([["Farmer ID संदर्भ", c.farmerReference], ["जमीन", c.landInfo]])}<p>तपासणीसाठी QR स्कॅन करा.</p></div></div><div class="n">हा शासकीय दस्तऐवज नाही. Not a government document.</div></div></html>`;
  }

  async function createOrder(u, type) {
    if (!TYPES[type]) throw new Fail(400, "Invalid card type");
    const order = await mutate(userKey(u.id), (x) => {
      const p = x.profile;
      if (!p.fullName || !p.village || !p.taluka || !p.district) throw new Fail(422, "Complete your profile first");
      if (x.orders.some((o) => o.type === type && o.status === "SUCCESS")) throw new Fail(409, "You already have this card");
      let o = x.orders.find((o) => o.type === type && o.status === "PENDING");
      if (!o) { o = { orderId: randomUUID(), type, status: "PENDING", providerOrderId: "", created: now() }; x.orders.unshift(o); log(x, "ORDER_CREATED"); }
      return { ...o };
    });
    const key = env.RAZORPAY_KEY_ID, secret = env.RAZORPAY_KEY_SECRET;
    if (!order.providerOrderId && key && secret) {
      const r = await fetcher("https://api.razorpay.com/v1/orders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(key + ":" + secret).toString("base64") },
        body: JSON.stringify({ amount: 1800, currency: "INR", receipt: order.orderId }) });
      if (!r.ok) throw new Fail(502, "Payment company did not respond");
      order.providerOrderId = (await r.json()).id;
      await store.write("rz/" + order.providerOrderId, { uid: u.id, orderId: order.orderId });
      await mutate(userKey(u.id), (x) => { x.orders.find((o) => o.orderId === order.orderId).providerOrderId = order.providerOrderId; });
    }
    return json({ orderId: order.orderId, providerOrderId: order.providerOrderId, keyId: key ?? "", amount: "18.00", currency: "INR", status: "PENDING" }, 201);
  }

  async function webhook(req) {
    const body = Buffer.from(await req.arrayBuffer()), secret = env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !same(createHmac("sha256", secret).update(body).digest("hex"), req.headers.get("x-razorpay-signature") ?? "")) throw new Fail(403, "Bad signature");
    const data = JSON.parse(body), pay = data.payload?.payment?.entity ?? {}, event = data.event;
    if (!["payment.captured", "payment.failed", "refund.processed"].includes(event) || !pay.order_id) return json({ ok: true });
    const amount = event === "refund.processed" ? data.payload?.refund?.entity?.amount : pay.amount;
    const ref = await get("rz/" + pay.order_id);
    if (ref && amount === 1800 && pay.currency === "INR" && event !== "payment.failed") {
      const n = await mutate("counter", (c) => ++c.n, { n: 0 });
      const cardId = randomUUID();
      const issued = await mutate(userKey(ref.uid), (u) => {
        const o = u.orders.find((o) => o.orderId === ref.orderId);
        if (event === "payment.captured" && o?.status === "PENDING") {
          Object.assign(o, { status: "SUCCESS", paidAt: now(), paymentId: pay.id, card: { id: cardId, no: "MDK-" + String(n).padStart(6, "0"), issued: now(), revoked: false, ...snapshot(u) } });
          notify(u, "पेमेंट मिळाले. तुमचे सेवा कार्ड तयार आहे."); return true;
        }
        if (event === "refund.processed" && o?.status === "SUCCESS" && o.paymentId === pay.id) { o.status = "REFUNDED"; notify(u, "तुमचे ₹18 परत केले आहेत. कार्ड आता वैध नाही."); }
        return false;
      });
      if (issued) await store.write("c/" + cardId, ref);
    }
    await store.write("p/" + sha(body), { event, orderRef: pay.order_id, paymentRef: pay.id ?? "", rupees: (amount ?? 0) / 100, created: now() }, { onlyIfNew: true });
    return json({ ok: true });
  }

  async function admin(req, url, path, body) {
    const me = await current(req);
    if (me.role !== "ADMIN") throw new Fail(403, "Admin access required");
    const users = await allUsers();
    const orders = users.flatMap((u) => u.orders);
    if (path === "admin/report") {
      const days = { week: 7, month: 30 }[url.searchParams.get("range")] ?? 1;
      const rows = orders.filter((o) => Date.parse(o.created) > Date.now() - days * 864e5).map((o) => [o.orderId, o.type, o.status, 18, o.created, o.paidAt ?? ""].join(","));
      return file(["order,card,status,amount,created,verified", ...rows].join("\n"), "text/csv;charset=UTF-8", "report.csv");
    }
    if (path === "admin/data") {
      const payments = (await Promise.all((await store.keys("p/")).map(get))).filter(Boolean).sort((a, b) => b.created.localeCompare(a.created));
      const paid = orders.filter((o) => o.status === "SUCCESS").length;
      return json({
        stats: [{ users: users.length, farmers: users.length, orders: orders.length, paid, pending: orders.filter((o) => o.status === "PENDING").length, failedPayments: payments.filter((p) => p.event === "payment.failed").length,
          amountRupees: paid * 18, downloads: users.reduce((a, u) => a + (u.downloads ?? 0), 0), scans: users.reduce((a, u) => a + u.documents.length, 0) }],
        users: users.slice(0, 50).map((u) => ({ id: u.id, email: u.email, name: u.profile.fullName, role: u.role, status: u.disabled ? "DISABLED" : "ACTIVE" })),
        cards: orders.filter((o) => o.card).slice(0, 50).map((o) => ({ id: o.card.id, name: o.card.holder, type: o.type, status: o.card.revoked ? "REVOKED" : "ACTIVE" })),
        payments: payments.slice(0, 50),
        tickets: users.flatMap((u) => u.tickets.map((t) => ({ id: u.id + ":" + t.id, email: u.email, kind: t.kind, message: t.message, reply: t.reply, status: t.status }))).slice(0, 50),
        audit: users.flatMap((u) => u.activity.map((a) => ({ user: u.email, event: a.event, created: a.created }))).sort((a, b) => b.created.localeCompare(a.created)).slice(0, 50),
      });
    }
    const { action, id = "", text = "" } = body;
    if (["revoke", "restore", "reissue"].includes(action)) {
      const ref = await get("c/" + id);
      if (!ref) throw new Fail(400, "Nothing changed");
      await mutate(userKey(ref.uid), (u) => {
        const card = u.orders.find((o) => o.orderId === ref.orderId).card;
        if (action === "reissue") { Object.assign(card, snapshot(u)); notify(u, "तुमचे सेवा कार्ड नव्या माहितीसह पुन्हा दिले आहे."); }
        else { card.revoked = action === "revoke"; if (card.revoked) notify(u, "तुमचे सेवा कार्ड रद्द केले आहे. मदतीसाठी संपर्क करा."); }
      });
    } else if (action === "disable" || action === "enable") {
      await mutate(userKey(String(id)), (u) => { if (u.role !== "ADMIN") u.disabled = action === "disable"; });
    } else if (action === "reply" && String(text).trim()) {
      const [uid, tid] = String(id).split(":");
      await mutate(userKey(uid), (u) => { const t = u.tickets.find((t) => t.id === tid); if (!t) throw new Fail(400, "Nothing changed"); t.reply = String(text).slice(0, 1000); t.status = "CLOSED"; notify(u, "तुमच्या मदत विनंतीला उत्तर आले आहे."); });
    } else throw new Fail(400, "Nothing changed");
    await mutate(userKey(me.id), (u) => log(u, "ADMIN_" + action.toUpperCase()));
    return json({ ok: true });
  }

  async function documents(req, url, u) {
    if (req.method === "GET") {
      const d = u.documents.find((x) => x.id === url.searchParams.get("id"));
      if (!d) throw new Fail(404, "Not found");
      return file(open(await store.getBytes(`f/${u.id}/${d.id}`)), d.type, "document." + (d.type.endsWith("pdf") ? "pdf" : d.type.endsWith("png") ? "png" : "jpg"));
    }
    const f = (await req.formData()).get("file");
    if (!f || typeof f === "string") throw new Fail(400, "No file");
    if (f.size > MAX_FILE) throw new Fail(413, "File too large");
    const bytes = Buffer.from(await f.arrayBuffer()), head = bytes.subarray(0, 4).toString("hex");
    const type = head.startsWith("ffd8ff") ? "image/jpeg" : head === "89504e47" ? "image/png" : head === "25504446" ? "application/pdf" : null;
    if (!type) throw new Fail(400, "Only PDF, JPG or PNG");
    const photo = url.searchParams.get("photo") === "1" && type !== "application/pdf";
    const hash = sha(bytes), existing = u.documents.find((d) => d.hash === hash);
    if (existing && !photo) throw new Fail(409, "Already saved");
    if (!existing && u.documents.length >= 30) throw new Fail(429, "Document limit reached");
    const id = existing?.id ?? randomUUID();
    if (!existing) await store.putBytes(`f/${u.id}/${id}`, seal(bytes));
    await mutate(userKey(u.id), (x) => {
      if (!existing) { x.documents.unshift({ id, name: String(f.name || "scan").slice(0, 120), type, hash, status: "UPLOADED", created: now() }); log(x, "DOCUMENT_SAVED"); }
      if (photo) x.profile.photo = id;
    });
    return json({ ok: true }, 201);
  }

  async function route(req) {
    const url = new URL(req.url), path = url.pathname.replace(/^\/api\//, "").replace(/\/$/, ""), method = req.method;
    if (path === "webhook/razorpay" && method === "POST") return webhook(req);
    if (method === "POST" && req.headers.get("x-requested-with") !== "mdk") throw new Fail(403, "Forbidden");
    if (path === "documents") return documents(req, url, await current(req));
    const body = method === "POST" ? await req.json().catch(() => ({})) : {};
    const email = String(body.email ?? "").trim().toLowerCase(), password = String(body.password ?? "");

    if (path === "register" && method === "POST") {
      const name = String(body.fullName ?? "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 150 || password.length < 10 || password.length > 100 || name.length < 2) throw new Fail(400, "Check the details");
      if (email === env.MDK_ADMIN_EMAIL?.toLowerCase()) throw new Fail(409, "Email already registered");
      const u = newUser(email, password, name.slice(0, 160));
      for (const f of ["guardianName", "mobile", "village", "taluka", "district"]) u.profile[f] = String(body[f] ?? "").trim().slice(0, 120);
      log(u, "REGISTERED");
      if (!(await store.write(userKey(u.id), u, { onlyIfNew: true }))) throw new Fail(409, "Email already registered");
      return json({ ok: true, message: "Registration successful" }, 201, await startSession(u, url));
    }
    if (path === "auth/login" && method === "POST") {
      let u = email && (await get(userKey(idFor(email))));
      if (env.MDK_ADMIN_EMAIL && env.MDK_ADMIN_PASSWORD?.length >= 10 && email === env.MDK_ADMIN_EMAIL.toLowerCase() && same(password, env.MDK_ADMIN_PASSWORD)) {
        if (!u) { u = newUser(email, password, "Admin", "ADMIN"); await store.write(userKey(u.id), u, { onlyIfNew: true }); u = await get(userKey(u.id)); }
        return json({ ok: true }, 200, await startSession(u, url));
      }
      if (!u || u.role === "ADMIN") throw new Fail(401, "Wrong email or password");
      if (u.fails.until > Date.now()) throw new Fail(429, "Too many tries");
      const ok = !u.disabled && checkPassword(password, u.password);
      await mutate(userKey(u.id), (x) => { if (ok) { x.fails = { n: 0, until: 0 }; log(x, "LOGIN"); } else if (++x.fails.n >= 8) x.fails = { n: 0, until: Date.now() + 600000 }; });
      if (!ok) throw new Fail(401, "Wrong email or password");
      return json({ ok: true }, 200, await startSession(u, url));
    }
    if (path === "auth/logout" && method === "POST") {
      if (token(req)) await store.remove("s/" + sha(token(req)));
      return json({ ok: true }, 200, { "Set-Cookie": "mdk=; Path=/; Max-Age=0" });
    }
    if (path === "reset/request" && method === "POST") {
      if (!mailReady()) throw new Fail(503, "Password reset is not available yet");
      const u = email && (await get(userKey(idFor(email))));
      if (u && u.role !== "ADMIN") await sendCode(u, "reset", "Password reset code").catch((e) => console.error("reset mail", e.message));
      return json({ ok: true });
    }
    if (path === "reset/confirm" && method === "POST") {
      const next = String(body.newPassword ?? "");
      if (!email || next.length < 10 || next.length > 100) throw new Fail(400, "Check the details");
      const u = await get(userKey(idFor(email)));
      if (!u || u.role === "ADMIN") throw new Fail(400, "Wrong or expired code");
      await useCode(u.id, "reset", body.code);
      await mutate(userKey(u.id), (x) => { x.password = hashPassword(next); x.version++; x.fails = { n: 0, until: 0 }; });
      return json({ ok: true });
    }
    if (path === "verify" && method === "GET") {
      const id = url.searchParams.get("id") ?? "", found = /^[0-9a-f-]{36}$/.test(id) && (await findOrder(id));
      if (!found) return json({ status: "NOT FOUND" }, 404);
      const { order } = found, status = order.card.revoked ? "REVOKED" : order.status === "SUCCESS" ? "VALID SERVICE RECORD" : "NOT VALID";
      return json({ status, cardType: order.type, cardNo: order.card.no, issued: order.card.issued, note: "Private record. Not a government ID." });
    }
    if (path.startsWith("admin/")) return admin(req, url, path, body);

    const u = await current(req);
    if (path === "me" && method === "GET") return json({
      user: { email: u.email, role: u.role, verified: u.verified ? "yes" : "" }, profile: { ...u.profile, photo: u.profile.photo ? "yes" : "" },
      orders: u.orders.map(publicOrder), documents: u.documents.map(({ hash, ...d }) => d), notifications: u.notifications, tickets: u.tickets, activity: u.activity,
    });
    if (path === "me" && method === "POST") {
      const p = Object.fromEntries(FIELDS.map((f) => [f, String(body[f] ?? "").trim().slice(0, 300)]));
      if (p.fullName.length < 2 || !/^(\d{10})?$/.test(p.mobile) || !/^(\d{6})?$/.test(p.pincode) || !/^(\d{4}-\d{2}-\d{2})?$/.test(p.dob)) throw new Fail(400, "Check the details");
      await mutate(userKey(u.id), (x) => { Object.assign(x.profile, p); log(x, "PROFILE_UPDATED"); });
      return json({ ok: true });
    }
    if (path === "auth/password" && method === "POST") {
      const next = String(body.newPassword ?? "");
      if (u.role === "ADMIN" || next.length < 10 || next.length > 100 || !checkPassword(String(body.oldPassword ?? ""), u.password)) throw new Fail(400, "Check the old and new password");
      await mutate(userKey(u.id), (x) => { x.password = hashPassword(next); x.version++; log(x, "PASSWORD_CHANGED"); });
      return json({ ok: true }, 200, await startSession({ ...u, version: u.version + 1 }, url));
    }
    if (path === "email" && method === "POST") {
      if (body.action === "send") { if (!mailReady()) throw new Fail(503, "Email is not set up"); await sendCode(u, "email", "Verify your email"); }
      else { await useCode(u.id, "email", body.code); await mutate(userKey(u.id), (x) => { x.verified = true; log(x, "EMAIL_VERIFIED"); }); }
      return json({ ok: true });
    }
    if (path === "orders" && method === "POST") return createOrder(u, body.cardType);
    if (path === "orders" && method === "GET") return json({ orders: u.orders.map(publicOrder) });
    if (path.startsWith("orders/") && method === "GET") {
      const o = u.orders.find((o) => o.orderId === path.slice(7));
      if (!o) throw new Fail(404, "Order not found");
      return json({ orderId: o.orderId, status: o.status, amount: "18.00", currency: "INR" });
    }
    const card = path.match(/^cards\/([0-9a-f-]+)\/download$/);
    if (card && method === "GET") {
      const o = u.orders.find((o) => o.card?.id === card[1] && o.status === "SUCCESS" && !o.card.revoked);
      if (!o) throw new Fail(403, "Verified payment required");
      const page = await cardPage(u, o, url);
      await mutate(userKey(u.id), (x) => { x.downloads = (x.downloads ?? 0) + 1; log(x, "CARD_DOWNLOADED"); });
      return file(page, "text/html; charset=utf-8");
    }
    if (path === "support" && method === "POST") {
      const message = String(body.message ?? "").trim();
      if (!["HELP", "CORRECTION", "REFUND", "DELETE"].includes(body.kind) || message.length < 5 || message.length > 1000) throw new Fail(400, "Write 5 to 1000 characters");
      await mutate(userKey(u.id), (x) => {
        if (x.tickets.filter((t) => t.status === "OPEN").length >= 5) throw new Fail(429, "Too many open requests");
        x.tickets.unshift({ id: randomUUID(), kind: body.kind, message, reply: "", status: "OPEN", created: now() }); log(x, "SUPPORT_" + body.kind);
      });
      return json({ ok: true }, 201);
    }
    throw new Fail(404, "Not found");
  }

  return async (req) => {
    try { return await route(req); }
    catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e); return json({ error: "Server error" }, 500);
    }
  };
}
