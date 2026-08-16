-- ==========================================================
-- Nexus Phone - Adatbázis Séma (FiveM oxmysql)
-- Kompatibilis: MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+
-- ==========================================================

-- 1. Galéria & Média Tábla
-- phone_id jelentése:
--   Config.SeparatePhones = true  -> a fizikai inventory item stabil phoneDeviceId-ja
--   Config.SeparatePhones = false -> a karakter közös Nexus telefonprofil-azonosítója
-- Az owner_identifier audit/tulajdonosi információ; a Galéria jogosultsága phone_id alapján történik.
CREATE TABLE IF NOT EXISTS `nexus_phone_photos` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `phone_id` VARCHAR(100) NOT NULL,
    `owner_identifier` VARCHAR(100) NOT NULL,
    `url` TEXT NOT NULL,
    `provider_file_id` VARCHAR(255) DEFAULT NULL,
    `provider` VARCHAR(50) NOT NULL DEFAULT 'fivemanage',
    `media_type` VARCHAR(20) NOT NULL DEFAULT 'image',
    `mime_type` VARCHAR(100) DEFAULT 'image/jpeg',
    `size` BIGINT DEFAULT NULL,
    `width` INT DEFAULT NULL,
    `height` INT DEFAULT NULL,
    `is_favourite` TINYINT(1) NOT NULL DEFAULT 0,
    `metadata` LONGTEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_phone_id` (`phone_id`),
    INDEX `idx_owner_identifier` (`owner_identifier`),
    INDEX `idx_created_at` (`created_at`),
    INDEX `idx_favourite` (`phone_id`, `is_favourite`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. InstaSnap Közösségi Táblák
CREATE TABLE IF NOT EXISTS `phone_instasnap_users` (
  `identifier` VARCHAR(64) NOT NULL,
  `phone_number` VARCHAR(32) NOT NULL,
  `username` VARCHAR(64) NOT NULL,
  `name` VARCHAR(96) NOT NULL,
  `avatar_url` VARCHAR(512) DEFAULT 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400',
  `bio` TEXT DEFAULT NULL,
  `verified` TINYINT(1) DEFAULT 0,
  `is_business` TINYINT(1) DEFAULT 0,
  `business_category` VARCHAR(64) DEFAULT NULL,
  `business_hours` VARCHAR(128) DEFAULT NULL,
  `business_phone` VARCHAR(32) DEFAULT NULL,
  `followers_count` INT(11) DEFAULT 0,
  `following_count` INT(11) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`identifier`),
  UNIQUE KEY `idx_username` (`username`),
  KEY `idx_phone` (`phone_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_posts` (
  `id` VARCHAR(64) NOT NULL,
  `author_identifier` VARCHAR(64) NOT NULL,
  `caption` TEXT NOT NULL,
  `media_url` VARCHAR(512) NOT NULL,
  `media_type` ENUM('image', 'video', 'reel') DEFAULT 'image',
  `location_name` VARCHAR(128) DEFAULT NULL,
  `location_x` FLOAT DEFAULT NULL,
  `location_y` FLOAT DEFAULT NULL,
  `is_business_promo` TINYINT(1) DEFAULT 0,
  `promo_deal` VARCHAR(255) DEFAULT NULL,
  `likes_count` INT(11) DEFAULT 0,
  `comments_count` INT(11) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_author` (`author_identifier`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_post_likes` (
  `post_id` VARCHAR(64) NOT NULL,
  `user_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`post_id`, `user_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_comments` (
  `id` VARCHAR(64) NOT NULL,
  `post_id` VARCHAR(64) NOT NULL,
  `author_identifier` VARCHAR(64) NOT NULL,
  `comment_text` TEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_post` (`post_id`),
  KEY `idx_author` (`author_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_stories` (
  `id` VARCHAR(64) NOT NULL,
  `author_identifier` VARCHAR(64) NOT NULL,
  `media_url` VARCHAR(512) NOT NULL,
  `caption` TEXT DEFAULT NULL,
  `filter_type` VARCHAR(32) DEFAULT 'normal',
  `location_name` VARCHAR(128) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `expires_at` TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL 24 HOUR),
  PRIMARY KEY (`id`),
  KEY `idx_author` (`author_identifier`),
  KEY `idx_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_lives` (
  `id` VARCHAR(64) NOT NULL,
  `streamer_identifier` VARCHAR(64) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `category` VARCHAR(128) DEFAULT 'Los Santos Vibe',
  `viewers_count` INT(11) DEFAULT 1,
  `is_live` TINYINT(1) DEFAULT 1,
  `started_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `ended_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_streamer` (`streamer_identifier`),
  KEY `idx_live` (`is_live`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
+

-- InstaSnap 2.0: sablonok, többképes posztok, mentések, megosztások,
-- követések, sztori-interakciók és élő üzenetek.
CREATE TABLE IF NOT EXISTS `phone_instasnap_post_meta` (
  `post_id` VARCHAR(64) NOT NULL,
  `metadata` LONGTEXT NOT NULL,
  PRIMARY KEY (`post_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_post_saves` (
  `post_id` VARCHAR(64) NOT NULL,
  `user_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`post_id`, `user_identifier`),
  KEY `idx_user` (`user_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_post_shares` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `post_id` VARCHAR(64) NOT NULL,
  `user_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_post` (`post_id`),
  KEY `idx_user` (`user_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_follows` (
  `follower_identifier` VARCHAR(64) NOT NULL,
  `following_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`follower_identifier`, `following_identifier`),
  KEY `idx_following` (`following_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_story_likes` (
  `story_id` VARCHAR(64) NOT NULL,
  `user_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`story_id`, `user_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_story_views` (
  `story_id` VARCHAR(64) NOT NULL,
  `user_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`story_id`, `user_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_live_messages` (
  `id` VARCHAR(64) NOT NULL,
  `live_id` VARCHAR(64) NOT NULL,
  `author_identifier` VARCHAR(64) NOT NULL,
  `message_text` VARCHAR(500) NOT NULL,
  `is_tip` TINYINT(1) DEFAULT 0,
  `tip_amount` INT DEFAULT 0,
  `tip_gift` VARCHAR(96) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_live` (`live_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
+

CREATE TABLE IF NOT EXISTS `phone_instasnap_hashtags` (
  `tag` VARCHAR(64) NOT NULL,
  `usage_count` INT NOT NULL DEFAULT 0,
  `created_by` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`tag`),
  KEY `idx_usage` (`usage_count`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_profile_settings` (
  `identifier` VARCHAR(64) NOT NULL,
  `profile_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `anonymous_mode` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
+

CREATE TABLE IF NOT EXISTS `phone_instasnap_story_meta` (
  `story_id` VARCHAR(64) NOT NULL,
  `metadata` LONGTEXT NOT NULL,
  PRIMARY KEY (`story_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
