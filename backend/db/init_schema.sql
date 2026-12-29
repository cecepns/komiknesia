-- ============================================================================
-- KomikNesia - Complete MySQL Database Schema (Fresh Install / Recovery)
-- Generated from base schema + all incremental migrations & controller schemas
-- Compatible with MySQL 8.0+ / MariaDB 10.4+
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `komiknesia`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `komiknesia`;

-- ----------------------------------------------------------------------------
-- 1. Categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `slug` VARCHAR(100) NOT NULL UNIQUE,
  `description` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `name` VARCHAR(100) NULL,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(255) NULL DEFAULT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `bio` TEXT NULL,
  `profile_image` VARCHAR(500) NULL,
  `role` VARCHAR(32) NOT NULL DEFAULT 'user',
  `points` INT NOT NULL DEFAULT 0,
  `is_membership` TINYINT(1) NOT NULL DEFAULT 0,
  `membership_type` VARCHAR(20) NOT NULL DEFAULT 'web',
  `membership_expires_at` DATETIME NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_username` (`username`),
  INDEX `idx_email` (`email`),
  INDEX `idx_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Manga
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `manga` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `westmanga_id` INT NULL UNIQUE,
  `title` VARCHAR(255) NOT NULL,
  `slug` VARCHAR(255) NOT NULL UNIQUE,
  `alternative_name` TEXT NULL,
  `author` VARCHAR(255) NULL,
  `synopsis` TEXT NULL,
  `thumbnail` VARCHAR(500) NULL,
  `cover_background` VARCHAR(500) NULL,
  `category_id` INT NULL,
  `content_type` VARCHAR(50) NULL,
  `country_id` VARCHAR(10) NULL,
  `color` BOOLEAN DEFAULT TRUE,
  `hot` BOOLEAN DEFAULT FALSE,
  `is_project` BOOLEAN DEFAULT FALSE,
  `is_safe` BOOLEAN DEFAULT TRUE,
  `is_input_manual` BOOLEAN DEFAULT FALSE,
  `source` VARCHAR(50) NULL,
  `rating` DECIMAL(3,1) DEFAULT 0,
  `bookmark_count` INT DEFAULT 0,
  `views` INT DEFAULT 0,
  `release` INT NULL,
  `status` ENUM('ongoing', 'completed', 'hiatus') DEFAULT 'ongoing',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `last_chapter_activity_at` DATETIME NULL DEFAULT NULL,
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE SET NULL,
  INDEX `idx_slug` (`slug`),
  INDEX `idx_westmanga_id` (`westmanga_id`),
  INDEX `idx_category` (`category_id`),
  INDEX `idx_status` (`status`),
  INDEX `idx_content_type` (`content_type`),
  INDEX `idx_country_id` (`country_id`),
  INDEX `idx_is_input_manual` (`is_input_manual`),
  INDEX `idx_hot` (`hot`),
  INDEX `idx_rating` (`rating`),
  INDEX `idx_manga_created_at` (`created_at`),
  INDEX `idx_manga_input_manual_activity` (`is_input_manual`, `updated_at`, `created_at`, `id`),
  INDEX `idx_manga_manual_last_activity` (`is_input_manual`, `last_chapter_activity_at`, `id`),
  INDEX `idx_manga_project_last_activity` (`is_project`, `last_chapter_activity_at`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Manga Genres (Many-to-Many)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `manga_genres` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `manga_id` INT NOT NULL,
  `category_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_manga_category` (`manga_id`, `category_id`),
  INDEX `idx_manga` (`manga_id`),
  INDEX `idx_category` (`category_id`),
  INDEX `idx_manga_genres_manga_category` (`manga_id`, `category_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Chapters
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `chapters` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `westmanga_chapter_id` INT NULL,
  `manga_id` INT NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `slug` VARCHAR(255) NULL,
  `cover` VARCHAR(500) NULL,
  `chapter_number` VARCHAR(50) NOT NULL,
  `views` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `scheduled_release_at` DATETIME NULL,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_manga_chapter` (`manga_id`, `chapter_number`),
  UNIQUE KEY `unique_chapter_slug` (`slug`),
  INDEX `idx_manga` (`manga_id`),
  INDEX `idx_slug` (`slug`),
  INDEX `idx_westmanga_chapter_id` (`westmanga_chapter_id`),
  INDEX `idx_chapter_number` (`chapter_number`),
  INDEX `idx_chapters_created_at` (`created_at`),
  INDEX `idx_chapters_scheduled_release` (`scheduled_release_at`),
  INDEX `idx_chapters_manga_activity` (`manga_id`, `updated_at`, `created_at`),
  INDEX `idx_chapters_manga_number_created` (`manga_id`, `chapter_number`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Chapter Images
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `chapter_images` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `chapter_id` INT NOT NULL,
  `image_path` VARCHAR(500) NOT NULL,
  `page_number` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_chapter_page` (`chapter_id`, `page_number`),
  UNIQUE KEY `unique_chapter_image_path` (`chapter_id`, `image_path`),
  INDEX `idx_chapter` (`chapter_id`),
  INDEX `idx_page` (`page_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Votes (Manga Reactions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `votes` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `manga_id` INT NOT NULL,
  `user_id` INT NULL,
  `vote_type` VARCHAR(50) NOT NULL DEFAULT 'senang',
  `user_ip` VARCHAR(45) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_user_manga_vote` (`manga_id`, `user_ip`),
  INDEX `idx_manga` (`manga_id`),
  INDEX `idx_vote_type` (`vote_type`),
  INDEX `idx_votes_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Chapter Reactions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `chapter_reactions` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `chapter_id` INT NOT NULL,
  `reaction_type` VARCHAR(50) NOT NULL,
  `user_id` INT NULL,
  `user_ip` VARCHAR(45) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE CASCADE,
  INDEX `idx_chapter_reactions_chapter` (`chapter_id`),
  INDEX `idx_chapter_reactions_type` (`chapter_id`, `reaction_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Bookmarks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bookmarks` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `manga_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_user_manga_bookmark` (`user_id`, `manga_id`),
  INDEX `idx_bookmarks_user` (`user_id`),
  INDEX `idx_bookmarks_manga` (`manga_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. Comments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `comments` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `manga_id` INT NULL,
  `external_slug` VARCHAR(255) NULL,
  `chapter_id` INT NULL,
  `parent_id` INT NULL,
  `body` TEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`parent_id`) REFERENCES `comments`(`id`) ON DELETE CASCADE,
  INDEX `idx_comments_manga` (`manga_id`),
  INDEX `idx_comments_chapter` (`chapter_id`),
  INDEX `idx_comments_external_slug` (`external_slug`),
  INDEX `idx_comments_parent` (`parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. Ads
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `ads` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `title` VARCHAR(255) NULL,
  `image` VARCHAR(500) NULL,
  `image_alt` VARCHAR(255) NULL,
  `link_url` VARCHAR(500) NULL,
  `ads_type` VARCHAR(50) NOT NULL DEFAULT 'banner',
  `target_platform` VARCHAR(20) NOT NULL DEFAULT 'web',
  `media_type` VARCHAR(20) NOT NULL DEFAULT 'image',
  `video_url` VARCHAR(500) NULL,
  `expired_at` DATETIME NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `is_active` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_type` (`ads_type`),
  INDEX `idx_active` (`is_active`),
  INDEX `idx_display_order` (`display_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. Featured Items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `featured_items` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `manga_id` INT NOT NULL,
  `featured_type` ENUM('banner', 'popular_daily', 'popular_weekly', 'popular_monthly', 'update_terbaru', 'rekomendasi') NOT NULL,
  `display_order` INT DEFAULT 0,
  `is_active` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `unique_manga_type` (`manga_id`, `featured_type`),
  INDEX `idx_type` (`featured_type`),
  INDEX `idx_active` (`is_active`),
  INDEX `idx_order` (`display_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. Contact Info
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `contact_info` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `email` VARCHAR(255) NOT NULL,
  `whatsapp` VARCHAR(50) NOT NULL,
  `telegram` VARCHAR(255) NULL,
  `description` TEXT NULL,
  `is_active` BOOLEAN DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. Settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `key` VARCHAR(100) NOT NULL UNIQUE,
  `value` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 15. User Chapter Reads & Readlists
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_chapter_reads` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `chapter_id` INT NOT NULL,
  `exp_awarded` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_chapter_read` (`user_id`, `chapter_id`),
  KEY `idx_user_chapter_reads_user` (`user_id`),
  KEY `idx_user_chapter_reads_chapter` (`chapter_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_readlists` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_readlists_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_readlist_manga` (
  `id` INT PRIMARY KEY AUTO_INCREMENT,
  `readlist_id` INT NOT NULL,
  `manga_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`readlist_id`) REFERENCES `user_readlists`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uq_readlist_manga` (`readlist_id`, `manga_id`),
  INDEX `idx_readlist_manga_readlist` (`readlist_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 16. Manga View Events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `manga_view_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `manga_id` BIGINT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_mve_manga_created` (`manga_id`, `created_at`),
  KEY `idx_mve_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 17. Premium Orders, Stickers, Live Chat, Email OTPs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `premium_orders` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(100) NOT NULL,
  `package_id` VARCHAR(50) NOT NULL,
  `package_name` VARCHAR(120) NOT NULL,
  `package_price` VARCHAR(40) NULL,
  `proof_image` VARCHAR(255) NOT NULL,
  `payment_status` ENUM('pending', 'sukses') NOT NULL DEFAULT 'pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_premium_orders_status` (`payment_status`),
  KEY `idx_premium_orders_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `stickers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `image_path` VARCHAR(255) NOT NULL,
  `is_gif` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_stickers_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `live_chat_messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `message` VARCHAR(300) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_live_chat_created` (`created_at`),
  KEY `idx_live_chat_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `email_otps` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(191) NOT NULL,
  `otp_code` VARCHAR(10) NOT NULL,
  `purpose` ENUM('register', 'reset_password') NOT NULL,
  `payload` TEXT NULL,
  `expires_at` DATETIME NOT NULL,
  `is_used` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_email_otps_lookup` (`email`, `purpose`, `is_used`, `expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 18. Views
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW `manga_with_stats` AS
SELECT
  m.*,
  c.name AS category_name,
  COUNT(DISTINCT ch.id) AS chapter_count,
  COUNT(DISTINCT v.id) AS vote_count,
  COUNT(DISTINCT mg.category_id) AS genre_count,
  MAX(ch.created_at) AS last_chapter_date
FROM `manga` m
LEFT JOIN `categories` c ON m.category_id = c.id
LEFT JOIN `manga_genres` mg ON m.id = mg.manga_id
LEFT JOIN `chapters` ch ON m.id = ch.manga_id
LEFT JOIN `votes` v ON m.id = v.manga_id
GROUP BY m.id;

-- ============================================================================
-- Seed Data
-- ============================================================================

-- Categories / Genres
INSERT IGNORE INTO `categories` (`name`, `slug`) VALUES
('4-Koma', '4-koma'),
('Action', 'action'),
('Adult', 'adult'),
('Adventure', 'adventure'),
('Anthology', 'anthology'),
('Comedy', 'comedy'),
('Comedy. Ecchi', 'comedy-ecchi'),
('Cooking', 'cooking'),
('Crime', 'crime'),
('Crossdressing', 'crossdressing'),
('Demon', 'demon'),
('Demons', 'demons'),
('Drama', 'drama'),
('Ecchi', 'ecchi'),
('Ecchi. Comedy', 'ecchi-comedy'),
('Fantasy', 'fantasy'),
('Game', 'game'),
('Gender Bender', 'gender-bender'),
('Genderswap', 'genderswap'),
('genre drama', 'genre-drama'),
('Ghosts', 'ghosts'),
('Gore', 'gore'),
('Gyaru', 'gyaru'),
('Harem', 'harem'),
('Historical', 'historical'),
('Horror', 'horror'),
('Isekai', 'isekai'),
('Isekai Action', 'isekai-action'),
('Josei', 'josei'),
('Long Strip', 'long-strip'),
('Magic', 'magic'),
('Magical Girls', 'magical-girls'),
('Manga', 'manga'),
('Manhua', 'manhua'),
('Martial Art', 'martial-art'),
('Martial arts', 'martial-arts'),
('Mature', 'mature'),
('Mecha', 'mecha'),
('Medical', 'medical'),
('Military', 'military'),
('mons', 'mons'),
('Monster', 'monster'),
('Monster girls', 'monster-girls'),
('Monsters', 'monsters'),
('Music', 'music'),
('Mystery', 'mystery'),
('Ninja', 'ninja'),
('Novel', 'novel'),
('Office Workers', 'office-workers'),
('Oneshot', 'oneshot'),
('Philosophical', 'philosophical'),
('Police', 'police'),
('Project', 'project'),
('Psychological', 'psychological'),
('Regression', 'regression'),
('Reincarnation', 'reincarnation'),
('Reverse Harem', 'reverse-harem'),
('Romance', 'romance'),
('School', 'school'),
('School life', 'school-life'),
('Sci fi', 'sci-fi'),
('Seinen', 'seinen'),
('SeinenAction', 'seinenaction'),
('Shotacon', 'shotacon'),
('Shoujo', 'shoujo'),
('Shoujo Ai', 'shoujo-ai'),
('Shounen', 'shounen'),
('Si-fi', 'si-fi'),
('Slice of Life', 'slice-of-life'),
('Smut', 'smut'),
('Sports', 'sports'),
('Super Power', 'super-power'),
('Supernatural', 'supernatural'),
('Survival', 'survival'),
('Suspense', 'suspense'),
('System', 'system'),
('Thriller', 'thriller'),
('Time Travel', 'time-travel'),
('Tragedy', 'tragedy'),
('Urban', 'urban'),
('Vampire', 'vampire'),
('Video Games', 'video-games'),
('Villainess', 'villainess'),
('Virtual Reality', 'virtual-reality'),
('Webtoons', 'webtoons'),
('Yuri', 'yuri'),
('Zombies', 'zombies');

-- Default Admin User (username: admin | password: admin123)
INSERT INTO `users` (`name`, `username`, `email`, `password`, `role`, `is_active`)
VALUES (
  'Administrator',
  'admin',
  'admin@komiknesia.com',
  '$2y$10$pIYHjEO9EJ8.xay7rDFFueNu/7Vb77rGQsCpoTVCQl40OOMWuCOsG',
  'admin',
  1
)
ON DUPLICATE KEY UPDATE
  `role` = 'admin',
  `is_active` = 1;

-- Default Contact Info
INSERT INTO `contact_info` (`email`, `whatsapp`, `description`, `is_active`)
SELECT 'contact@komiknesia.com', '+6281234567890', 'Hubungi kami untuk pertanyaan, saran, atau dukungan.', TRUE
WHERE NOT EXISTS (SELECT 1 FROM `contact_info`);

-- Default Settings
INSERT INTO `settings` (`key`, `value`) VALUES
  ('popup_ads_interval_minutes', '20'),
  ('home_popup_interval_minutes', '30'),
  ('popup_ads_initial_delay_minutes', '5'),
  ('popup_ads_unlock_seconds', '10'),
  ('redirect_script_urls', '[]'),
  ('cdn_domain', 'https://v2.komiknesiaku.com'),
  ('hero_banners', '[]'),
  ('quick_links', '[{"id":"read_manga","title":"Baca Manga","subtitle":"Ribuan judul manga, manhwa & manhua gratis","href":"https://v2.komiknesiaku.com/","icon":"BookOpen","badge":"Hot","is_active":true,"is_internal":false},{"id":"premium","title":"Upgrade ke Premium","subtitle":"Baca tanpa iklan & fitur eksklusif","href":"https://v2.komiknesiaku.com/premium","icon":"Crown","is_active":true,"is_internal":false},{"id":"discord","title":"Join Discord","subtitle":"Komunitas pembaca & update info terbaru","href":"https://discord.gg/dgC22PSm9h","icon":"Discord","is_active":true,"is_internal":false},{"id":"facebook","title":"Facebook","subtitle":"Halaman resmi KomikNesia di Facebook","href":"https://facebook.com","icon":"Facebook","is_active":true,"is_internal":false},{"id":"tiktok","title":"TikTok","subtitle":"Follow TikTok KomikNesia","href":"https://tiktok.com","icon":"TikTok","is_active":true,"is_internal":false},{"id":"instagram","title":"Instagram","subtitle":"Follow Instagram KomikNesia","href":"https://instagram.com","icon":"Instagram","is_active":true,"is_internal":false},{"id":"download_app","title":"Download App","subtitle":"Baca manga lebih nyaman di aplikasi","href":"https://v2.komiknesiaku.com/","icon":"Download","is_active":true,"is_internal":false}]')
ON DUPLICATE KEY UPDATE `value` = `value`;
