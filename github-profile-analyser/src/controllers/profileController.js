const githubService = require("../utils/githubService");
const { analyseProfile } = require("../utils/analyser");
const ProfileModel = require("../models/Profile");
const logger = require("../utils/logger");

const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 3600;

/**
 * POST /api/profiles/analyse/:username
 * Fetch GitHub profile, analyse it, and store in DB
 */
const analyseUser = async (req, res) => {
	const { username } = req.params;
	const { force_refresh = false } = req.query;

	try {
		// Check cache unless force refresh
		if (!force_refresh) {
			const existing = await ProfileModel.findByUsername(username);
			if (
				existing &&
				!ProfileModel.isCacheStale(existing.fetched_at, CACHE_TTL)
			) {
				logger.debug(`Cache hit for username: ${username}`);
				const [languages, topRepos] = await Promise.all([
					ProfileModel.getLanguages(existing.id),
					ProfileModel.getTopRepos(existing.id),
				]);

				return res.status(200).json({
					success: true,
					message: "Profile retrieved from cache",
					cached: true,
					data: formatProfileResponse(existing, languages, topRepos),
				});
			}
		}

		// Fetch from GitHub
		logger.info(`Fetching GitHub profile: ${username}`);
		const { user, repos } =
			await githubService.getFullProfileData(username);

		// Analyse
		const analysis = analyseProfile(user, repos);

		// Store in DB
		const profileId = await ProfileModel.upsert(user, analysis);
		logger.info(`Profile saved/updated: ${username} (id: ${profileId})`);

		// Fetch saved profile for consistent response format
		const savedProfile = await ProfileModel.findById(profileId);
		const [languages, topRepos] = await Promise.all([
			ProfileModel.getLanguages(profileId),
			ProfileModel.getTopRepos(profileId),
		]);

		return res.status(200).json({
			success: true,
			message: `Profile for '${username}' analysed and stored successfully`,
			cached: false,
			data: formatProfileResponse(savedProfile, languages, topRepos),
		});
	} catch (error) {
		return handleError(res, error, `analyseUser(${username})`);
	}
};

/**
 * GET /api/profiles
 * Get all analysed profiles with pagination, sorting, search
 */
const getAllProfiles = async (req, res) => {
	try {
		const {
			page = "1",
			limit = "20",
			sort_by = "fetched_at",
			sort_order = "DESC",
			search = "",
		} = req.query;

		const parsedPage = Math.max(1, parseInt(page, 10) || 1);
		const parsedLimit = Math.min(
			100,
			Math.max(1, parseInt(limit, 10) || 20),
		);

		const result = await ProfileModel.findAll({
			page: parsedPage,
			limit: parsedLimit,
			sortBy: sort_by,
			sortOrder: sort_order,
			search,
		});

		return res.status(200).json({
			success: true,
			message: "Profiles retrieved successfully",
			...result,
		});
	} catch (error) {
		return handleError(res, error, "getAllProfiles");
	}
};

/**
 * GET /api/profiles/:username
 * Get a single analysed profile by username
 */
const getProfile = async (req, res) => {
	const { username } = req.params;

	try {
		const profile = await ProfileModel.findByUsername(username);

		if (!profile) {
			return res.status(404).json({
				success: false,
				message: `Profile for '${username}' not found. Use POST /api/profiles/analyse/${username} to analyse it first.`,
			});
		}

		const [languages, topRepos] = await Promise.all([
			ProfileModel.getLanguages(profile.id),
			ProfileModel.getTopRepos(profile.id),
		]);

		return res.status(200).json({
			success: true,
			message: "Profile retrieved successfully",
			data: formatProfileResponse(profile, languages, topRepos),
		});
	} catch (error) {
		return handleError(res, error, `getProfile(${username})`);
	}
};

/**
 * DELETE /api/profiles/:username
 * Remove a profile and all its data from the database
 */
const deleteProfile = async (req, res) => {
	const { username } = req.params;

	try {
		const deleted = await ProfileModel.delete(username);

		if (!deleted) {
			return res.status(404).json({
				success: false,
				message: `Profile for '${username}' not found`,
			});
		}

		return res.status(200).json({
			success: true,
			message: `Profile for '${username}' deleted successfully`,
		});
	} catch (error) {
		return handleError(res, error, `deleteProfile(${username})`);
	}
};

/**
 * GET /api/profiles/:username/repos
 * Get only the top repositories for a profile
 */
const getProfileRepos = async (req, res) => {
	const { username } = req.params;
	const { limit = 10 } = req.query;

	try {
		const profile = await ProfileModel.findByUsername(username);

		if (!profile) {
			return res.status(404).json({
				success: false,
				message: `Profile for '${username}' not found`,
			});
		}

		const repos = await ProfileModel.getTopRepos(
			profile.id,
			parseInt(limit),
		);
		const parsedRepos = repos.map((r) => ({
			...r,
			topics:
				typeof r.topics === "string" ? JSON.parse(r.topics) : r.topics,
		}));

		return res.status(200).json({
			success: true,
			message: `Top repositories for '${username}' retrieved successfully`,
			data: {
				username: profile.username,
				total_returned: parsedRepos.length,
				repos: parsedRepos,
			},
		});
	} catch (error) {
		return handleError(res, error, `getProfileRepos(${username})`);
	}
};

/**
 * GET /api/profiles/:username/languages
 * Get language breakdown for a profile
 */
const getProfileLanguages = async (req, res) => {
	const { username } = req.params;

	try {
		const profile = await ProfileModel.findByUsername(username);

		if (!profile) {
			return res.status(404).json({
				success: false,
				message: `Profile for '${username}' not found`,
			});
		}

		const languages = await ProfileModel.getLanguages(profile.id);

		return res.status(200).json({
			success: true,
			message: `Language breakdown for '${username}' retrieved successfully`,
			data: {
				username: profile.username,
				total_languages: languages.length,
				primary_language:
					languages.find((l) => l.is_primary)?.language || null,
				languages,
			},
		});
	} catch (error) {
		return handleError(res, error, `getProfileLanguages(${username})`);
	}
};

/**
 * GET /api/stats
 * Get platform-wide statistics
 */
const getPlatformStats = async (req, res) => {
	try {
		const stats = await ProfileModel.getPlatformStats();

		return res.status(200).json({
			success: true,
			message: "Platform statistics retrieved successfully",
			data: stats,
		});
	} catch (error) {
		return handleError(res, error, "getPlatformStats");
	}
};

/**
 * GET /api/rate-limit
 * Check GitHub API rate limit status
 */
const getRateLimit = async (req, res) => {
	try {
		const rateLimit = await githubService.getRateLimit();
		const resetDate = new Date(rateLimit.reset * 1000);

		return res.status(200).json({
			success: true,
			data: {
				limit: rateLimit.limit,
				used: rateLimit.used,
				remaining: rateLimit.remaining,
				resets_at: resetDate.toISOString(),
				has_token: !!process.env.GITHUB_TOKEN,
			},
		});
	} catch (error) {
		return handleError(res, error, "getRateLimit");
	}
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatProfileResponse(profile, languages = [], topRepos = []) {
	const parsedStrengths =
		typeof profile.strengths === "string"
			? JSON.parse(profile.strengths)
			: profile.strengths || [];
	const parsedRecommendations =
		typeof profile.recommendations === "string"
			? JSON.parse(profile.recommendations)
			: profile.recommendations || [];
	const parsedTopRepos = topRepos.map((r) => ({
		...r,
		topics: typeof r.topics === "string" ? JSON.parse(r.topics) : r.topics,
	}));

	return {
		id: profile.id,
		github_id: profile.github_id,
		username: profile.username,
		name: profile.name,
		avatar_url: profile.avatar_url,
		github_url: profile.github_url,
		bio: profile.bio,
		location: profile.location,
		company: profile.company,
		email: profile.email,
		blog: profile.blog,
		twitter_username: profile.twitter_username,
		account_type: profile.account_type,
		is_hireable: profile.is_hireable === 1 || profile.is_hireable === true,
		created_at_github: profile.created_at_github,
		fetched_at: profile.fetched_at,
		stats: {
			public_repos: profile.public_repos,
			public_gists: profile.public_gists,
			followers: profile.followers,
			following: profile.following,
			total_stars_received: profile.total_stars_received,
			total_forks_received: profile.total_forks_received,
			total_watchers: profile.total_watchers,
			total_open_issues: profile.total_open_issues,
			original_repos: profile.original_repos,
			forked_repos: profile.forked_repos,
			archived_repos: profile.archived_repos,
			avg_stars_per_repo: profile.avg_stars_per_repo,
			avg_forks_per_repo: profile.avg_forks_per_repo,
			follower_following_ratio: profile.follower_following_ratio,
			has_profile_readme:
				profile.has_profile_readme === 1 ||
				profile.has_profile_readme === true,
		},
		analysis: {
			overall_score: profile.overall_score,
			grade: profile.grade,
			influence_score: profile.influence_score,
			activity_score: profile.activity_score,
			community_score: profile.community_score,
			profile_completeness: profile.profile_completeness,
			experience_level: profile.experience_level,
			developer_type: profile.developer_type,
			strengths: parsedStrengths,
			recommendations: parsedRecommendations,
		},
		languages,
		top_repos: parsedTopRepos,
	};
}

function handleError(res, error, context) {
	logger.error(`Error in ${context}:`, error);

	if (error.statusCode) {
		return res.status(error.statusCode).json({
			success: false,
			message: error.message,
		});
	}

	return res.status(500).json({
		success: false,
		message: "Internal server error",
		...(process.env.NODE_ENV === "development" && { error: error.message }),
	});
}

module.exports = {
	analyseUser,
	getAllProfiles,
	getProfile,
	deleteProfile,
	getProfileRepos,
	getProfileLanguages,
	getPlatformStats,
	getRateLimit,
};
