# Deploy (server with Docker, domain pointing to it)
1. cp .env.example .env and fill it. MDK_FILE_KEY: `openssl rand -base64 32` (back it up; without it uploads cannot be read).
2. docker compose up -d --build
3. Razorpay webhook: https://DOMAIN/api/webhook/razorpay (events: payment.captured, payment.failed, refund.processed)
4. Admin: UPDATE users SET role='ADMIN' WHERE email='...';
5. Backup daily: docker compose exec db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" maha_digital_kisan' > backup.sql  (also copy the uploads volume)
Optional virus scan needs ClamAV added to the image, then MDK_CLAMSCAN=true.

## Backup
`sh scripts/backup.sh` saves the database and uploads. `sh scripts/restore.sh backups/<folder>` restores them.
Copy backups off the server and keep `.env` somewhere safe and separate.
