# MAHA DIGITAL KISAN — PWA + Java backend starter

This package is a runnable **development foundation**, not a production-certified government service.
It includes an installable PWA interface, Java 17 / Jakarta Servlet backend, MySQL schema,
farmer registration, document upload, card preview workflow, payment-order records, a locked
download route, admin summary endpoint, bilingual UI scaffolding, and the supplied logo references.

## Important scope and safety notes

- The platform is an independent private service unless the operator obtains written authorization.
  Do not imply that its generated cards are official government identity documents.
- Government and AgriStack marks were removed in v7. Use only artwork you own or are authorised to use.
- The fixed service amount is INR 18 per card order. The backend creates an order for exactly INR 18.
- **No live payment gateway is connected.** The payment endpoint remains pending until a real
  eligible merchant account and provider integration are configured by an eligible adult/business
  operator. A QR scan or uploaded screenshot is never accepted as proof of payment.
- Payment success must be set only after provider-side API verification or a verified signed webhook.
  Never expose provider secret keys in frontend code or commit them to source control.
- OCR/photo extraction is represented by a review-first interface. A real OCR engine and tested
  document-specific extraction pipeline still need to be integrated. Users must confirm extracted data.
- Do not upload real Aadhaar or other sensitive identity documents during development. Use fictional
  sample data and redacted test documents.
- This package has not been deployed to a production server or independently penetration-tested.

## Requirements

- Java 17+
- Maven 3.9+
- Apache Tomcat 10.1+
- MySQL 8+
- HTTPS for camera access and production deployment

## Run locally

1. Create a MySQL database and run `database/schema.sql`.
2. Copy `backend/src/main/resources/db.properties.example` to `db.properties` and configure
   a dedicated local database user. Do not use a root account.
3. From `backend/`, run `mvn clean package`.
4. Deploy `target/maha-digital-kisan.war` to Tomcat 10.1.
5. Open `http://localhost:8080/maha-digital-kisan/`.
6. Camera access requires HTTPS or localhost. PWA installation also requires HTTPS in production.

## PWA

- `manifest.webmanifest` defines app name, theme and icons.
- `service-worker.js` caches the app shell and static assets.
- Sensitive farmer data, payment pages and API responses are not cached offline.

## API routes

- `POST /api/register` — create farmer account/profile (basic validation)
- `POST /api/orders` — create a fixed INR 18 card order
- `GET /api/orders/{id}` — read current order status for the signed-in session
- `GET /api/cards/{id}/download` — download only when order is provider-verified as paid
- `GET /api/admin/summary` — admin-only aggregate counts

The current auth/session layer is a starter. Before production, add verified account recovery,
MFA for administrators, rate limiting, strict CSRF protection for all state-changing routes,
security headers, malware scanning, encrypted document storage, retention/deletion workflows,
backups, monitoring and an independent security review.

## Branding assets

App icons are in `src/main/webapp/assets/icons/`.
