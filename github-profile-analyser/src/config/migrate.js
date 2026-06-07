require('dotenv').config();
const mysql = require('mysql2/promise');

const SCHEMA_SQL = `
-- ============================================================
-- GitHub Profile Analyser - Database Schema
-- Version: 1.0.0
-- ============================================================

CREATE DATABASE IF NOT EXISTS \`github_analyser\`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE \`github_analyser\`;

-- ============================================================
-- TABLE: github_profiles
-- Stores core GitHub user profile information and analysis
-- ============================================================
CREATE TABLE IF NOT EXISTS \`github_profiles\` (
  \`id\`                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  \`github_id\`             BIGINT UNSIGNED NOT NULL UNIQUE COMMENT 'GitHub unique user ID',
  \`username\`              VARCHAR(39) NOT NULL UNIQUE COMMENT 'GitHub login/username',
  \`name\`                  VARCHAR(255) DEFAULT NULL COMMENT 'Display name',
  \`email\`                 VARCHAR(255) DEFAULT NULL COMMENT 'Public email',
  \`bio\`                   TEXT DEFAULT NULL COMMENT 'Profile bio',
  \`company\`               VARCHAR(255) DEFAULT NULL,
  \`location\`              VARCHAR(255) DEFAULT NULL,
  \`blog\`                  VARCHAR(500) DEFAULT NULL COMMENT 'Personal website/blog URL',
  \`twitter_username\`      VARCHAR(50) DEFAULT NULL,
  \`avatar_url\`            VARCHAR(500) DEFAULT NULL,
  \`github_url\`            VARCHAR(500) NOT NULL COMMENT 'Profile URL on GitHub',
  \`account_type\`          ENUM('User', 'Organization') DEFAULT 'User',
  \`is_hireable\`           TINYINT(1) DEFAULT 0 COMMENT '1 if user is open to hiring',
  \`created_at_github\`     DATETIME DEFAULT NULL COMMENT 'GitHub account creation date',
  \`updated_at_github\`     DATETIME DEFAULT NULL COMMENT 'Last GitHub profile update',
  \`fetched_at\`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When we last fetched from GitHub',
  \`created_at\`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX \`idx_username\` (\`username\`),
  INDEX \`idx_github_id\` (\`github_id\`),
  INDEX \`idx_fetched_at\` (\`fetched_at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='GitHub user profile data';

-- ============================================================
-- TABLE: github_profile_stats
-- Stores quantitative metrics/insights for each profile
-- ============================================================
CREATE TABLE IF NOT EXISTS \`github_profile_stats\` (
  \`id\`                       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  \`profile_id\`               INT UNSIGNED NOT NULL,
  \`public_repos\`             INT UNSIGNED DEFAULT 0 COMMENT 'Total public repositories',
  \`public_gists\`             INT UNSIGNED DEFAULT 0 COMMENT 'Total public gists',
  \`followers\`                INT UNSIGNED DEFAULT 0 COMMENT 'Number of followers',
  \`following\`                INT UNSIGNED DEFAULT 0 COMMENT 'Number of accounts followed',
  \`total_stars_received\`     INT UNSIGNED DEFAULT 0 COMMENT 'Total stars across all repos',
  \`total_forks_received\`     INT UNSIGNED DEFAULT 0 COMMENT 'Total forks across all repos',
  \`total_watchers\`           INT UNSIGNED DEFAULT 0,
  \`total_open_issues\`        INT UNSIGNED DEFAULT 0 COMMENT 'Sum of open issues across repos',
  \`original_repos\`           INT UNSIGNED DEFAULT 0 COMMENT 'Non-forked repos',
  \`forked_repos\`             INT UNSIGNED DEFAULT 0 COMMENT 'Forked repos',
  \`archived_repos\`           INT UNSIGNED DEFAULT 0,
  \`avg_stars_per_repo\`       DECIMAL(10,2) DEFAULT 0.00,
  \`avg_forks_per_repo\`       DECIMAL(10,2) DEFAULT 0.00,
  \`follower_following_ratio\` DECIMAL(10,4) DEFAULT 0.0000 COMMENT '>1 means more followers than following',
  \`has_profile_readme\`       TINYINT(1) DEFAULT 0,
  \`scored_at\`                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`profile_id\`) REFERENCES \`github_profiles\`(\`id\`) ON DELETE CASCADE,
  INDEX \`idx_profile_id\` (\`profile_id\`),
  INDEX \`idx_total_stars\` (\`total_stars_received\`),
  INDEX \`idx_followers\` (\`followers\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Quantitative stats and metrics derived from GitHub profile';

-- ============================================================
-- TABLE: github_languages
-- Stores programming languages used across all repositories
-- ============================================================
CREATE TABLE IF NOT EXISTS \`github_languages\` (
  \`id\`           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  \`profile_id\`   INT UNSIGNED NOT NULL,
  \`language\`     VARCHAR(100) NOT NULL COMMENT 'Programming language name',
  \`repo_count\`   INT UNSIGNED DEFAULT 0 COMMENT 'Number of repos using this language',
  \`percentage\`   DECIMAL(5,2) DEFAULT 0.00 COMMENT 'Percentage of repos using this language',
  \`is_primary\`   TINYINT(1) DEFAULT 0 COMMENT '1 if this is the most used language',
  FOREIGN KEY (\`profile_id\`) REFERENCES \`github_profiles\`(\`id\`) ON DELETE CASCADE,
  UNIQUE KEY \`uq_profile_language\` (\`profile_id\`, \`language\`),
  INDEX \`idx_profile_id\` (\`profile_id\`),
  INDEX \`idx_language\` (\`language\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Programming languages used across all public repositories';

-- ============================================================
-- TABLE: github_top_repos
-- Stores the top repositories for each profile (by stars)
-- ============================================================
CREATE TABLE IF NOT EXISTS \`github_top_repos\` (
  \`id\`                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  \`profile_id\`        INT UNSIGNED NOT NULL,
  \`repo_github_id\`    BIGINT UNSIGNED NOT NULL COMMENT 'GitHub repository ID',
  \`repo_name\`         VARCHAR(255) NOT NULL,
  \`full_name\`         VARCHAR(512) NOT NULL COMMENT 'owner/repo',
  \`description\`       TEXT DEFAULT NULL,
  \`repo_url\`          VARCHAR(500) NOT NULL,
  \`language\`          VARCHAR(100) DEFAULT NULL COMMENT 'Primary language',
  \`stars\`             INT UNSIGNED DEFAULT 0,
  \`forks\`             INT UNSIGNED DEFAULT 0,
  \`watchers\`          INT UNSIGNED DEFAULT 0,
  \`open_issues\`       INT UNSIGNED DEFAULT 0,
  \`is_fork\`           TINYINT(1) DEFAULT 0,
  \`is_archived\`       TINYINT(1) DEFAULT 0,
  \`topics\`            JSON DEFAULT NULL COMMENT 'Array of repository topics/tags',
  \`created_at_github\` DATETIME DEFAULT NULL,
  \`pushed_at\`         DATETIME DEFAULT NULL COMMENT 'Last push date',
  FOREIGN KEY (\`profile_id\`) REFERENCES \`github_profiles\`(\`id\`) ON DELETE CASCADE,
  INDEX \`idx_profile_id\` (\`profile_id\`),
  INDEX \`idx_stars\` (\`stars\` DESC),
  INDEX \`idx_repo_github_id\` (\`repo_github_id\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Top repositories per profile (stored by star count)';

-- ============================================================
-- TABLE: github_analysis_scores
-- Stores computed developer scores/grades per analysis run
-- ============================================================
CREATE TABLE IF NOT EXISTS \`github_analysis_scores\` (
  \`id\`                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  \`profile_id\`              INT UNSIGNED NOT NULL,
  \`overall_score\`           DECIMAL(5,2) DEFAULT 0.00 COMMENT 'Composite score out of 100',
  \`grade\`                   CHAR(2) DEFAULT 'F' COMMENT 'Letter grade: A+,A,B+,B,C+,C,D,F',
  \`influence_score\`         DECIMAL(5,2) DEFAULT 0.00 COMMENT 'Based on followers and stars',
  \`activity_score\`          DECIMAL(5,2) DEFAULT 0.00 COMMENT 'Based on repos and recency',
  \`community_score\`         DECIMAL(5,2) DEFAULT 0.00 COMMENT 'Based on forks and collaboration',
  \`profile_completeness\`    DECIMAL(5,2) DEFAULT 0.00 COMMENT 'How complete the profile is 0-100',
  \`experience_level\`        ENUM('Beginner','Intermediate','Advanced','Expert') DEFAULT 'Beginner',
  \`developer_type\`          VARCHAR(100) DEFAULT NULL COMMENT 'e.g. Open Source Contributor, Solo Developer',
  \`strengths\`               JSON DEFAULT NULL COMMENT 'Array of identified strengths',
  \`recommendations\`         JSON DEFAULT NULL COMMENT 'Array of actionable suggestions',
  \`scored_at\`               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (\`profile_id\`) REFERENCES \`github_profiles\`(\`id\`) ON DELETE CASCADE,
  INDEX \`idx_profile_id\` (\`profile_id\`),
  INDEX \`idx_overall_score\` (\`overall_score\` DESC),
  INDEX \`idx_grade\` (\`grade\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Computed developer scores and qualitative analysis';

-- ============================================================
-- VIEW: v_profile_summary
-- Convenient view joining all profile tables
-- ============================================================
CREATE OR REPLACE VIEW \`v_profile_summary\` AS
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
`;

async function migrate() {
  let connection;
  try {
    // Connect without specifying a database first
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true
    });

    console.log('🔗 Connected to MySQL');
    console.log('📦 Running migrations...');

    await connection.query(SCHEMA_SQL);

    console.log('✅ Database migrated successfully!');
    console.log('   Tables created:');
    console.log('   - github_profiles');
    console.log('   - github_profile_stats');
    console.log('   - github_languages');
    console.log('   - github_top_repos');
    console.log('   - github_analysis_scores');
    console.log('   - v_profile_summary (VIEW)');
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

if (require.main === module) {
  migrate();
}

module.exports = { migrate, SCHEMA_SQL };
