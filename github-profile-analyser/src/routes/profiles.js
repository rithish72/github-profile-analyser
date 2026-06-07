const express = require('express');
const router = express.Router();
const {
  analyseUser,
  getAllProfiles,
  getProfile,
  deleteProfile,
  getProfileRepos,
  getProfileLanguages,
  getPlatformStats,
  getRateLimit
} = require('../controllers/profileController');
const { usernameParam, profileListQuery } = require('../middleware/validation');

// ─── Analysis ────────────────────────────────────────────────────────────────

/**
 * @route  POST /api/profiles/analyse/:username
 * @desc   Fetch GitHub profile data, analyse it, and store in DB
 * @query  force_refresh=true (bypass cache)
 * @access Public
 */
router.post('/profiles/analyse/:username', usernameParam, analyseUser);

// ─── Profile Listing ──────────────────────────────────────────────────────────

/**
 * @route  GET /api/profiles
 * @desc   Get all analysed profiles (paginated, sortable, searchable)
 * @query  page, limit, sort_by, sort_order, search
 * @access Public
 */
router.get('/profiles', profileListQuery, getAllProfiles);

// ─── Single Profile ───────────────────────────────────────────────────────────

/**
 * @route  GET /api/profiles/:username
 * @desc   Get full analysis of a single profile by username
 * @access Public
 */
router.get('/profiles/:username', usernameParam, getProfile);

/**
 * @route  DELETE /api/profiles/:username
 * @desc   Delete a profile and all its data from the database
 * @access Public
 */
router.delete('/profiles/:username', usernameParam, deleteProfile);

/**
 * @route  GET /api/profiles/:username/repos
 * @desc   Get top repositories for a profile
 * @query  limit (default 10, max 10)
 * @access Public
 */
router.get('/profiles/:username/repos', usernameParam, getProfileRepos);

/**
 * @route  GET /api/profiles/:username/languages
 * @desc   Get programming language breakdown for a profile
 * @access Public
 */
router.get('/profiles/:username/languages', usernameParam, getProfileLanguages);

// ─── Platform & Utilities ────────────────────────────────────────────────────

/**
 * @route  GET /api/stats
 * @desc   Get platform-wide statistics (total profiles, top scorers, grade distribution)
 * @access Public
 */
router.get('/stats', getPlatformStats);

/**
 * @route  GET /api/rate-limit
 * @desc   Check current GitHub API rate limit status
 * @access Public
 */
router.get('/rate-limit', getRateLimit);

module.exports = router;
