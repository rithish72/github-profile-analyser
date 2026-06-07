const {
  analyseProfile,
  computeStats,
  computeLanguages,
  getTopRepos,
  computeScores
} = require('../src/utils/analyser');

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const mockUser = {
  id: 123456,
  login: 'testuser',
  name: 'Test User',
  email: 'test@example.com',
  bio: 'Full stack developer',
  company: 'TestCo',
  location: 'New York',
  blog: 'https://testuser.dev',
  twitter_username: 'testuser',
  avatar_url: 'https://avatars.githubusercontent.com/u/123456',
  html_url: 'https://github.com/testuser',
  public_repos: 15,
  public_gists: 5,
  followers: 120,
  following: 80,
  type: 'User',
  hireable: true,
  created_at: '2018-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z'
};

const makeRepo = (overrides = {}) => ({
  id: Math.floor(Math.random() * 1000000),
  name: 'test-repo',
  full_name: 'testuser/test-repo',
  description: 'A test repo',
  html_url: 'https://github.com/testuser/test-repo',
  language: 'JavaScript',
  stargazers_count: 10,
  forks_count: 2,
  watchers_count: 10,
  open_issues_count: 1,
  fork: false,
  archived: false,
  topics: ['web', 'nodejs'],
  pushed_at: new Date().toISOString(),
  created_at: '2020-01-01T00:00:00Z',
  ...overrides
});

const mockRepos = [
  makeRepo({ name: 'testuser', stargazers_count: 0 }), // profile readme repo
  makeRepo({ name: 'top-project', stargazers_count: 50, language: 'TypeScript' }),
  makeRepo({ name: 'second-project', stargazers_count: 30, language: 'JavaScript' }),
  makeRepo({ name: 'python-tool', stargazers_count: 15, language: 'Python' }),
  makeRepo({ name: 'forked-lib', fork: true, stargazers_count: 5, language: 'Go' }),
  makeRepo({ name: 'archived-old', archived: true, stargazers_count: 2, language: 'Ruby' })
];

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('computeStats()', () => {
  test('calculates basic stats correctly', () => {
    const stats = computeStats(mockUser, mockRepos);
    expect(stats.followers).toBe(120);
    expect(stats.following).toBe(80);
    expect(stats.publicRepos).toBe(15);
    expect(stats.publicGists).toBe(5);
  });

  test('calculates total stars correctly', () => {
    const stats = computeStats(mockUser, mockRepos);
    const expectedStars = mockRepos.reduce((s, r) => s + r.stargazers_count, 0);
    expect(stats.totalStarsReceived).toBe(expectedStars);
  });

  test('counts original vs forked repos', () => {
    const stats = computeStats(mockUser, mockRepos);
    const originalCount = mockRepos.filter((r) => !r.fork).length;
    const forkedCount = mockRepos.filter((r) => r.fork).length;
    expect(stats.originalRepos).toBe(originalCount);
    expect(stats.forkedRepos).toBe(forkedCount);
  });

  test('counts archived repos', () => {
    const stats = computeStats(mockUser, mockRepos);
    expect(stats.archivedRepos).toBe(1);
  });

  test('computes follower/following ratio correctly', () => {
    const stats = computeStats(mockUser, mockRepos);
    expect(stats.followerFollowingRatio).toBeCloseTo(120 / 80, 4);
  });

  test('handles zero following gracefully', () => {
    const user = { ...mockUser, following: 0, followers: 50 };
    const stats = computeStats(user, []);
    expect(stats.followerFollowingRatio).toBe(9999.0);
  });

  test('handles zero followers and following', () => {
    const user = { ...mockUser, following: 0, followers: 0 };
    const stats = computeStats(user, []);
    expect(stats.followerFollowingRatio).toBe(0.0);
  });

  test('computes avg stars per repo', () => {
    const stats = computeStats(mockUser, mockRepos);
    const expected = parseFloat(
      (mockRepos.reduce((s, r) => s + r.stargazers_count, 0) / 15).toFixed(2)
    );
    expect(stats.avgStarsPerRepo).toBe(expected);
  });
});

describe('computeLanguages()', () => {
  test('returns language list sorted by repo count', () => {
    const langs = computeLanguages(mockRepos);
    expect(langs.length).toBeGreaterThan(0);
    // Should be sorted descending
    for (let i = 0; i < langs.length - 1; i++) {
      expect(langs[i].repoCount).toBeGreaterThanOrEqual(langs[i + 1].repoCount);
    }
  });

  test('marks only one language as primary', () => {
    const langs = computeLanguages(mockRepos);
    const primaryCount = langs.filter((l) => l.isPrimary).length;
    expect(primaryCount).toBeLessThanOrEqual(1);
  });

  test('excludes forked repos from language count', () => {
    // forked Go repo should not be counted
    const langs = computeLanguages(mockRepos);
    const goLang = langs.find((l) => l.language === 'Go');
    expect(goLang).toBeUndefined();
  });

  test('percentages sum to ~100', () => {
    const langs = computeLanguages(mockRepos);
    const total = langs.reduce((s, l) => s + l.percentage, 0);
    expect(total).toBeCloseTo(100, 0);
  });

  test('handles empty repos array', () => {
    const langs = computeLanguages([]);
    expect(langs).toEqual([]);
  });

  test('handles repos with no language set', () => {
    const repos = [makeRepo({ language: null }), makeRepo({ language: null })];
    const langs = computeLanguages(repos);
    expect(langs).toEqual([]);
  });
});

describe('getTopRepos()', () => {
  test('returns repos sorted by stars descending', () => {
    const top = getTopRepos(mockRepos);
    for (let i = 0; i < top.length - 1; i++) {
      expect(top[i].stars).toBeGreaterThanOrEqual(top[i + 1].stars);
    }
  });

  test('respects limit parameter', () => {
    const top = getTopRepos(mockRepos, 3);
    expect(top.length).toBeLessThanOrEqual(3);
  });

  test('returns correct repo fields', () => {
    const top = getTopRepos(mockRepos, 1);
    expect(top[0]).toHaveProperty('repoName');
    expect(top[0]).toHaveProperty('fullName');
    expect(top[0]).toHaveProperty('stars');
    expect(top[0]).toHaveProperty('forks');
    expect(top[0]).toHaveProperty('topics');
    expect(Array.isArray(top[0].topics)).toBe(true);
  });

  test('highest starred repo is first', () => {
    const top = getTopRepos(mockRepos);
    const maxStars = Math.max(...mockRepos.map((r) => r.stargazers_count));
    expect(top[0].stars).toBe(maxStars);
  });
});

describe('computeScores()', () => {
  let stats, scores;

  beforeAll(() => {
    stats = computeStats(mockUser, mockRepos);
    scores = computeScores(mockUser, mockRepos, stats);
  });

  test('overall score is between 0 and 100', () => {
    expect(scores.overallScore).toBeGreaterThanOrEqual(0);
    expect(scores.overallScore).toBeLessThanOrEqual(100);
  });

  test('sub-scores are between 0 and 100', () => {
    expect(scores.influenceScore).toBeGreaterThanOrEqual(0);
    expect(scores.influenceScore).toBeLessThanOrEqual(100);
    expect(scores.activityScore).toBeGreaterThanOrEqual(0);
    expect(scores.activityScore).toBeLessThanOrEqual(100);
    expect(scores.communityScore).toBeGreaterThanOrEqual(0);
    expect(scores.communityScore).toBeLessThanOrEqual(100);
    expect(scores.profileCompleteness).toBeGreaterThanOrEqual(0);
    expect(scores.profileCompleteness).toBeLessThanOrEqual(100);
  });

  test('assigns a valid grade', () => {
    const validGrades = ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'];
    expect(validGrades).toContain(scores.grade);
  });

  test('assigns a valid experience level', () => {
    const validLevels = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
    expect(validLevels).toContain(scores.experienceLevel);
  });

  test('returns arrays for strengths and recommendations', () => {
    expect(Array.isArray(scores.strengths)).toBe(true);
    expect(Array.isArray(scores.recommendations)).toBe(true);
  });

  test('complete profile gets higher completeness score', () => {
    // mockUser has name, bio, email, location, company, blog, twitter
    expect(scores.profileCompleteness).toBeGreaterThan(50);
  });

  test('incomplete profile gets lower completeness score', () => {
    const bareUser = { ...mockUser, bio: null, email: null, location: null, company: null, blog: null, twitter_username: null };
    const bareStats = computeStats(bareUser, []);
    const bareScores = computeScores(bareUser, [], bareStats);
    expect(bareScores.profileCompleteness).toBeLessThan(scores.profileCompleteness);
  });
});

describe('analyseProfile()', () => {
  test('returns all expected top-level keys', () => {
    const result = analyseProfile(mockUser, mockRepos);
    expect(result).toHaveProperty('stats');
    expect(result).toHaveProperty('languages');
    expect(result).toHaveProperty('topRepos');
    expect(result).toHaveProperty('scores');
  });

  test('works with empty repos', () => {
    const result = analyseProfile(mockUser, []);
    expect(result.stats.totalStarsReceived).toBe(0);
    expect(result.languages).toEqual([]);
    expect(result.topRepos).toEqual([]);
  });
});
