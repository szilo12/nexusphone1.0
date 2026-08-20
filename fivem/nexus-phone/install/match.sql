CREATE TABLE IF NOT EXISTS `phone_match_profiles` (
  `identifier` VARCHAR(64) NOT NULL,
  `username` VARCHAR(32) NOT NULL,
  `display_name` VARCHAR(96) NOT NULL,
  `age` TINYINT UNSIGNED NOT NULL,
  `gender` VARCHAR(16) NOT NULL DEFAULT 'other',
  `interested_in` VARCHAR(16) NOT NULL DEFAULT 'everyone',
  `bio` VARCHAR(700) NOT NULL DEFAULT '',
  `job_label` VARCHAR(96) NOT NULL DEFAULT 'Munkanélküli',
  `avatar_url` VARCHAR(1024) NOT NULL,
  `photos` LONGTEXT NOT NULL,
  `interests` LONGTEXT NOT NULL,
  `max_distance` FLOAT NOT NULL DEFAULT 15,
  `discoverable` TINYINT(1) NOT NULL DEFAULT 1,
  `verified` TINYINT(1) NOT NULL DEFAULT 0,
  `last_seen` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`identifier`), UNIQUE KEY `idx_match_username` (`username`), KEY `idx_match_discoverable` (`discoverable`,`last_seen`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_match_swipes` (
  `from_identifier` VARCHAR(64) NOT NULL,
  `to_identifier` VARCHAR(64) NOT NULL,
  `action` VARCHAR(16) NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`from_identifier`,`to_identifier`), KEY `idx_match_swipes_target` (`to_identifier`,`action`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_match_matches` (
  `id` VARCHAR(64) NOT NULL,
  `user_a` VARCHAR(64) NOT NULL,
  `user_b` VARCHAR(64) NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_message_at` TIMESTAMP NULL DEFAULT NULL,
  `ended_at` TIMESTAMP NULL DEFAULT NULL,
  `ended_by` VARCHAR(64) NULL DEFAULT NULL,
  `end_reason` VARCHAR(24) NULL DEFAULT NULL,
  PRIMARY KEY (`id`), UNIQUE KEY `idx_match_pair` (`user_a`,`user_b`),
  KEY `idx_match_user_a` (`user_a`,`active`), KEY `idx_match_user_b` (`user_b`,`active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_match_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `match_id` VARCHAR(64) NOT NULL,
  `sender_identifier` VARCHAR(64) NOT NULL,
  `message_text` VARCHAR(500) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`), KEY `idx_match_messages` (`match_id`,`id`), KEY `idx_match_unread` (`match_id`,`sender_identifier`,`read_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_match_blocks` (
  `blocker_identifier` VARCHAR(64) NOT NULL,
  `blocked_identifier` VARCHAR(64) NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`blocker_identifier`,`blocked_identifier`), KEY `idx_match_blocked` (`blocked_identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `phone_match_activity` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_identifier` VARCHAR(64) NOT NULL,
  `target_identifier` VARCHAR(64) NULL DEFAULT NULL,
  `match_id` VARCHAR(64) NULL DEFAULT NULL,
  `event_type` VARCHAR(32) NOT NULL,
  `event_data` LONGTEXT NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_match_activity_actor` (`actor_identifier`,`id`),
  KEY `idx_match_activity_target` (`target_identifier`,`id`),
  KEY `idx_match_activity_match` (`match_id`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Safe migration for servers that already installed the first Match patch.
ALTER TABLE `phone_match_swipes` ADD COLUMN IF NOT EXISTS `active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `action`;
ALTER TABLE `phone_match_matches` ADD COLUMN IF NOT EXISTS `ended_at` TIMESTAMP NULL DEFAULT NULL AFTER `last_message_at`;
ALTER TABLE `phone_match_matches` ADD COLUMN IF NOT EXISTS `ended_by` VARCHAR(64) NULL DEFAULT NULL AFTER `ended_at`;
ALTER TABLE `phone_match_matches` ADD COLUMN IF NOT EXISTS `end_reason` VARCHAR(24) NULL DEFAULT NULL AFTER `ended_by`;
ALTER TABLE `phone_match_blocks` ADD COLUMN IF NOT EXISTS `active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `blocked_identifier`;
ALTER TABLE `phone_match_blocks` ADD COLUMN IF NOT EXISTS `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`;
