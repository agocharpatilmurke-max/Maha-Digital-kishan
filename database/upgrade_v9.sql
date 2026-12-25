USE maha_digital_kisan;
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMP NULL;
CREATE TABLE email_codes (
 user_id BIGINT PRIMARY KEY, code_hash VARCHAR(100) NOT NULL, expires_at DATETIME NOT NULL, tries INT NOT NULL DEFAULT 0,
 FOREIGN KEY(user_id) REFERENCES users(id));
