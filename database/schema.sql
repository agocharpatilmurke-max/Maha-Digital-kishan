CREATE DATABASE IF NOT EXISTS maha_digital_kisan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE maha_digital_kisan;

CREATE TABLE users (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 email VARCHAR(190) NOT NULL UNIQUE,
 password_hash VARCHAR(100) NOT NULL,
 role ENUM('FARMER','ADMIN') NOT NULL DEFAULT 'FARMER',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE farmer_profiles (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 user_id BIGINT NOT NULL UNIQUE,
 full_name VARCHAR(160) NOT NULL,
 guardian_name VARCHAR(160),
 farmer_reference VARCHAR(80),
 mobile VARCHAR(20),
 village VARCHAR(120),
 taluka VARCHAR(120),
 district VARCHAR(120),
 state VARCHAR(80) DEFAULT 'Maharashtra',
 pincode VARCHAR(10),
 photo_path VARCHAR(500),
 consent_at TIMESTAMP NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_farmer_user FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE card_orders (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 public_order_id CHAR(36) NOT NULL UNIQUE,
 user_id BIGINT NOT NULL,
 card_type ENUM('FARMER_ID','MAHA_ID','BACHAT_GAT') NOT NULL,
 amount_paise INT NOT NULL DEFAULT 1800,
 currency CHAR(3) NOT NULL DEFAULT 'INR',
 status ENUM('PENDING','PROCESSING','SUCCESS','FAILED','CANCELLED','REFUNDED') NOT NULL DEFAULT 'PENDING',
 provider_order_id VARCHAR(160),
 provider_payment_id VARCHAR(160),
 verified_at TIMESTAMP NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_order_user FOREIGN KEY(user_id) REFERENCES users(id),
 CONSTRAINT chk_order_amount CHECK(amount_paise = 1800)
);

CREATE TABLE farmer_cards (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 public_card_id CHAR(36) NOT NULL UNIQUE,
 user_id BIGINT NOT NULL,
 order_id BIGINT NOT NULL UNIQUE,
 card_type ENUM('FARMER_ID','MAHA_ID','BACHAT_GAT') NOT NULL,
 pdf_path VARCHAR(500),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_card_user FOREIGN KEY(user_id) REFERENCES users(id),
 CONSTRAINT fk_card_order FOREIGN KEY(order_id) REFERENCES card_orders(id)
);

CREATE TABLE documents (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 user_id BIGINT NOT NULL,
 original_filename VARCHAR(255),
 stored_path VARCHAR(500) NOT NULL,
 mime_type VARCHAR(100),
 review_status ENUM('UPLOADED','REVIEWED','REJECTED') NOT NULL DEFAULT 'UPLOADED',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_doc_user FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE download_records (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 card_id BIGINT NOT NULL,
 user_id BIGINT NOT NULL,
 downloaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_download_card FOREIGN KEY(card_id) REFERENCES farmer_cards(id),
 CONSTRAINT fk_download_user FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE audit_logs (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 actor_user_id BIGINT,
 event_type VARCHAR(100) NOT NULL,
 entity_type VARCHAR(100),
 entity_id VARCHAR(100),
 detail_json JSON,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_farmer_district ON farmer_profiles(district);
CREATE INDEX idx_orders_status_date ON card_orders(status, created_at);

CREATE TABLE password_resets (
 user_id BIGINT PRIMARY KEY,
 code_hash VARCHAR(100) NOT NULL,
 expires_at DATETIME NOT NULL,
 tries INT NOT NULL DEFAULT 0,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
