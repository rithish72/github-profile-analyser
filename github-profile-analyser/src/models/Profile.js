const { query, queryOne, transaction } = require("../config/database");
const logger = require("../utils/logger");

class ProfileModel {
	/**
	 * Find profile by username
	 */
	static async findByUsername(username) {
		return queryOne(
			`SELECT p.*, s.public_repos, s.public_gists, s.followers, s.following, s.total_stars_received, s.total_forks_received, s.total_watchers, s.total_open_issues, s.original_repos, s.forked_repos, s.archived_repos, s.avg_stars_per_repo, s.avg_forks_per_repo, s.follower_following_ratio, s.has_profile_readme, a.overall_score, a.grade, a.influence_score, a.activity_score, a.community_score, a.profile_completeness, a.experience_level, a.developer_type, a.strengths, a.recommendations, a.scored_at FROM github_profiles p LEFT JOIN github_profile_stats s ON s.profile_id = p.id LEFT JOIN github_analysis_scores a ON a.profile_id = p.id WHERE p.username = ?`,
			[username.toLowerCase()],
		);
	}

	/**
	 * Find profile by ID
	 */
	static async findById(id) {
		return queryOne(
			`SELECT p.*, s.public_repos, s.public_gists, s.followers, s.following, s.total_stars_received, s.total_forks_received, s.total_watchers, s.total_open_issues, s.original_repos, s.forked_repos, s.archived_repos, s.avg_stars_per_repo, s.avg_forks_per_repo, s.follower_following_ratio, s.has_profile_readme, a.overall_score, a.grade, a.influence_score, a.activity_score, a.community_score, a.profile_completeness, a.experience_level, a.developer_type, a.strengths, a.recommendations, a.scored_at FROM github_profiles p LEFT JOIN github_profile_stats s ON s.profile_id = p.id LEFT JOIN github_analysis_scores a ON a.profile_id = p.id WHERE p.id = ?`,
			[id],
		);
	}

	/**
	 * Get all analysed profiles with optional pagination and sorting
	 */
	static async findAll({
		page = 1,
		limit = 20,
		sortBy = "fetched_at",
		sortOrder = "DESC",
		search = "",
	} = {}) {
		const offset = (page - 1) * limit;
		const allowedSortFields = {
			fetched_at: "p.fetched_at",
			username: "p.username",
			followers: "s.followers",
			total_stars: "s.total_stars_received",
			overall_score: "a.overall_score",
			public_repos: "s.public_repos",
			created_at: "p.created_at",
		};

		const sortField = allowedSortFields[sortBy] || "p.fetched_at";
		const order = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

		let whereClause = "";
		const params = [];

		if (search) {
			whereClause =
				"WHERE (p.username LIKE ? OR p.name LIKE ? OR p.location LIKE ?)";
			const searchParam = `%${search}%`;
			params.push(searchParam, searchParam, searchParam);
		}

		// Get total count
		const countSql = `SELECT COUNT(*) as total FROM github_profiles p ${whereClause}`;
		const countResult = await queryOne(countSql, params);
		const total = countResult ? parseInt(countResult.total, 10) : 0;

		// Get profiles with pagination
		const profilesSql = `SELECT p.id, p.github_id, p.username, p.name, p.avatar_url, p.github_url, p.bio, p.location, p.company, p.account_type, p.is_hireable, p.created_at_github, p.fetched_at, s.public_repos, s.followers, s.following, s.total_stars_received, s.total_forks_received, s.original_repos, s.follower_following_ratio, a.overall_score, a.grade, a.experience_level, a.developer_type FROM github_profiles p LEFT JOIN github_profile_stats s ON s.profile_id = p.id LEFT JOIN github_analysis_scores a ON a.profile_id = p.id ${whereClause} ORDER BY ${sortField} ${order} LIMIT ${parseInt(limit, 10)} OFFSET ${parseInt(offset, 10)}`;
		const profiles = await query(profilesSql, params);

		return {
			profiles,
			pagination: {
				total,
				page,
				limit,
				totalPages: Math.ceil(total / limit),
				hasNext: page < Math.ceil(total / limit),
				hasPrev: page > 1,
			},
		};
	}

	/**
	 * Get languages for a profile
	 */
	static async getLanguages(profileId) {
		return query(
			`SELECT language, repo_count, percentage, is_primary
       FROM github_languages
       WHERE profile_id = ?
       ORDER BY repo_count DESC`,
			[profileId],
		);
	}

	/**
	 * Get top repos for a profile
	 */
	static async getTopRepos(profileId, limit = 10) {
		const parsedLimit = Math.min(
			100,
			Math.max(1, parseInt(limit, 10) || 10),
		);
		return query(
			`SELECT repo_name, full_name, description, repo_url, language, stars, forks, watchers, open_issues, is_fork, is_archived, topics, created_at_github, pushed_at FROM github_top_repos WHERE profile_id = ? ORDER BY stars DESC LIMIT ${parsedLimit}`,
			[profileId],
		);
	}

	/**
	 * Upsert a full profile analysis (profile + stats + languages + repos + scores)
	 */
	static async upsert(user, analysis) {
		return transaction(async (conn) => {
			const { stats, languages, topRepos, scores } = analysis;

			// Upsert main profile
			await conn.execute(
				`INSERT INTO github_profiles 
          (github_id, username, name, email, bio, company, location, blog,
           twitter_username, avatar_url, github_url, account_type, is_hireable,
           created_at_github, updated_at_github, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           email = VALUES(email),
           bio = VALUES(bio),
           company = VALUES(company),
           location = VALUES(location),
           blog = VALUES(blog),
           twitter_username = VALUES(twitter_username),
           avatar_url = VALUES(avatar_url),
           account_type = VALUES(account_type),
           is_hireable = VALUES(is_hireable),
           updated_at_github = VALUES(updated_at_github),
           fetched_at = NOW()`,
				[
					user.id,
					user.login.toLowerCase(),
					user.name || null,
					user.email || null,
					user.bio || null,
					user.company || null,
					user.location || null,
					user.blog || null,
					user.twitter_username || null,
					user.avatar_url || null,
					user.html_url,
					user.type || "User",
					user.hireable ? 1 : 0,
					user.created_at ? new Date(user.created_at) : null,
					user.updated_at ? new Date(user.updated_at) : null,
				],
			);

			// Get profile ID
			const [profileRows] = await conn.execute(
				"SELECT id FROM github_profiles WHERE username = ?",
				[user.login.toLowerCase()],
			);
			const profileId = profileRows[0].id;

			// Upsert stats
			await conn.execute(
				`INSERT INTO github_profile_stats
          (profile_id, public_repos, public_gists, followers, following,
           total_stars_received, total_forks_received, total_watchers, total_open_issues,
           original_repos, forked_repos, archived_repos, avg_stars_per_repo,
           avg_forks_per_repo, follower_following_ratio, has_profile_readme, scored_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           public_repos = VALUES(public_repos),
           public_gists = VALUES(public_gists),
           followers = VALUES(followers),
           following = VALUES(following),
           total_stars_received = VALUES(total_stars_received),
           total_forks_received = VALUES(total_forks_received),
           total_watchers = VALUES(total_watchers),
           total_open_issues = VALUES(total_open_issues),
           original_repos = VALUES(original_repos),
           forked_repos = VALUES(forked_repos),
           archived_repos = VALUES(archived_repos),
           avg_stars_per_repo = VALUES(avg_stars_per_repo),
           avg_forks_per_repo = VALUES(avg_forks_per_repo),
           follower_following_ratio = VALUES(follower_following_ratio),
           has_profile_readme = VALUES(has_profile_readme),
           scored_at = NOW()`,
				[
					profileId,
					stats.publicRepos,
					stats.publicGists,
					stats.followers,
					stats.following,
					stats.totalStarsReceived,
					stats.totalForksReceived,
					stats.totalWatchers,
					stats.totalOpenIssues,
					stats.originalRepos,
					stats.forkedRepos,
					stats.archivedRepos,
					stats.avgStarsPerRepo,
					stats.avgForksPerRepo,
					stats.followerFollowingRatio,
					stats.hasProfileReadme ? 1 : 0,
				],
			);

			// Replace languages (delete + insert)
			await conn.execute(
				"DELETE FROM github_languages WHERE profile_id = ?",
				[profileId],
			);
			for (const lang of languages) {
				await conn.execute(
					`INSERT INTO github_languages (profile_id, language, repo_count, percentage, is_primary)
           VALUES (?, ?, ?, ?, ?)`,
					[
						profileId,
						lang.language || "Unknown",
						lang.repoCount || 0,
						lang.percentage || 0,
						lang.isPrimary ? 1 : 0,
					],
				);
			}

			// Replace top repos (delete + insert)
			await conn.execute(
				"DELETE FROM github_top_repos WHERE profile_id = ?",
				[profileId],
			);
			for (const repo of topRepos) {
				await conn.execute(
					`INSERT INTO github_top_repos
            (profile_id, repo_github_id, repo_name, full_name, description, repo_url,
             language, stars, forks, watchers, open_issues, is_fork, is_archived,
             topics, created_at_github, pushed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
					[
						profileId,
						repo.repoGithubId || null,
						repo.repoName || null,
						repo.fullName || null,
						repo.description || null,
						repo.repoUrl || null,
						repo.language || null,
						repo.stars || 0,
						repo.forks || 0,
						repo.watchers || 0,
						repo.openIssues || 0,
						repo.isFork ? 1 : 0,
						repo.isArchived ? 1 : 0,
						JSON.stringify(repo.topics || []),
						repo.createdAtGithub || null,
						repo.pushedAt || null,
					],
				);
			}

			// Upsert analysis scores
			await conn.execute(
				`INSERT INTO github_analysis_scores
          (profile_id, overall_score, grade, influence_score, activity_score,
           community_score, profile_completeness, experience_level, developer_type,
           strengths, recommendations, scored_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           overall_score = VALUES(overall_score),
           grade = VALUES(grade),
           influence_score = VALUES(influence_score),
           activity_score = VALUES(activity_score),
           community_score = VALUES(community_score),
           profile_completeness = VALUES(profile_completeness),
           experience_level = VALUES(experience_level),
           developer_type = VALUES(developer_type),
           strengths = VALUES(strengths),
           recommendations = VALUES(recommendations),
           scored_at = NOW()`,
				[
					profileId,
					scores?.overallScore || 0,
					scores?.grade || "N/A",
					scores?.influenceScore || 0,
					scores?.activityScore || 0,
					scores?.communityScore || 0,
					scores?.profileCompleteness || 0,
					scores?.experienceLevel || "Unknown",
					scores?.developerType || "Unknown",
					JSON.stringify(scores?.strengths || []),
					JSON.stringify(scores?.recommendations || []),
				],
			);

			return profileId;
		});
	}

	/**
	 * Delete a profile and all related data
	 */
	static async delete(username) {
		const profile = await queryOne(
			"SELECT id FROM github_profiles WHERE username = ?",
			[username.toLowerCase()],
		);
		if (!profile) return false;

		await query("DELETE FROM github_profiles WHERE id = ?", [profile.id]);
		return true;
	}

	/**
	 * Check if profile needs refresh (older than cacheTTL seconds)
	 */
	static isCacheStale(fetchedAt, ttlSeconds) {
		if (!fetchedAt) return true;
		const fetchedTime = new Date(fetchedAt).getTime();
		const now = Date.now();
		return (now - fetchedTime) / 1000 > ttlSeconds;
	}

	/**
	 * Get platform statistics
	 */
	static async getPlatformStats() {
		const [totalProfiles] = await query(
			"SELECT COUNT(*) as count FROM github_profiles",
		);
		const [avgScore] = await query(
			"SELECT AVG(overall_score) as avg_score FROM github_analysis_scores",
		);
		const topProfiles = await query(
			`SELECT p.username, p.name, p.avatar_url, a.overall_score, a.grade, s.followers
       FROM github_profiles p
       JOIN github_analysis_scores a ON a.profile_id = p.id
       JOIN github_profile_stats s ON s.profile_id = p.id
       ORDER BY a.overall_score DESC
       LIMIT 5`,
		);
		const gradeDist = await query(
			`SELECT grade, COUNT(*) as count
       FROM github_analysis_scores
       GROUP BY grade
       ORDER BY FIELD(grade, 'A+','A','B+','B','C+','C','D','F')`,
		);

		return {
			totalProfilesAnalysed: totalProfiles.count,
			averageScore: avgScore.avg_score
				? parseFloat(parseFloat(avgScore.avg_score).toFixed(2))
				: 0,
			topProfiles,
			gradeDistribution: gradeDist,
		};
	}
}

module.exports = ProfileModel;
