const axios = require('axios');
const logger = require('../utils/logger');

const GITHUB_API_BASE = 'https://api.github.com';
const MAX_REPOS_TO_FETCH = 100; // GitHub max per page

class GitHubService {
  constructor() {
    this.client = axios.create({
      baseURL: GITHUB_API_BASE,
      timeout: 15000,
      headers: {
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'GitHub-Profile-Analyser/1.0',
        ...(process.env.GITHUB_TOKEN && {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
        })
      }
    });

    // Response interceptor for logging
    this.client.interceptors.response.use(
      (response) => {
        const remaining = response.headers['x-ratelimit-remaining'];
        const limit = response.headers['x-ratelimit-limit'];
        if (remaining && parseInt(remaining) < 10) {
          logger.warn(`⚠️  GitHub rate limit low: ${remaining}/${limit} requests remaining`);
        }
        return response;
      },
      (error) => {
        if (error.response) {
          const { status, data } = error.response;
          if (status === 404) {
            throw { statusCode: 404, message: `GitHub user not found` };
          }
          if (status === 403) {
            const resetTime = error.response.headers['x-ratelimit-reset'];
            const resetDate = resetTime ? new Date(resetTime * 1000).toISOString() : 'unknown';
            throw {
              statusCode: 429,
              message: `GitHub API rate limit exceeded. Resets at: ${resetDate}`
            };
          }
          if (status === 401) {
            throw { statusCode: 401, message: 'Invalid or expired GitHub token' };
          }
          throw {
            statusCode: status,
            message: data?.message || 'GitHub API error'
          };
        }
        if (error.code === 'ECONNABORTED') {
          throw { statusCode: 504, message: 'GitHub API request timed out' };
        }
        throw error;
      }
    );
  }

  /**
   * Fetch user profile data
   */
  async getUser(username) {
    logger.debug(`Fetching GitHub profile for: ${username}`);
    const { data } = await this.client.get(`/users/${username}`);
    return data;
  }

  /**
   * Fetch all public repositories for a user (handles pagination)
   */
  async getRepositories(username) {
    logger.debug(`Fetching repositories for: ${username}`);
    let allRepos = [];
    let page = 1;
    const perPage = 100;

    while (true) {
      const { data } = await this.client.get(`/users/${username}/repos`, {
        params: {
          type: 'public',
          sort: 'updated',
          direction: 'desc',
          per_page: perPage,
          page
        }
      });

      allRepos = allRepos.concat(data);

      // Stop if we got fewer results than perPage (last page) or hit our limit
      if (data.length < perPage || allRepos.length >= MAX_REPOS_TO_FETCH) {
        break;
      }
      page++;
    }

    return allRepos.slice(0, MAX_REPOS_TO_FETCH);
  }

  /**
   * Get rate limit status
   */
  async getRateLimit() {
    const { data } = await this.client.get('/rate_limit');
    return data.rate;
  }

  /**
   * Fetch complete profile analysis data (user + repos)
   */
  async getFullProfileData(username) {
    const [user, repos] = await Promise.all([
      this.getUser(username),
      this.getRepositories(username)
    ]);

    return { user, repos };
  }
}

module.exports = new GitHubService();
