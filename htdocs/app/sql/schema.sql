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
