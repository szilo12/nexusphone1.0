CREATE TABLE IF NOT EXISTS `nexus_phone_calendar_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `phone_id` VARCHAR(96) NOT NULL,
  `owner_identifier` VARCHAR(96) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `description` VARCHAR(1200) NOT NULL DEFAULT '',
  `location` VARCHAR(180) NOT NULL DEFAULT '',
  `start_ts` BIGINT NOT NULL,
  `end_ts` BIGINT NULL DEFAULT NULL,
  `all_day` TINYINT(1) NOT NULL DEFAULT 0,
  `color` VARCHAR(16) NOT NULL DEFAULT '#ef4444',
  `reminder_minutes` INT NULL DEFAULT 15,
  `recurrence` VARCHAR(16) NOT NULL DEFAULT 'none',
  `last_reminder_key` VARCHAR(64) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_nexus_calendar_phone_start` (`phone_id`,`start_ts`),
  KEY `idx_nexus_calendar_reminders` (`phone_id`,`reminder_minutes`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `nexus_phone_note_folders` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `phone_id` VARCHAR(96) NOT NULL,
  `name` VARCHAR(64) NOT NULL,
  `color` VARCHAR(16) NOT NULL DEFAULT '#f59e0b',
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_nexus_note_folders_phone` (`phone_id`,`sort_order`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `nexus_phone_notes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `phone_id` VARCHAR(96) NOT NULL,
  `owner_identifier` VARCHAR(96) NOT NULL,
  `folder_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `title` VARCHAR(160) NOT NULL DEFAULT '',
  `content` LONGTEXT NOT NULL,
  `pinned` TINYINT(1) NOT NULL DEFAULT 0,
  `is_checklist` TINYINT(1) NOT NULL DEFAULT 0,
  `checklist` LONGTEXT NULL DEFAULT NULL,
  `color` VARCHAR(16) NOT NULL DEFAULT '#f59e0b',
  `deleted_at` BIGINT NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_nexus_notes_phone` (`phone_id`,`deleted_at`,`pinned`,`updated_at`),
  KEY `idx_nexus_notes_folder` (`phone_id`,`folder_id`,`deleted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
