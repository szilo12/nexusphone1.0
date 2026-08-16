-- Legacy demo profiles are intentionally disabled. Real profiles are created in-game.
-- ==========================================================
-- NexusPhone - InstaSnap & Clip Reels Adatbázis Séma (FiveM)
-- Támogatja az oxmysql / ghmattimysql / mysql-async rendszereket.
-- ==========================================================

CREATE TABLE IF NOT EXISTS `phone_instasnap_users` (
  `identifier` VARCHAR(64) NOT NULL,
  `phone_number` VARCHAR(32) NOT NULL,
  `username` VARCHAR(64) NOT NULL,
  `name` VARCHAR(96) NOT NULL,
  `avatar_url` VARCHAR(512) DEFAULT NULL,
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

/*
-- ==========================================================
-- Alapértelmezett Hivatalos Frakciók & Vállalkozások (Mock Seed)
-- ==========================================================
INSERT IGNORE INTO `phone_instasnap_users` 
(`identifier`, `phone_number`, `username`, `name`, `avatar_url`, `bio`, `verified`, `is_business`, `business_category`, `business_hours`, `business_phone`, `followers_count`, `following_count`)
VALUES 
('faction_lspd', '911', 'lspd_official', 'Los Santos Police Dept.', 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=400', 'Védünk és Szolgálunk. Bűnmegelőzés, toborzás és közbiztonsági felhívások.', 1, 1, 'police', '0-24 Ügyelet', '911', 142500, 12),
('faction_casino', '555-CASINO', 'diamond_casino', 'The Diamond Casino & Resort', 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=400', 'Los Santos legexkluzívabb luxuskaszinója, tetőtéri medencével és penthouse lakosztályokkal.', 1, 1, 'casino', '0-24 Nyitva', '555-2274', 289400, 8),
('biz_burgershot', '555-BURGER', 'burgershot_ls', 'Burger Shot Los Santos', 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=400', 'A város legfinomabb Bleeder burgerei és ropogós sült krumplijai!', 1, 1, 'restaurant', '08:00 - 02:00', '555-2874', 98300, 24),
('biz_bennys', '555-BENNYS', 'bennys_motorworks', 'Benny`s Original Motorworks', 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=400', 'Egyedi hidraulika, lowrider és sportkocsi átalakítások.', 1, 1, 'mechanic', '10:00 - 22:00', '555-2366', 174000, 45);
*/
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

CREATE TABLE IF NOT EXISTS `phone_instasnap_story_replies` (
  `id` VARCHAR(64) NOT NULL,
  `story_id` VARCHAR(64) NOT NULL,
  `author_identifier` VARCHAR(64) NOT NULL,
  `reply_text` VARCHAR(500) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_story` (`story_id`),
  KEY `idx_author` (`author_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_story_shares` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `story_id` VARCHAR(64) NOT NULL,
  `user_identifier` VARCHAR(64) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_story` (`story_id`),
  KEY `idx_user` (`user_identifier`)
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

CREATE TABLE IF NOT EXISTS `phone_instasnap_story_meta` (
  `story_id` VARCHAR(64) NOT NULL,
  `metadata` LONGTEXT NOT NULL,
  PRIMARY KEY (`story_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_wallets` (
  `identifier` VARCHAR(64) NOT NULL,
  `balance` BIGINT NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_instasnap_wallet_transactions` (
  `id` VARCHAR(64) NOT NULL,
  `identifier` VARCHAR(64) NOT NULL,
  `amount` BIGINT NOT NULL,
  `transaction_type` VARCHAR(32) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `counterparty_identifier` VARCHAR(64) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_wallet_user` (`identifier`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
