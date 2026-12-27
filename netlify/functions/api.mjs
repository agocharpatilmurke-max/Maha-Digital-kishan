import { getStore } from "@netlify/blobs";
import QRCode from "qrcode";
import { createApp, blobStore } from "../lib/app.mjs";

let app;
export default async (request, context) => {
  app ??= createApp({
    store: blobStore(getStore({ name: "mdk", consistency: "strong" })),
    env: process.env,
    qr: (text) => QRCode.toString(text, { type: "svg", margin: 0 }),
  });
  return app(request, context);
};
export const config = { path: "/api/*" };
