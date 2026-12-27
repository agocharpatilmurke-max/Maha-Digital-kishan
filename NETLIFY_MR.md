# Netlify वर वेबसाइट सुरू करणे
1. https://app.netlify.com/start उघडा, **GitHub** निवडा आणि `Maha-Digital-kishan` repository निवडा.
2. सेटिंग बदलू नका (netlify.toml मधून आपोआप येतात). **Deploy** दाबा.
3. **Site configuration → Environment variables** मध्ये भरा, मग पुन्हा Deploy करा:

| नाव | कशासाठी |
|---|---|
| `MDK_FILE_KEY` | कागदपत्र/फोटो upload (32 random bytes, base64: `openssl rand -base64 32`) |
| `MDK_ADMIN_EMAIL`, `MDK_ADMIN_PASSWORD` | ॲडमिन लॉगिन (किमान 10 अक्षरे) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | पेमेंट. Webhook: `https://<site>/api/webhook/razorpay` |
| `MDK_MAIL_API_KEY`, `MDK_MAIL_FROM` | ईमेल कोड (Brevo) |

खऱ्या keys GitHub वर कधीही टाकू नका.
