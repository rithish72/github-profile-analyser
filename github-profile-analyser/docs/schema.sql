-- ============================================================
-- GitHub Profile Analyser — Database Schema Export
-- Version: 1.0.0
-- Engine: MySQL 8.0+
-- Charset: utf8mb4
-- ============================================================

CREATE DATABASE IF NOT EXISTS `github_analyser`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `github_analyser`;

-- ============================================================
-- TABLE: github_profiles
-- ============================================================
CREATE TABLE IF NOT EXISTS `github_profiles` (
  `id`                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `github_id`             BIGINT UNSIGNED NOT NULL UNIQUE,
  `username`              VARCHAR(39) NOT NULL UNIQUE,
  `name`                  VARCHAR(255) DEFAULT NULL,
  `email`                 VARCHAR(255) DEFAULT NULL,
  `bio`                   TEXT DEFAULT NULL,
  `company`               VARCHAR(255) DEFAULT NULL,
  `location`              VARCHAR(255) DEFAULT NULL,
  `blog`                  VARCHAR(500) DEFAULT NULL,
  `twitter_username`      VARCHAR(50) DEFAULT NULL,
  `avatar_url`            VARCHAR(500) DEFAULT NULL,
  `github_url`            VARCHAR(500) NOT NULL,
  `account_type`          ENUM('User', 'Organization') DEFAULT 'User',
  `is_hireable`           TINYINT(1) DEFAULT 0,
  `created_at_github`     DATETIME DEFAULT NULL,
  `updated_at_github`     DATETIME DEFAULT NULL,
  `fetched_at`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_username` (`username`),
  INDEX `idx_github_id` (`github_id`),
  INDEX `idx_fetched_at` (`fetched_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: github_profile_stats
-- ============================================================
CREATE TABLE IF NOT EXISTS `github_profile_stats` (
  `id`                       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `profile_id`               INT UNSIGNED NOT NULL,
  `public_repos`             INT UNSIGNED DEFAULT 0,
  `public_gists`             INT UNSIGNED DEFAULT 0,
  `followers`                INT UNSIGNED DEFAULT 0,
  `following`                INT UNSIGNED DEFAULT 0,
  `total_stars_received`     INT UNSIGNED DEFAULT 0,
  `total_forks_received`     INT UNSIGNED DEFAULT 0,
  `total_watchers`           INT UNSIGNED DEFAULT 0,
  `total_open_issues`        INT UNSIGNED DEFAULT 0,
  `original_repos`           INT UNSIGNED DEFAULT 0,
  `forked_repos`             INT UNSIGNED DEFAULT 0,
  `archived_repos`           INT UNSIGNED DEFAULT 0,
  `avg_stars_per_repo`       DECIMAL(10,2) DEFAULT 0.00,
  `avg_forks_per_repo`       DECIMAL(10,2) DEFAULT 0.00,
  `follower_following_ratio` DECIMAL(10,4) DEFAULT 0.0000,
  `has_profile_readme`       TINYINT(1) DEFAULT 0,
  `scored_at`                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`profile_id`) REFERENCES `github_profiles`(`id`) ON DELETE CASCADE,
  INDEX `idx_profile_id` (`profile_id`),
  INDEX `idx_total_stars` (`total_stars_received`),
  INDEX `idx_followers` (`followers`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: github_languages
-- ============================================================
CREATE TABLE IF NOT EXISTS `github_languages` (
  `id`           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `profile_id`   INT UNSIGNED NOT NULL,
  `language`     VARCHAR(100) NOT NULL,
  `repo_count`   INT UNSIGNED DEFAULT 0,
  `percentage`   DECIMAL(5,2) DEFAULT 0.00,
  `is_primary`   TINYINT(1) DEFAULT 0,
  FOREIGN KEY (`profile_id`) REFERENCES `github_profiles`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uq_profile_language` (`profile_id`, `language`),
  INDEX `idx_profile_id` (`profile_id`),
  INDEX `idx_language` (`language`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: github_top_repos
-- ============================================================
CREATE TABLE IF NOT EXISTS `github_top_repos` (
  `id`                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `profile_id`        INT UNSIGNED NOT NULL,
  `repo_github_id`    BIGINT UNSIGNED NOT NULL,
  `repo_name`         VARCHAR(255) NOT NULL,
  `full_name`         VARCHAR(512) NOT NULL,
  `description`       TEXT DEFAULT NULL,
  `repo_url`          VARCHAR(500) NOT NULL,
  `language`          VARCHAR(100) DEFAULT NULL,
  `stars`             INT UNSIGNED DEFAULT 0,
  `forks`             INT UNSIGNED DEFAULT 0,
  `watchers`          INT UNSIGNED DEFAULT 0,
  `open_issues`       INT UNSIGNED DEFAULT 0,
  `is_fork`           TINYINT(1) DEFAULT 0,
  `is_archived`       TINYINT(1) DEFAULT 0,
  `topics`            JSON DEFAULT NULL,
  `created_at_github` DATETIME DEFAULT NULL,
  `pushed_at`         DATETIME DEFAULT NULL,
  FOREIGN KEY (`profile_id`) REFERENCES `github_profiles`(`id`) ON DELETE CASCADE,
  INDEX `idx_profile_id` (`profile_id`),
  INDEX `idx_stars` (`stars` DESC),
  INDEX `idx_repo_github_id` (`repo_github_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE: github_analysis_scores
-- ============================================================
CREATE TABLE IF NOT EXISTS `github_analysis_scores` (
  `id`                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `profile_id`              INT UNSIGNED NOT NULL,
  `overall_score`           DECIMAL(5,2) DEFAULT 0.00,
  `grade`                   CHAR(2) DEFAULT 'F',
  `influence_score`         DECIMAL(5,2) DEFAULT 0.00,
  `activity_score`          DECIMAL(5,2) DEFAULT 0.00,
  `community_score`         DECIMAL(5,2) DEFAULT 0.00,
  `profile_completeness`    DECIMAL(5,2) DEFAULT 0.00,
  `experience_level`        ENUM('Beginner','Intermediate','Advanced','Expert') DEFAULT 'Beginner',
  `developer_type`          VARCHAR(100) DEFAULT NULL,
  `strengths`               JSON DEFAULT NULL,
  `recommendations`         JSON DEFAULT NULL,
  `scored_at`               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`profile_id`) REFERENCES `github_profiles`(`id`) ON DELETE CASCADE,
  INDEX `idx_profile_id` (`profile_id`),
  INDEX `idx_overall_score` (`overall_score` DESC),
  INDEX `idx_grade` (`grade`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- VIEW: v_profile_summary
-- ============================================================
CREATE OR REPLACE VIEW `v_profile_summary` AS
SELECT
  p.id,
  p.username,
  p.name,
  p.avatar_url,
  p.github_url,
  p.bio,
  p.location,
  p.company,
  p.account_type,
  p.is_hireable,
  p.created_at_github,
  s.public_repos,
  s.public_gists,
  s.followers,
  s.following,
  s.total_stars_received,
  s.total_forks_received,
  s.original_repos,
  s.forked_repos,
  s.follower_following_ratio,
  a.overall_score,
  a.grade,
  a.experience_level,
  a.developer_type,
  a.profile_completeness,
  p.fetched_at
FROM github_profiles p
LEFT JOIN github_profile_stats s ON s.profile_id = p.id
LEFT JOIN github_analysis_scores a ON a.profile_id = p.id;
