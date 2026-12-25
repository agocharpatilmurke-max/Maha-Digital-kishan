USE maha_digital_kisan;
ALTER TABLE users ADD COLUMN disabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE farmer_profiles ADD COLUMN dob DATE NULL, ADD COLUMN address VARCHAR(300), ADD COLUMN land_info VARCHAR(300);
ALTER TABLE documents ADD COLUMN sha256 CHAR(64) NULL, ADD UNIQUE KEY uq_doc_hash(user_id,sha256);
ALTER TABLE farmer_cards ADD COLUMN holder_name VARCHAR(160), ADD COLUMN guardian_name VARCHAR(160), ADD COLUMN village VARCHAR(120),
 ADD COLUMN taluka VARCHAR(120), ADD COLUMN district VARCHAR(120), ADD COLUMN photo_path VARCHAR(500), ADD COLUMN revoked_at TIMESTAMP NULL;
UPDATE farmer_cards c JOIN farmer_profiles p ON p.user_id=c.user_id SET c.holder_name=p.full_name,c.guardian_name=p.guardian_name,c.village=p.village,c.taluka=p.taluka,c.district=p.district,c.photo_path=p.photo_path WHERE c.holder_name IS NULL;
CREATE TABLE payment_events (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, event_key CHAR(64) NOT NULL UNIQUE, event_type VARCHAR(60) NOT NULL,
 provider_order_id VARCHAR(160), provider_payment_id VARCHAR(160), amount_paise INT, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE qr_verification_logs (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, public_card_id CHAR(36) NOT NULL, result VARCHAR(20) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE notifications (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL, message VARCHAR(300) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id));
CREATE TABLE support_tickets (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL, kind ENUM('HELP','CORRECTION','REFUND','DELETE') NOT NULL,
 message VARCHAR(1000) NOT NULL, reply VARCHAR(1000), status ENUM('OPEN','CLOSED') NOT NULL DEFAULT 'OPEN', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id));
