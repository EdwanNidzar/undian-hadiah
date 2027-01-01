-- Opsional: import via phpMyAdmin Hostinger
-- (Sebenarnya api.php juga otomatis membuat tabel ini pada akses pertama!)

CREATE TABLE IF NOT EXISTS `undian_config` (
  `id` VARCHAR(32) NOT NULL,
  `prizes` LONGTEXT NOT NULL,
  `active_prize_id` VARCHAR(128) NOT NULL DEFAULT '',
  `settings` LONGTEXT NOT NULL,
  `config_version` BIGINT NOT NULL DEFAULT 1,
  `participants_version` BIGINT NOT NULL DEFAULT 1,
  `winners_version` BIGINT NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `undian_participants` (
  `id` VARCHAR(128) NOT NULL,
  `nokedatangan` VARCHAR(64) NOT NULL,
  `nama` VARCHAR(255) NOT NULL,
  `nohp` VARCHAR(64) NOT NULL DEFAULT '',
  `status` VARCHAR(32) NOT NULL DEFAULT 'eligible',
  `won_prize_id` VARCHAR(128) NULL,
  `won_at` VARCHAR(64) NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_undian_participants_order` (`sort_order`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `undian_winners` (
  `id` VARCHAR(128) NOT NULL,
  `prize_id` VARCHAR(128) NOT NULL,
  `prize_name` VARCHAR(255) NOT NULL,
  `unit_index` INT NOT NULL DEFAULT 1,
  `participant_id` VARCHAR(128) NOT NULL,
  `nokedatangan` VARCHAR(64) NOT NULL,
  `nama` VARCHAR(255) NOT NULL,
  `nohp` VARCHAR(64) NOT NULL DEFAULT '',
  `won_at` VARCHAR(64) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'valid',
  PRIMARY KEY (`id`),
  INDEX `idx_undian_winners_won_at` (`won_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
