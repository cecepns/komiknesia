-- ============================================================================
-- Migration: Seed Default Admin User
-- Default credentials:
--   username : admin
--   email    : admin@komiknesia.com
--   password : admin123
-- IMPORTANT: Segera ganti password setelah login pertama kali!
-- ============================================================================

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
