-- kalyandb.sql — import this file into your database in phpMyAdmin (Import tab).
-- It creates every table (with relations) and fills them with the site's current content.
-- Then open https://kalyankatwal.com.np/super-admin/ to create your admin account.

-- =====================================================================
--  kalyankatwal.com.np — database schema
--  MySQL 5.7+ / MariaDB 10.3+ (InfinityFree compatible), InnoDB, utf8mb4
--  Safe to re-import: tables are only created when missing.
-- =====================================================================
SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
--  1. Accounts & security
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name                  VARCHAR(120) NOT NULL,
  email                 VARCHAR(190) NOT NULL,
  password_hash         VARCHAR(255) NOT NULL,
  role                  ENUM('super_admin','admin','editor') NOT NULL DEFAULT 'editor',
  status                ENUM('active','disabled') NOT NULL DEFAULT 'active',
  totp_secret           VARCHAR(255) NULL COMMENT 'encrypted',
  totp_enabled          TINYINT(1) NOT NULL DEFAULT 0,
  must_change_password  TINYINT(1) NOT NULL DEFAULT 0,
  failed_logins         INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until          DATETIME NULL,
  last_login_at         DATETIME NULL,
  last_login_ip         VARCHAR(45) NULL,
  last_seen_at          DATETIME NULL,
  password_changed_at   DATETIME NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_resets (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  purpose     ENUM('reset','invite') NOT NULL DEFAULT 'reset',
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME NULL,
  ip          VARCHAR(45) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_resets_token (token_hash),
  KEY ix_resets_user (user_id),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS remember_tokens (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  selector        CHAR(24) NOT NULL,
  validator_hash  CHAR(64) NOT NULL,
  user_agent      VARCHAR(255) NULL,
  ip              VARCHAR(45) NULL,
  expires_at      DATETIME NOT NULL,
  last_used_at    DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_remember_selector (selector),
  KEY ix_remember_user (user_id),
  CONSTRAINT fk_remember_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recovery_codes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  code_hash   CHAR(64) NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_recovery_user (user_id),
  CONSTRAINT fk_recovery_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email       VARCHAR(190) NULL,
  user_id     INT UNSIGNED NULL,
  ip          VARCHAR(45) NOT NULL,
  success     TINYINT(1) NOT NULL DEFAULT 0,
  reason      VARCHAR(60) NULL,
  user_agent  VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_attempts_email (email, created_at),
  KEY ix_attempts_ip (ip, created_at),
  KEY ix_attempts_user (user_id),
  CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket        VARCHAR(40) NOT NULL,
  rkey          CHAR(64) NOT NULL,
  hits          INT UNSIGNED NOT NULL DEFAULT 0,
  window_start  DATETIME NOT NULL,
  PRIMARY KEY (bucket, rkey)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NULL,
  action      VARCHAR(60) NOT NULL,
  entity      VARCHAR(60) NULL,
  entity_id   VARCHAR(60) NULL,
  details     TEXT NULL,
  ip          VARCHAR(45) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_audit_created (created_at),
  KEY ix_audit_user (user_id),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  2. Settings & integrations (secrets are encrypted with the app key)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  skey        VARCHAR(80) NOT NULL,
  svalue      MEDIUMTEXT NULL,
  is_secret   TINYINT(1) NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (skey),
  KEY ix_settings_user (updated_by),
  CONSTRAINT fk_settings_user FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_keys (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(80) NOT NULL,
  provider      VARCHAR(80) NULL,
  key_value     TEXT NOT NULL COMMENT 'encrypted',
  key_hint      VARCHAR(16) NULL COMMENT 'last characters, for recognising a key',
  is_public     TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = safe to publish to the browser',
  notes         VARCHAR(255) NULL,
  last_used_at  DATETIME NULL,
  created_by    INT UNSIGNED NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_api_keys_name (name),
  KEY ix_api_keys_user (created_by),
  CONSTRAINT fk_api_keys_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  3. Portfolio content
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profile (
  id            TINYINT UNSIGNED NOT NULL DEFAULT 1,
  name          VARCHAR(120) NOT NULL,
  first_name    VARCHAR(60) NOT NULL,
  title         VARCHAR(160) NOT NULL,
  classic_role  VARCHAR(160) NULL,
  tagline       VARCHAR(200) NULL,
  email         VARCHAR(190) NULL,
  phone         VARCHAR(40) NULL,
  location      VARCHAR(120) NULL,
  timezone      VARCHAR(60) NOT NULL DEFAULT 'Asia/Kathmandu',
  availability  VARCHAR(120) NULL,
  is_available  TINYINT(1) NOT NULL DEFAULT 1,
  portrait      VARCHAR(255) NULL,
  resume        VARCHAR(255) NULL,
  intro         TEXT NULL,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profile_bio (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  profile_id  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  body        TEXT NOT NULL,
  sort        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_bio_profile (profile_id, sort),
  CONSTRAINT fk_bio_profile FOREIGN KEY (profile_id) REFERENCES profile (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profile_interests (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  profile_id  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  label       VARCHAR(120) NOT NULL,
  sort        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_interests_profile (profile_id, sort),
  CONSTRAINT fk_interests_profile FOREIGN KEY (profile_id) REFERENCES profile (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profile_stats (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  profile_id  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  value       VARCHAR(20) NOT NULL,
  label       VARCHAR(120) NOT NULL,
  sort        INT NOT NULL DEFAULT 0,
  visible     TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY ix_stats_profile (profile_id, sort),
  CONSTRAINT fk_stats_profile FOREIGN KEY (profile_id) REFERENCES profile (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS socials (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  profile_id  TINYINT UNSIGNED NOT NULL DEFAULT 1,
  label       VARCHAR(60) NOT NULL,
  handle      VARCHAR(120) NULL,
  url         VARCHAR(255) NULL,
  icon        VARCHAR(40) NULL,
  sort        INT NOT NULL DEFAULT 0,
  visible     TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY ix_socials_profile (profile_id, sort),
  CONSTRAINT fk_socials_profile FOREIGN KEY (profile_id) REFERENCES profile (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tags (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(80) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tags_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS experiences (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kind         ENUM('work','freelance','teaching','education','training','other') NOT NULL DEFAULT 'work',
  role         VARCHAR(160) NOT NULL,
  org          VARCHAR(160) NOT NULL,
  org_url      VARCHAR(255) NULL,
  place        VARCHAR(160) NULL,
  period       VARCHAR(60) NOT NULL,
  type_label   VARCHAR(120) NULL,
  description  TEXT NULL,
  sort         INT NOT NULL DEFAULT 0,
  visible      TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_experiences_sort (sort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS experience_points (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  experience_id  INT UNSIGNED NOT NULL,
  body           VARCHAR(500) NOT NULL,
  sort           INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_points_exp (experience_id, sort),
  CONSTRAINT fk_points_exp FOREIGN KEY (experience_id) REFERENCES experiences (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS experience_tags (
  experience_id  INT UNSIGNED NOT NULL,
  tag_id         INT UNSIGNED NOT NULL,
  sort           INT NOT NULL DEFAULT 0,
  PRIMARY KEY (experience_id, tag_id),
  KEY ix_exp_tags_tag (tag_id),
  CONSTRAINT fk_exp_tags_exp FOREIGN KEY (experience_id) REFERENCES experiences (id) ON DELETE CASCADE,
  CONSTRAINT fk_exp_tags_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skill_groups (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug     VARCHAR(40) NOT NULL,
  name     VARCHAR(60) NOT NULL,
  label    VARCHAR(80) NULL,
  color    CHAR(7) NOT NULL DEFAULT '#3d7bff',
  sort     INT NOT NULL DEFAULT 0,
  visible  TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skill_groups_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skills (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  group_id     INT UNSIGNED NOT NULL,
  name         VARCHAR(80) NOT NULL,
  description  VARCHAR(300) NULL,
  level        TINYINT UNSIGNED NULL,
  sort         INT NOT NULL DEFAULT 0,
  visible      TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY ix_skills_group (group_id, sort),
  CONSTRAINT fk_skills_group FOREIGN KEY (group_id) REFERENCES skill_groups (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug            VARCHAR(60) NOT NULL,
  title           VARCHAR(120) NOT NULL,
  category        VARCHAR(120) NULL,
  status          VARCHAR(80) NULL,
  image           VARCHAR(255) NULL,
  summary         TEXT NULL,
  ai_note         TEXT NULL,
  demo_url        VARCHAR(255) NULL,
  github_url      VARCHAR(255) NULL,
  note            VARCHAR(255) NULL,
  featured        TINYINT(1) NOT NULL DEFAULT 0,
  show_in_world   TINYINT(1) NOT NULL DEFAULT 1,
  show_in_classic TINYINT(1) NOT NULL DEFAULT 1,
  sort            INT NOT NULL DEFAULT 0,
  visible         TINYINT(1) NOT NULL DEFAULT 1,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_projects_slug (slug),
  KEY ix_projects_sort (sort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_features (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  project_id  INT UNSIGNED NOT NULL,
  body        VARCHAR(500) NOT NULL,
  sort        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_features_project (project_id, sort),
  CONSTRAINT fk_features_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_tags (
  project_id  INT UNSIGNED NOT NULL,
  tag_id      INT UNSIGNED NOT NULL,
  sort        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (project_id, tag_id),
  KEY ix_project_tags_tag (tag_id),
  CONSTRAINT fk_project_tags_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT fk_project_tags_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_work (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  place        VARCHAR(120) NOT NULL,
  description  VARCHAR(400) NOT NULL,
  sort         INT NOT NULL DEFAULT 0,
  visible      TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS archive_items (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name         VARCHAR(120) NOT NULL,
  description  VARCHAR(300) NULL,
  stack        VARCHAR(120) NULL,
  url          VARCHAR(255) NULL,
  sort         INT NOT NULL DEFAULT 0,
  visible      TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  4. The journey (3D world)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS destinations (
  id          VARCHAR(20) NOT NULL,
  position    TINYINT UNSIGNED NOT NULL,
  name        VARCHAR(80) NOT NULL,
  section     VARCHAR(40) NOT NULL,
  kicker      VARCHAR(120) NULL,
  heading     VARCHAR(120) NULL,
  sub         VARCHAR(120) NULL,
  summary     VARCHAR(400) NULL,
  hour        DECIMAL(5,2) NOT NULL DEFAULT 12.00,
  weather     ENUM('auto','clear','misty','cloudy','rain','fog') NOT NULL DEFAULT 'auto',
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_destinations_position (position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS billboards (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  placement       ENUM('stop','road') NOT NULL DEFAULT 'road',
  destination_id  VARCHAR(20) NULL COMMENT 'set for the board at a journey stop',
  road_position   DECIMAL(6,4) NULL COMMENT '0 = start of the road, 1 = summit (road boards)',
  side            ENUM('left','right') NOT NULL DEFAULT 'left',
  distance        DECIMAL(5,2) NOT NULL DEFAULT 9.00 COMMENT 'metres from the road edge',
  board_type      ENUM('auto','holo','classic','stele','banner','neon') NOT NULL DEFAULT 'auto',
  scale           DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  accent_color    CHAR(7) NULL,
  bg_color        CHAR(7) NULL,
  text_color      CHAR(7) NULL,
  glow            TINYINT(1) NOT NULL DEFAULT 1,
  content_mode    ENUM('auto','custom') NOT NULL DEFAULT 'custom',
  label           VARCHAR(80) NULL,
  title           VARCHAR(120) NULL,
  subtitle        VARCHAR(160) NULL,
  body            TEXT NULL COMMENT 'one line per row',
  chips           TEXT NULL COMMENT 'one chip per row',
  link_type       ENUM('none','destination','url') NOT NULL DEFAULT 'none',
  link_value      VARCHAR(255) NULL,
  sort            INT NOT NULL DEFAULT 0,
  visible         TINYINT(1) NOT NULL DEFAULT 1,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_billboards_stop (destination_id),
  KEY ix_billboards_road (placement, road_position),
  CONSTRAINT fk_billboards_destination FOREIGN KEY (destination_id) REFERENCES destinations (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  5. Classic (2D) site only
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS classic_services (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title        VARCHAR(120) NOT NULL,
  description  VARCHAR(400) NULL,
  art          ENUM('code','layers','orbit','terminal') NOT NULL DEFAULT 'code',
  sort         INT NOT NULL DEFAULT 0,
  visible      TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_tags (
  service_id  INT UNSIGNED NOT NULL,
  tag_id      INT UNSIGNED NOT NULL,
  sort        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (service_id, tag_id),
  KEY ix_service_tags_tag (tag_id),
  CONSTRAINT fk_service_tags_service FOREIGN KEY (service_id) REFERENCES classic_services (id) ON DELETE CASCADE,
  CONSTRAINT fk_service_tags_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS classic_stats (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  value    VARCHAR(20) NOT NULL COMMENT 'a number, or auto:projects',
  suffix   VARCHAR(10) NULL,
  pad      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  label    VARCHAR(120) NOT NULL,
  sort     INT NOT NULL DEFAULT 0,
  visible  TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS playground_words (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  word     VARCHAR(40) NOT NULL,
  caption  VARCHAR(200) NOT NULL,
  sort     INT NOT NULL DEFAULT 0,
  visible  TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  6. Media library
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS media (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  filename     VARCHAR(190) NOT NULL,
  path         VARCHAR(255) NOT NULL,
  mime         VARCHAR(80) NOT NULL,
  size_bytes   INT UNSIGNED NOT NULL DEFAULT 0,
  width        INT UNSIGNED NULL,
  height       INT UNSIGNED NULL,
  alt          VARCHAR(190) NULL,
  uploaded_by  INT UNSIGNED NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_path (path),
  KEY ix_media_user (uploaded_by),
  CONSTRAINT fk_media_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  7. Live chat & contact messages
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_conversations (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_hash       CHAR(64) NOT NULL COMMENT 'visitor access token (hashed)',
  visitor_name     VARCHAR(120) NULL,
  visitor_email    VARCHAR(190) NULL,
  source           ENUM('ride','classic','contact','other') NOT NULL DEFAULT 'ride',
  page_url         VARCHAR(255) NULL,
  country          CHAR(2) NULL,
  ip               VARCHAR(45) NULL,
  user_agent       VARCHAR(255) NULL,
  status           ENUM('open','closed','spam') NOT NULL DEFAULT 'open',
  unread_admin     INT UNSIGNED NOT NULL DEFAULT 0,
  unread_visitor   INT UNSIGNED NOT NULL DEFAULT 0,
  ai_enabled       TINYINT(1) NOT NULL DEFAULT 1,
  visitor_seen_at  DATETIME NULL,
  last_message_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_chat_token (token_hash),
  KEY ix_chat_last (status, last_message_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_messages (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id  INT UNSIGNED NOT NULL,
  sender           ENUM('visitor','admin','ai','system') NOT NULL,
  user_id          INT UNSIGNED NULL,
  body             TEXT NOT NULL,
  emailed          TINYINT(1) NOT NULL DEFAULT 0,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_chat_messages_conv (conversation_id, id),
  KEY ix_chat_messages_user (user_id),
  CONSTRAINT fk_chat_messages_conv FOREIGN KEY (conversation_id) REFERENCES chat_conversations (id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_messages_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  8. Privacy-friendly analytics (no cookies; daily-rotating hashes)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  day         DATE NOT NULL,
  session     CHAR(16) NOT NULL,
  site        ENUM('ride','classic','admin') NOT NULL DEFAULT 'ride',
  type        VARCHAR(20) NOT NULL,
  label       VARCHAR(120) NULL,
  referrer    VARCHAR(120) NULL,
  device      ENUM('desktop','mobile','tablet','bot') NOT NULL DEFAULT 'desktop',
  country     CHAR(2) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_analytics_day (day, type),
  KEY ix_analytics_label (type, label)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  9. Publishing history
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS publish_log (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NULL,
  bytes       INT UNSIGNED NOT NULL DEFAULT 0,
  checksum    CHAR(40) NULL,
  note        VARCHAR(120) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_publish_user (user_id),
  CONSTRAINT fk_publish_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  10. Portfolio assistant (custom answers + anonymous question log)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS assistant_answers (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question    VARCHAR(255) NOT NULL,
  keywords    VARCHAR(500) NOT NULL DEFAULT '',
  answer      TEXT NOT NULL,
  link_label  VARCHAR(80) NULL,
  link_url    VARCHAR(255) NULL,
  sort        INT NOT NULL DEFAULT 0,
  visible     TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_assistant_answers_sort (sort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assistant_questions (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question     VARCHAR(500) NOT NULL,
  answered_by  ENUM('builtin','ai','none') NOT NULL DEFAULT 'builtin',
  site         ENUM('ride','classic') NOT NULL DEFAULT 'ride',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_assistant_questions_created (created_at),
  KEY ix_assistant_questions_by (answered_by, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
--  Seed content — the site's current content. INSERT IGNORE keeps any
--  edits you already made if you import this file again.
-- =====================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

INSERT IGNORE INTO profile (id, name, first_name, title, classic_role, tagline, email, phone, location, timezone, availability, is_available, portrait, resume, intro) VALUES
  (1, 'Kalyan Katwal', 'Kalyan', 'Software Engineer / Creative Technologist', 'Software Engineer / Creative Developer', 'Building beyond the horizon.', 'kalyankatwal2@gmail.com', '+977 9817785867', 'Kathmandu, Nepal', 'Asia/Kathmandu', 'Available for opportunities', 1, 'assets/images/portrait.webp', 'assets/resume/Kalyan-Katwal-Resume.pdf', 'I''m Kalyan — a software engineer from Nepal who builds scalable backend systems, applied-AI tools and immersive digital experiences.');

INSERT IGNORE INTO profile_bio (id, profile_id, body, sort) VALUES
  (1, 1, 'I design and build the parts of software people rarely see but always feel — the APIs, data models and pipelines that keep products fast, correct and calm under load.', 0),
  (2, 1, 'My day-to-day is backend-heavy: Java and Spring Boot services, PostgreSQL schemas, scheduled data jobs and cloud deployments on AWS. I also work across the stack, shipping the interfaces that sit on top of those systems.', 1),
  (3, 1, 'Alongside industry work I''ve spent years teaching — Core Java, data structures and algorithms, and Spring Boot — to more than a hundred students. Teaching made me a clearer engineer.', 2),
  (4, 1, 'I also build with Python and open-source AI — Whisper speech-to-text, local LLMs through Ollama, text-to-speech and AI-assisted document analysis — and I''m studying machine learning and computer vision at WorldQuant University.', 3),
  (5, 1, 'Lately I''m exploring where engineering meets craft: real-time 3D, motion and AI tooling. This world is part of that practice.', 4);

INSERT IGNORE INTO profile_interests (id, profile_id, label, sort) VALUES
  (1, 1, 'Scalable software architecture', 0),
  (2, 1, 'Backend engineering', 1),
  (3, 1, 'Applied AI & MLOps', 2),
  (4, 1, 'Computer vision', 3),
  (5, 1, 'Cloud infrastructure', 4),
  (6, 1, 'Creative development & interactive 3D', 5);

INSERT IGNORE INTO profile_stats (id, profile_id, value, label, sort, visible) VALUES
  (1, 1, '02+', 'Years in software development', 0, 1),
  (2, 1, '100+', 'Students mentored', 1, 1),
  (3, 1, 'BCA', 'First Division · TU', 2, 1);

INSERT IGNORE INTO socials (id, profile_id, label, handle, url, icon, sort, visible) VALUES
  (1, 1, 'Email', 'kalyankatwal2@gmail.com', 'mailto:kalyankatwal2@gmail.com', 'mail', 0, 1),
  (2, 1, 'GitHub', '@k-a-l', 'https://github.com/k-a-l', 'github', 1, 1),
  (3, 1, 'LinkedIn', 'Kalyan Katwal', 'https://www.linkedin.com/in/kalyan-katwal-a6272526a/', 'linkedin', 2, 1),
  (4, 1, 'Instagram', '', '', 'instagram', 3, 0),
  (5, 1, 'Phone', '+977 9817785867', 'tel:+9779817785867', 'phone', 4, 1);

INSERT IGNORE INTO experiences (id, kind, role, org, place, period, type_label, description, sort, visible) VALUES
  (1, 'work', 'Software Engineer (Backend / Full Stack)', 'Pagoda Labs', 'Engineering team for kwant.ai, New York', 'Jul 2025 — Present', 'Full-time · Remote with a US team', 'Building features for kwant.ai''s construction workforce and safety platform, used by US construction clients — services, data and infrastructure in a distributed agile team.', 0, 1),
  (2, 'work', 'Associate Java Developer', 'Seinxera', 'Balaju, Kathmandu', '2025', 'Full-time', 'Full-stack work across backend APIs and web front-ends.', 1, 1),
  (3, 'freelance', 'Java Backend Developer', 'Self-employed', 'Nepal', 'Nov 2023 — Present', 'Freelance · Remote', 'Backend systems for multiple clients, from requirements through deployment.', 2, 1),
  (4, 'teaching', 'Instructor & Education Mentor', 'Sathya Sai Shiksha Sadan · Digischool Global', 'Kathmandu', 'Jul 2022 — Apr 2025', 'Teaching & mentoring', 'Taught programming courses (NCC-affiliated) and mentored students from their first program to working projects.', 3, 1),
  (5, 'education', 'Bachelor of Computer Application', 'Tribhuvan University', 'First Division · Kathmandu', '2021 — 2025', 'Education', 'Four-year degree — data structures & algorithms, distributed systems, cloud computing, databases, information security and software engineering.', 4, 1),
  (6, 'training', 'Machine Learning & Computer Vision', 'WorldQuant University', 'Online', '2025 — Present', 'Training', 'Machine Learning Foundations, and the Computer Vision Lab — building towards NLP, deep learning and MLOps.', 5, 1);

INSERT IGNORE INTO skill_groups (id, slug, name, label, color, sort, visible) VALUES
  (1, 'backend', 'Backend', 'Backend', '#3d7bff', 0, 1),
  (2, 'ai', 'AI', 'Python & AI', '#f4c45f', 1, 1),
  (3, 'infrastructure', 'Infrastructure', 'Infrastructure', '#7b5cff', 2, 1),
  (4, 'frontend', 'Frontend', 'Frontend', '#c9ced6', 3, 1),
  (5, 'creative', 'Creative', 'Creative', '#8fb3ff', 4, 1);

INSERT IGNORE INTO skills (id, group_id, name, description, sort, visible) VALUES
  (1, 1, 'Java', 'My primary language — services, tooling and teaching material.', 0, 1),
  (2, 1, 'Spring Boot', 'Production microservices, Spring Security, JWT, scheduled jobs and data access.', 1, 1),
  (3, 1, 'REST APIs', 'Resource design, validation, versioning and clear contracts.', 2, 1),
  (4, 1, 'PostgreSQL', 'Schema design, advanced reporting SQL, query optimisation, data validation and recovery.', 3, 1),
  (5, 1, 'Kafka', 'Asynchronous, event-driven communication between services.', 4, 1),
  (6, 1, 'Redis', 'Caching and fast lookups in front of slower systems.', 5, 1),
  (7, 2, 'Python', 'Automation, data work and AI tooling — the language behind Clipper.', 6, 1),
  (8, 2, 'Whisper', 'Speech-to-text with word-level timestamps for captions.', 7, 1),
  (9, 2, 'Local LLMs', 'Ollama-hosted models for hooks, titles and summaries — with fact checks.', 8, 1),
  (10, 2, 'AI document analysis', 'Used in client apps and record systems to speed up document handling.', 9, 1),
  (11, 2, 'Computer vision', 'Studying at WorldQuant University — Computer Vision Lab.', 10, 1),
  (12, 3, 'AWS', 'EC2, S3, RDS, ECS, Lambda, IAM and CloudWatch.', 11, 1),
  (13, 3, 'Docker', 'Containerised services for consistent environments.', 12, 1),
  (14, 3, 'CI/CD', 'Automated build, test and deploy pipelines — like this site''s.', 13, 1),
  (15, 4, 'JavaScript', 'Interactive interfaces — plus React and Angular.', 14, 1),
  (16, 4, 'Flutter', 'Cross-platform mobile apps — used for FixVo.', 15, 1),
  (17, 5, 'Three.js', 'Real-time 3D in the browser — like this world.', 16, 1);

INSERT IGNORE INTO projects (id, slug, title, category, status, image, summary, ai_note, demo_url, github_url, note, featured, show_in_world, show_in_classic, sort, visible) VALUES
  (1, 'clipper', 'Clipper', 'Open-source AI / Video automation', 'Open source · MIT', 'assets/projects/clipper.svg', 'An open-source tool that records live streams and videos, detects highlight moments from chat and audio spikes, and cuts vertical clips with word-level captions, auto-picked thumbnails and AI-written hooks.', 'Whisper for word-level captions, local LLMs (Ollama) for hooks and titles with checks that reject made-up facts, and Kokoro text-to-speech for spoken intros.', 'https://k-a-l.github.io/Clipper/', NULL, NULL, 1, 1, 1, 0, 1),
  (2, 'fixvo', 'FixVo', 'Product engineering / Marketplace', 'In development', 'assets/projects/fixvo.svg', 'A repair marketplace connecting customers with electronics repair service providers in Nepal — designed around clear, multi-role flows for customers, shops and admins.', NULL, NULL, NULL, 'Product in development — repository is private.', 1, 1, 1, 1, 1),
  (3, 'enterprise', 'kwant.ai', 'Backend engineering / Enterprise', 'Professional · Pagoda Labs', 'assets/projects/enterprise.svg', 'Construction workforce and safety platform used by US clients. My work at Pagoda Labs is mostly backend: device data, access control, scheduled jobs and the large-scale SQL behind reporting.', 'AI tools to analyse heavy workforce datasets and improve complex reporting queries and their results.', NULL, NULL, 'Proprietary software — illustration only, no client data shown.', 1, 1, 1, 2, 1),
  (4, 'ecommerce', 'E-Commerce', 'Microservices / Backend', 'Open source', 'assets/projects/ecommerce.svg', 'Modular product, inventory, payment and order services communicating asynchronously through Kafka, secured with JWT and containerised with Docker.', 'AI used for document analysis and other application features.', NULL, 'https://github.com/k-a-l/micro-eom', NULL, 0, 1, 1, 3, 1),
  (5, 'dvrs', 'SajiloDarta', 'Digital Vital Registration System', 'Open source', 'assets/projects/dvrs.svg', 'Digitises birth, death, marriage, divorce and migration records — linking local-level data entry to central tracking and reporting, with signed certificates.', 'AI-assisted document analysis to speed up record handling.', NULL, 'https://github.com/k-a-l/Digital-Vital-Registration-System-', NULL, 0, 1, 1, 4, 1),
  (6, 'vyro', 'Vyro', 'Creative technology / Automation', 'Experiment', 'assets/projects/vyro.svg', 'An experimental automated video-creation concept exploring visual transitions, animation and generated content — treating video as something you can compose with code.', NULL, NULL, NULL, 'Experimental concept — tags describe focus areas.', 0, 1, 1, 5, 1),
  (7, 'topzy', 'Topzy', 'Content automation', 'Concept', 'assets/projects/topzy.svg', 'An automated short-form content concept that turns ranked lists into vertical videos — fetch, rank, script, render.', NULL, NULL, NULL, 'Concept in exploration.', 0, 1, 1, 6, 1);

INSERT IGNORE INTO ai_work (id, place, description, sort, visible) VALUES
  (1, 'Clipper', 'Whisper captions, local LLM hooks (Ollama) with fact checks, Kokoro text-to-speech', 0, 1),
  (2, 'kwant.ai (Pagoda Labs)', 'AI tools to analyse heavy workforce datasets and improve reporting SQL', 1, 1),
  (3, 'Freelance client apps', 'AI-assisted document analysis', 2, 1),
  (4, 'SajiloDarta & E-Commerce', 'AI-assisted document analysis for record handling', 3, 1),
  (5, 'Learning', 'Machine Learning Foundations & Computer Vision Lab — WorldQuant University', 4, 1);

INSERT IGNORE INTO archive_items (id, name, description, stack, url, sort, visible) VALUES
  (1, 'Secure Banking System', 'Spring Cloud microservices with JWT.', 'Spring Cloud · JWT', 'https://github.com/k-a-l/multi-service-banking-system', 0, 1),
  (2, 'Patient Management', 'Microservices with Kafka alerts.', 'Spring Boot · Kafka', 'https://github.com/k-a-l/Patient-Management-Microservices-', 1, 1),
  (3, 'Reactive Programming', 'Non-blocking services with WebFlux.', 'WebFlux · MongoDB', 'https://github.com/k-a-l/Spring-WebFlux-Reactive-Programming', 2, 1),
  (4, 'Clinic Management', 'Appointments, records and billing (JSP/MVC).', 'JSP · MVC · MySQL', 'https://github.com/k-a-l/MVC-CMS', 3, 1);

INSERT IGNORE INTO destinations (id, position, name, section, kicker, heading, sub, summary, hour, weather) VALUES
  ('origin', 1, 'The Origin', 'Intro', 'Terai plains', 'Kalyan Katwal', 'Building beyond the horizon.', 'Software engineer from Kathmandu — backend systems, applied AI and interactive 3D.', 7.1, 'misty'),
  ('roots', 2, 'The Roots', 'About', 'A Newar hill village', 'Rooted in curiosity.', 'Driven by discovery.', 'Who I am: a backend-focused engineer and teacher who has mentored 100+ students.', 9, 'clear'),
  ('crossing', 3, 'The Crossing', 'Experience', 'Suspension bridge · Gorge', 'Every crossing', 'is a commitment.', 'Where I''ve worked: Pagoda Labs for kwant.ai, Seinxera, freelance backend work and years of teaching.', 11.5, 'clear'),
  ('workshop', 4, 'The Workshop', 'Skills', 'Mustang canyon · cliff caves', 'Tools of the trade.', 'Chosen with care.', 'What I work with: Java, Spring Boot, PostgreSQL, AWS, Docker — plus Python and applied AI.', 14.2, 'clear'),
  ('ascent', 5, 'The Ascent', 'Projects', 'Switchbacks to the pass', 'Things I''ve built', 'on the way up.', 'What I''ve built: Clipper (open-source AI), FixVo, kwant.ai work, microservices and more.', 16.6, 'clear'),
  ('summit', 6, 'The Summit', 'Contact', 'Above the clouds', 'The journey', 'doesn''t end here.', 'How to reach me: email, GitHub and LinkedIn — open to new opportunities.', 30.35, 'clear');

INSERT IGNORE INTO billboards (id, placement, destination_id, road_position, side, distance, board_type, scale, accent_color, bg_color, text_color, glow, content_mode, label, title, subtitle, body, chips, link_type, link_value, sort, visible) VALUES
  (1, 'stop', 'origin', NULL, 'left', 9, 'auto', 1, NULL, NULL, NULL, 1, 'auto', 'Introduction', NULL, NULL, NULL, NULL, 'destination', 'origin', 0, 1),
  (2, 'stop', 'roots', NULL, 'left', 9, 'auto', 1, NULL, NULL, NULL, 1, 'custom', 'About me', 'Rooted in curiosity.', 'Driven by discovery.', 'Backend engineer from Nepal — APIs, data and pipelines\nPython & open-source AI: Whisper, local LLMs, TTS\nYears of teaching Java, Python and Spring Boot', '02+ Years in software development\n100+ Students mentored\nBCA First Division · TU', 'destination', 'roots', 1, 1),
  (3, 'stop', 'crossing', NULL, 'left', 9, 'auto', 1, NULL, NULL, NULL, 1, 'auto', 'Experience', 'The journey so far.', NULL, NULL, NULL, 'destination', 'crossing', 2, 1),
  (4, 'stop', 'workshop', NULL, 'left', 9, 'auto', 1, NULL, NULL, NULL, 1, 'custom', 'Skills', 'Tools of the trade.', NULL, 'Backend — Java · Spring Boot · PostgreSQL · Kafka · Redis\nAI — Python · Whisper · Local LLMs · Document analysis\nCloud — AWS · Docker · CI/CD\nFrontend & 3D — JavaScript · Flutter · Three.js', NULL, 'destination', 'workshop', 3, 1),
  (5, 'stop', 'ascent', NULL, 'left', 9, 'auto', 1, NULL, NULL, NULL, 1, 'auto', 'Projects', 'Things I''ve built.', NULL, NULL, NULL, 'destination', 'ascent', 4, 1),
  (6, 'stop', 'summit', NULL, 'left', 9, 'auto', 1, NULL, NULL, NULL, 1, 'auto', 'Contact', 'Let''s build something real.', NULL, NULL, NULL, 'destination', 'summit', 5, 1),
  (7, 'road', NULL, 0.115, 'right', 7, 'neon', 1, NULL, NULL, NULL, 1, 'custom', 'Open source', 'Clipper', 'AI video automation in Python', 'Whisper captions · local LLM hooks · text-to-speech', NULL, 'url', 'https://k-a-l.github.io/Clipper/', 10, 1),
  (8, 'road', NULL, 0.585, 'left', 8, 'classic', 1, NULL, NULL, NULL, 1, 'custom', 'Code', 'github.com/k-a-l', 'Microservices, AI tools & experiments', 'Spring Boot · Kafka · Python · Three.js', NULL, 'url', 'https://github.com/k-a-l', 11, 1);

INSERT IGNORE INTO classic_services (id, title, description, art, sort, visible) VALUES
  (1, 'Software Engineering', 'Backend systems, APIs, data models and architecture that stay maintainable as products grow.', 'code', 0, 1),
  (2, 'Full-Stack Development', 'End-to-end product delivery — from schema and services to responsive, accessible interfaces.', 'layers', 1, 1),
  (3, 'Applied AI & Python', 'Whisper speech-to-text, local LLMs with Ollama, text-to-speech and AI-assisted document analysis — used where it genuinely helps.', 'orbit', 2, 1),
  (4, 'Creative Development', 'Interactive experiences with Three.js, motion design and interfaces that feel alive.', 'orbit', 3, 1),
  (5, 'Technical Mentoring', 'Java, data structures, backend development and the fundamentals that make engineers confident.', 'terminal', 4, 1);

INSERT IGNORE INTO classic_stats (id, value, suffix, pad, label, sort, visible) VALUES
  (1, '2', '+', 2, 'Years in software development', 0, 1),
  (2, '100', '+', 0, 'Students mentored', 1, 1),
  (3, 'auto:projects', '', 2, 'Projects on this site', 2, 1);

INSERT IGNORE INTO playground_words (id, word, caption, sort, visible) VALUES
  (1, 'Systems', 'Every system starts as a sphere of possibilities — waiting for its shape.', 0, 1),
  (2, 'Networks', 'Knots of connected services, each path carrying data somewhere useful.', 1, 1),
  (3, 'Structure', 'Grids, schemas and contracts. Good architecture shows in its edges.', 2, 1),
  (4, 'Flow', 'Pipelines that move information — ingest, transform, deliver.', 3, 1),
  (5, 'Scale', 'Many small parts, held together by a clear centre.', 4, 1);

INSERT IGNORE INTO tags (id, name) VALUES
  (1, 'Java'),
  (2, 'Spring Boot'),
  (3, 'PostgreSQL'),
  (4, 'AWS'),
  (5, 'AI tools'),
  (6, 'Python'),
  (7, 'Angular'),
  (8, 'Docker'),
  (9, 'Kafka'),
  (10, 'JWT'),
  (11, 'AI'),
  (12, 'Core Java'),
  (13, 'Mentoring'),
  (14, 'BCA'),
  (15, 'First Division'),
  (16, 'Machine learning'),
  (17, 'Computer vision'),
  (18, 'Whisper'),
  (19, 'Ollama'),
  (20, 'FFmpeg'),
  (21, 'CI/CD'),
  (22, 'Flutter'),
  (23, 'Firebase'),
  (24, 'REST APIs'),
  (25, 'Redis'),
  (26, 'Spring Cloud'),
  (27, 'MySQL'),
  (28, 'Automation'),
  (29, 'Motion'),
  (30, 'Content generation'),
  (31, 'Rendering'),
  (32, 'Short-form video'),
  (33, 'Templates'),
  (34, 'Pipelines'),
  (35, 'REST'),
  (36, 'APIs'),
  (37, 'Web apps'),
  (38, 'Cloud'),
  (39, 'LLMs'),
  (40, 'Three.js'),
  (41, 'GSAP'),
  (42, 'WebGL'),
  (43, 'UI/UX'),
  (44, 'DSA');

INSERT IGNORE INTO experience_points (id, experience_id, body, sort) VALUES
  (1, 1, 'Spring Boot microservices and secure REST APIs (Spring Security, JWT) on PostgreSQL, Redis and Docker', 0),
  (2, 1, 'Complex SQL for operational reporting and large-scale workforce data — using AI tools to analyse heavy datasets and improve queries', 1),
  (3, 1, 'IoT sensor ingestion (LoRaWAN), access-control integrations and reporting dashboards', 2),
  (4, 1, 'Production debugging with AWS CloudWatch; led night shifts from Nepal to support US customers', 3),
  (5, 1, 'AWS — EC2, S3, RDS, ECS, Lambda', 4),
  (6, 2, 'Built a REST API with FastAPI and PostgreSQL', 0),
  (7, 2, 'Delivered a full-stack web application with Angular and Docker', 1),
  (8, 2, 'Implemented GitHub data visualisation for classrooms', 2),
  (9, 3, 'Authentication, authorization and role-based access control', 0),
  (10, 3, 'Relational schemas with Hibernate/JPA', 1),
  (11, 3, 'AI-assisted document analysis added to client applications', 2),
  (12, 3, 'Event-driven messaging with Kafka; containerised services with Docker', 3),
  (13, 4, 'Core Java, Python, backend development and software engineering fundamentals', 0),
  (14, 4, 'Designed practical assignments, assessed performance and guided projects', 1),
  (15, 4, 'Mentored 100+ students', 2);

INSERT IGNORE INTO experience_tags (experience_id, tag_id, sort) VALUES
  (1, 1, 0),
  (1, 2, 1),
  (1, 3, 2),
  (1, 4, 3),
  (1, 5, 4),
  (2, 6, 0),
  (2, 3, 1),
  (2, 7, 2),
  (2, 8, 3),
  (3, 2, 0),
  (3, 9, 1),
  (3, 10, 2),
  (3, 11, 3),
  (4, 12, 0),
  (4, 6, 1),
  (4, 13, 2),
  (5, 14, 0),
  (5, 15, 1),
  (6, 16, 0),
  (6, 17, 1);

INSERT IGNORE INTO project_features (id, project_id, body, sort) VALUES
  (1, 1, 'Highlight detection from chat and audio spikes', 0),
  (2, 1, 'Whisper word-level captions and auto-picked thumbnails', 1),
  (3, 1, 'Local LLM hooks & titles with fact checks; Kokoro TTS intros', 2),
  (4, 1, 'Encrypted account logins and scheduled posting to YouTube and Facebook', 3),
  (5, 1, 'One-command installers for macOS, Windows and Linux; CI/CD pipeline', 4),
  (6, 2, 'Multi-role architecture — customer, shop and admin', 0),
  (7, 2, 'Shop verification and invite flows', 1),
  (8, 2, 'Dual login via phone or email', 2),
  (9, 2, 'Soft deletes for safe, auditable data', 3),
  (10, 2, 'Local payment and SMS integrations in the blueprint', 4),
  (11, 3, 'IoT sensor ingestion for LoRaWAN devices', 0),
  (12, 3, 'Access-control credential sync and auditing', 1),
  (13, 3, 'Scheduled worker data jobs, data validation and recovery', 2),
  (14, 3, 'Complex SQL for operational reporting dashboards', 3),
  (15, 3, 'Spring Boot services on AWS (RDS, ECS, Lambda)', 4),
  (16, 4, 'Product, inventory, payment and order services', 0),
  (17, 4, 'Kafka for asynchronous communication', 1),
  (18, 4, 'JWT authentication via a gateway', 2),
  (19, 4, 'Every service containerised with Docker', 3),
  (20, 5, 'Local-level entry to central tracking and reporting', 0),
  (21, 5, 'Certificate issuance signed with RSA + SHA-256', 1),
  (22, 5, 'Better data accuracy and access for authorised users', 2),
  (23, 5, 'Containerised with Docker and deployed on AWS', 3),
  (24, 6, 'Scene composition driven by data', 0),
  (25, 6, 'Programmatic transitions and motion', 1),
  (26, 6, 'Generated captions and assets', 2),
  (27, 6, 'Repeatable render pipeline', 3),
  (28, 7, 'Ranking-video format (Top N)', 0),
  (29, 7, 'Template-driven vertical layouts', 1),
  (30, 7, 'Automated scripting and captions', 2),
  (31, 7, 'Batch rendering for short-form platforms', 3);

INSERT IGNORE INTO project_tags (project_id, tag_id, sort) VALUES
  (1, 6, 0),
  (1, 18, 1),
  (1, 19, 2),
  (1, 20, 3),
  (1, 21, 4),
  (2, 1, 0),
  (2, 2, 1),
  (2, 3, 2),
  (2, 22, 3),
  (2, 23, 4),
  (2, 24, 5),
  (3, 1, 0),
  (3, 2, 1),
  (3, 3, 2),
  (3, 25, 3),
  (3, 4, 4),
  (4, 1, 0),
  (4, 26, 1),
  (4, 9, 2),
  (4, 27, 3),
  (4, 8, 4),
  (5, 2, 0),
  (5, 7, 1),
  (5, 3, 2),
  (5, 6, 3),
  (5, 8, 4),
  (5, 4, 5),
  (6, 28, 0),
  (6, 29, 1),
  (6, 30, 2),
  (6, 31, 3),
  (7, 28, 0),
  (7, 32, 1),
  (7, 33, 2),
  (7, 34, 3);

INSERT IGNORE INTO service_tags (service_id, tag_id, sort) VALUES
  (1, 1, 0),
  (1, 2, 1),
  (1, 3, 2),
  (1, 35, 3),
  (2, 36, 0),
  (2, 37, 1),
  (2, 22, 2),
  (2, 38, 3),
  (3, 6, 0),
  (3, 18, 1),
  (3, 19, 2),
  (3, 39, 3),
  (4, 40, 0),
  (4, 41, 1),
  (4, 42, 2),
  (4, 43, 3),
  (5, 12, 0),
  (5, 44, 1),
  (5, 2, 2);

INSERT IGNORE INTO settings (skey, svalue, is_secret) VALUES
  ('site.title', 'Kalyan Katwal — Beyond the Horizon', 0),
  ('site.description', 'An explorable 3D portfolio: ride a motorcycle through Nepal — from the Terai plains through hill villages and the Mustang desert to the high Himalaya — to discover the work of software engineer Kalyan Katwal.', 0),
  ('site.classic_title', 'Kalyan Katwal — Software Engineer & Creative Developer', 0),
  ('site.keywords', 'Kalyan Katwal, software engineer, Nepal, Java, Spring Boot, PostgreSQL, AWS, Three.js, portfolio', 0),
  ('site.og_image', 'assets/brand/og-image.png', 0),
  ('site.url', 'https://kalyankatwal.com.np', 0),
  ('site.announcement_enabled', '0', 0),
  ('site.announcement_text', 'Open to new opportunities — let''s talk', 0),
  ('site.announcement_link', '#chat', 0),
  ('theme.accent', '#f4c45f', 0),
  ('theme.accent2', '#3d7bff', 0),
  ('theme.accent3', '#8fb3ff', 0),
  ('world.bike_style', 'auto', 0),
  ('world.bike_paint', '#1d3f6e', 0),
  ('world.bike_trim', '#d9dde3', 0),
  ('world.dirt_paint', '#e8641c', 0),
  ('world.rider_accent', '#3d7bff', 0),
  ('world.season', 'monsoon', 0),
  ('world.weather', 'auto', 0),
  ('world.time_mode', 'journey', 0),
  ('world.fixed_hour', '10', 0),
  ('world.cruise_kmh', '75', 0),
  ('world.dwell_seconds', '15', 0),
  ('world.animals', '1', 0),
  ('world.yeti', '1', 0),
  ('world.mist', '1', 0),
  ('world.sand', '1', 0),
  ('world.title_3d', '1', 0),
  ('world.intro_title', '', 0),
  ('world.camera', 'auto', 0),
  ('boards.mode', 'mix', 0),
  ('boards.scale', '1', 0),
  ('boards.accent', '#f4c45f', 0),
  ('boards.bg', '#0e1828', 0),
  ('boards.text', '#ffffff', 0),
  ('boards.road', '1', 0),
  ('boards.footer', 'TAP / CLICK FOR FULL DETAILS', 0),
  ('chat.enabled', '1', 0),
  ('chat.title', 'Message Kalyan', 0),
  ('chat.welcome', 'Hi! Ask me anything about my work or leave a message. Add your email and my reply comes straight to your inbox.', 0),
  ('chat.offline', 'I usually reply within a day. Leave your email so my reply reaches you.', 0),
  ('chat.ask_email', '1', 0),
  ('chat.notify_email', '', 0),
  ('chat.ai_enabled', '0', 0),
  ('chat.ai_provider', 'anthropic', 0),
  ('chat.ai_model', 'claude-haiku-4-5', 0),
  ('chat.ai_key_name', 'chat-ai', 0),
  ('chat.ai_instructions', 'You are the assistant on Kalyan Katwal''s portfolio website. Answer briefly and warmly, only from the portfolio facts provided. If you don''t know something, say so and suggest leaving an email so Kalyan can reply personally. Never invent jobs, numbers, links or availability.', 0),
  ('contact.enabled', '1', 0),
  ('mail.driver', 'none', 0),
  ('mail.host', 'smtp.gmail.com', 0),
  ('mail.port', '587', 0),
  ('mail.encryption', 'tls', 0),
  ('mail.username', '', 0),
  ('mail.password', '', 1),
  ('mail.from_email', '', 0),
  ('mail.from_name', 'Kalyan Katwal', 0),
  ('security.turnstile_site_key', '', 0),
  ('security.turnstile_secret', '', 1),
  ('security.turnstile_login', '0', 0),
  ('security.turnstile_public', '0', 0),
  ('security.max_attempts', '5', 0),
  ('security.lockout_minutes', '15', 0),
  ('security.session_hours', '12', 0),
  ('security.remember_days', '30', 0),
  ('analytics.enabled', '1', 0),
  ('analytics.retention_days', '180', 0);

SET FOREIGN_KEY_CHECKS = 1;
