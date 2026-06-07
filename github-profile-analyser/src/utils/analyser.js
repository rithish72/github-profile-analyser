/**
 * GitHub Profile Analysis Engine
 * Computes quantitative stats, scores, grades, and qualitative insights
 */

/**
 * Analyse raw GitHub data and return structured insights
 */
function analyseProfile(user, repos) {
  const stats = computeStats(user, repos);
  const languages = computeLanguages(repos);
  const topRepos = getTopRepos(repos);
  const scores = computeScores(user, repos, stats);

  return { stats, languages, topRepos, scores };
}

/**
 * Compute quantitative repository and profile statistics
 */
function computeStats(user, repos) {
  const originalRepos = repos.filter((r) => !r.fork);
  const forkedRepos = repos.filter((r) => r.fork);
  const archivedRepos = repos.filter((r) => r.archived);

  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const totalForks = repos.reduce((sum, r) => sum + (r.forks_count || 0), 0);
  const totalWatchers = repos.reduce((sum, r) => sum + (r.watchers_count || 0), 0);
  const totalOpenIssues = repos.reduce((sum, r) => sum + (r.open_issues_count || 0), 0);

  const publicRepos = user.public_repos || 0;
  const followers = user.followers || 0;
  const following = user.following || 0;

  const followerFollowingRatio =
    following > 0 ? parseFloat((followers / following).toFixed(4)) : followers > 0 ? 9999.0 : 0.0;

  // Check if user has a profile README (special repo named same as username)
  const hasProfileReadme = repos.some(
    (r) => r.name.toLowerCase() === user.login.toLowerCase() && r.has_readme !== false
  );

  return {
    publicRepos,
    publicGists: user.public_gists || 0,
    followers,
    following,
    totalStarsReceived: totalStars,
    totalForksReceived: totalForks,
    totalWatchers,
    totalOpenIssues,
    originalRepos: originalRepos.length,
    forkedRepos: forkedRepos.length,
    archivedRepos: archivedRepos.length,
    avgStarsPerRepo: publicRepos > 0 ? parseFloat((totalStars / publicRepos).toFixed(2)) : 0,
    avgForksPerRepo: publicRepos > 0 ? parseFloat((totalForks / publicRepos).toFixed(2)) : 0,
    followerFollowingRatio,
    hasProfileReadme
  };
}

/**
 * Compute language distribution across repositories
 */
function computeLanguages(repos) {
  const langCounts = {};
  const reposWithLanguage = repos.filter((r) => r.language && !r.fork);

  reposWithLanguage.forEach((repo) => {
    const lang = repo.language;
    langCounts[lang] = (langCounts[lang] || 0) + 1;
  });

  const totalLangRepos = Object.values(langCounts).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(langCounts).sort(([, a], [, b]) => b - a);

  return sorted.map(([language, count], index) => ({
    language,
    repoCount: count,
    percentage: totalLangRepos > 0 ? parseFloat(((count / totalLangRepos) * 100).toFixed(2)) : 0,
    isPrimary: index === 0
  }));
}

/**
 * Get top 10 repositories by star count
 */
function getTopRepos(repos, limit = 10) {
  return [...repos]
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, limit)
    .map((repo) => ({
      repoGithubId: repo.id,
      repoName: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      repoUrl: repo.html_url,
      language: repo.language,
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      watchers: repo.watchers_count || 0,
      openIssues: repo.open_issues_count || 0,
      isFork: repo.fork || false,
      isArchived: repo.archived || false,
      topics: repo.topics || [],
      createdAtGithub: repo.created_at ? new Date(repo.created_at) : null,
      pushedAt: repo.pushed_at ? new Date(repo.pushed_at) : null
    }));
}

/**
 * Compute composite scores and grade
 */
function computeScores(user, repos, stats) {
  // --- Influence Score (0-100): followers + stars ---
  const followerScore = Math.min(stats.followers / 1000, 1) * 40; // max 40 pts at 1000 followers
  const starScore = Math.min(stats.totalStarsReceived / 500, 1) * 35; // max 35 pts at 500 stars
  const forkScore = Math.min(stats.totalForksReceived / 200, 1) * 25; // max 25 pts at 200 forks
  const influenceScore = parseFloat((followerScore + starScore + forkScore).toFixed(2));

  // --- Activity Score (0-100): repos count + recency ---
  const repoCountScore = Math.min(stats.originalRepos / 30, 1) * 50; // max 50 pts at 30 repos
  const recentPushes = repos.filter((r) => {
    if (!r.pushed_at) return false;
    const daysSincePush = (Date.now() - new Date(r.pushed_at)) / (1000 * 60 * 60 * 24);
    return daysSincePush <= 365;
  }).length;
  const activityRecencyScore = Math.min(recentPushes / 10, 1) * 30; // max 30 pts
  const gistScore = Math.min(stats.publicGists / 20, 1) * 20; // max 20 pts
  const activityScore = parseFloat((repoCountScore + activityRecencyScore + gistScore).toFixed(2));

  // --- Community Score (0-100): forks on your work + following ratio ---
  const forksOnOriginal = repos
    .filter((r) => !r.fork)
    .reduce((sum, r) => sum + (r.forks_count || 0), 0);
  const communityForkScore = Math.min(forksOnOriginal / 100, 1) * 50;
  const ratioScore =
    stats.followerFollowingRatio >= 1 ? Math.min(stats.followerFollowingRatio / 10, 1) * 30 : 10;
  const watchersScore = Math.min(stats.totalWatchers / 200, 1) * 20;
  const communityScore = parseFloat(
    (communityForkScore + ratioScore + watchersScore).toFixed(2)
  );

  // --- Profile Completeness Score (0-100) ---
  let completeness = 0;
  if (user.name) completeness += 15;
  if (user.bio) completeness += 20;
  if (user.email) completeness += 10;
  if (user.location) completeness += 10;
  if (user.company) completeness += 10;
  if (user.blog) completeness += 10;
  if (user.twitter_username) completeness += 5;
  if (stats.hasProfileReadme) completeness += 20;
  const profileCompleteness = parseFloat(completeness.toFixed(2));

  // --- Overall Score (weighted) ---
  const overallScore = parseFloat(
    (
      influenceScore * 0.35 +
      activityScore * 0.30 +
      communityScore * 0.20 +
      profileCompleteness * 0.15
    ).toFixed(2)
  );

  // --- Grade ---
  const grade = scoreToGrade(overallScore);

  // --- Experience Level ---
  const experienceLevel = determineExperienceLevel(stats, repos);

  // --- Developer Type ---
  const developerType = determineDeveloperType(stats, repos);

  // --- Strengths ---
  const strengths = identifyStrengths(user, stats, repos);

  // --- Recommendations ---
  const recommendations = generateRecommendations(user, stats, repos, completeness);

  return {
    overallScore,
    grade,
    influenceScore,
    activityScore,
    communityScore,
    profileCompleteness,
    experienceLevel,
    developerType,
    strengths,
    recommendations
  };
}

function scoreToGrade(score) {
  if (score >= 90) return 'A+';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B+';
  if (score >= 60) return 'B';
  if (score >= 50) return 'C+';
  if (score >= 40) return 'C';
  if (score >= 25) return 'D';
  return 'F';
}

function determineExperienceLevel(stats, repos) {
  const totalStars = stats.totalStarsReceived;
  const totalRepos = stats.originalRepos;
  const followers = stats.followers;

  const score = totalStars * 0.4 + totalRepos * 2 + followers * 0.3;

  if (score >= 300) return 'Expert';
  if (score >= 100) return 'Advanced';
  if (score >= 25) return 'Intermediate';
  return 'Beginner';
}

function determineDeveloperType(stats, repos) {
  const originalRepos = repos.filter((r) => !r.fork);
  const forkedRepos = repos.filter((r) => r.fork);

  const forkRatio = repos.length > 0 ? forkedRepos.length / repos.length : 0;
  const avgStars = stats.avgStarsPerRepo;

  if (stats.followers > 500 && avgStars > 10) return 'Open Source Leader';
  if (forkRatio > 0.6) return 'Active Contributor';
  if (originalRepos.length > 20 && avgStars > 5) return 'Open Source Developer';
  if (stats.followers > 100) return 'Community Influencer';
  if (originalRepos.length > 15) return 'Prolific Builder';
  if (stats.totalStarsReceived > 50) return 'Quality-focused Developer';
  return 'Solo Developer';
}

function identifyStrengths(user, stats, repos) {
  const strengths = [];

  if (stats.totalStarsReceived > 100) strengths.push('Highly starred repositories');
  if (stats.followers > 200) strengths.push('Strong community following');
  if (stats.originalRepos > 20) strengths.push('Prolific open source contributor');
  if (stats.followerFollowingRatio > 3) strengths.push('High follower-to-following ratio');
  if (stats.totalForksReceived > 50) strengths.push('Repos frequently forked by others');
  if (stats.avgStarsPerRepo > 10) strengths.push('High average stars per repository');
  if (user.bio && user.location && user.company) strengths.push('Well-completed profile');
  if (stats.hasProfileReadme) strengths.push('Has a profile README');
  if (stats.publicGists > 10) strengths.push('Active Gist contributor');

  const recentlyActive = repos.filter((r) => {
    if (!r.pushed_at) return false;
    const days = (Date.now() - new Date(r.pushed_at)) / (1000 * 60 * 60 * 24);
    return days <= 30;
  }).length;
  if (recentlyActive >= 3) strengths.push('Recently active (pushed within 30 days)');

  return strengths.slice(0, 6); // top 6 strengths
}

function generateRecommendations(user, stats, repos, completeness) {
  const recs = [];

  if (!user.bio) recs.push('Add a bio to your profile to increase visibility');
  if (!user.location) recs.push('Add your location to connect with local developers');
  if (!user.email) recs.push('Consider making your email public to receive collaboration requests');
  if (!user.blog) recs.push('Add a personal website or blog link to showcase your work');
  if (!stats.hasProfileReadme)
    recs.push('Create a profile README (a repo named after your username) to stand out');
  if (stats.originalRepos < 5)
    recs.push('Create more original repositories to demonstrate your skills');
  if (stats.totalStarsReceived < 10)
    recs.push('Promote your repositories to gain more community recognition');
  if (stats.followers < 10)
    recs.push('Engage with the community by starring, forking, and contributing to others\' projects');
  if (stats.publicGists === 0)
    recs.push('Create public Gists to share useful code snippets and scripts');

  const staleRepos = repos.filter((r) => {
    if (!r.pushed_at) return true;
    const days = (Date.now() - new Date(r.pushed_at)) / (1000 * 60 * 60 * 24);
    return days > 365;
  }).length;
  if (staleRepos > stats.originalRepos * 0.7) {
    recs.push('Archive or update old repositories to keep your profile fresh');
  }

  return recs.slice(0, 5); // top 5 recommendations
}

module.exports = { analyseProfile, computeStats, computeLanguages, getTopRepos, computeScores };
