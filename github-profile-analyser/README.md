# 🐙 GitHub Profile Analyser API

A production-ready backend service that fetches GitHub user profile data via the GitHub Public API, runs a multi-dimensional analysis, and persists rich insights into a MySQL database.

---

## 📑 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Analysis Engine](#analysis-engine)
- [Deployment](#deployment)
- [Testing](#testing)
- [Postman Collection](#postman-collection)

---

## ✨ Features

| Feature | Description |
|---|---|
| **Profile Analysis** | Fetches full GitHub profile + all public repos in one call |
| **Smart Caching** | Re-uses stored data unless it's older than `CACHE_TTL_SECONDS` (configurable) |
| **Scoring Engine** | Computes Influence, Activity, Community, and Completeness sub-scores → Grade (A+ to F) |
| **Language Breakdown** | Tracks language usage distribution across all original repos |
| **Top Repositories** | Stores the top 10 repos by star count with full metadata |
| **Qualitative Insights** | Detects developer type, experience level, strengths, and actionable recommendations |
| **Full CRUD** | Analyse, retrieve (list / single), and delete profiles |
| **Pagination & Sorting** | List endpoint supports page/limit/sort/search |
| **Rate Limit Aware** | Optional GitHub token config for 5,000 req/hr (vs 60 without) |
| **Input Validation** | Express-validator guards all inputs |
| **Security** | Helmet, CORS, compression, and API-level rate limiting |
| **Logging** | Winston structured logging with rotating file transports |
| **27 Unit Tests** | Full test coverage of the analysis engine with Jest |

---

## 🛠 Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js 4
- **Database**: MySQL 8+ (via mysql2/promise)
- **HTTP Client**: Axios (GitHub API)
- **Validation**: express-validator
- **Security**: Helmet, express-rate-limit, CORS
- **Logging**: Winston
- **Testing**: Jest + Supertest
- **Dev**: Nodemon, dotenv

---

## 🏗 Architecture

```
src/
├── server.js              # Entry point — starts HTTP server
├── app.js                 # Express setup, middleware, routes
├── config/
│   ├── database.js        # MySQL pool, query helpers, transaction wrapper
│   └── migrate.js         # Database schema creation script
├── routes/
│   └── profiles.js        # All route declarations
├── controllers/
│   └── profileController.js  # Request handlers, cache logic
├── models/
│   └── Profile.js         # All DB queries (upsert, findAll, findByUsername…)
├── middleware/
│   ├── validation.js      # Input validation rules
│   └── errorHandler.js    # 404 + global error handler
└── utils/
    ├── githubService.js   # GitHub API client (with pagination)
    ├── analyser.js        # Analysis engine (stats, scores, languages, repos)
    └── logger.js          # Winston logger instance

tests/
└── analyser.test.js       # 27 unit tests for the analysis engine
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js ≥ 18
- MySQL 8+ running locally or accessible remotely
- (Optional) [GitHub Personal Access Token](https://github.com/settings/tokens) for 5,000 req/hr

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/github-profile-analyser.git
cd github-profile-analyser
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=3000
NODE_ENV=development

# MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=github_analyser

# Optional: GitHub token for higher rate limits
GITHUB_TOKEN=ghp_your_token_here

# Cache: how long (seconds) before re-fetching from GitHub
CACHE_TTL_SECONDS=3600
```

### 4. Run Database Migration

```bash
node src/config/migrate.js
```

This creates the `github_analyser` database and all 5 tables + 1 view.

### 5. Start the Server

```bash
# Development (with auto-restart)
npm run dev

# Production
npm start
```

Server starts at `http://localhost:3000`

---

## 🗄 Database Schema

### Tables

#### `github_profiles`
Core GitHub user data.

| Column | Type | Description |
|---|---|---|
| `id` | INT UNSIGNED PK | Auto-increment internal ID |
| `github_id` | BIGINT UNIQUE | GitHub's own user ID |
| `username` | VARCHAR(39) UNIQUE | GitHub login (lowercase) |
| `name` | VARCHAR(255) | Display name |
| `email` | VARCHAR(255) | Public email |
| `bio` | TEXT | Profile bio |
| `company` | VARCHAR(255) | Company affiliation |
| `location` | VARCHAR(255) | Location |
| `blog` | VARCHAR(500) | Personal website |
| `twitter_username` | VARCHAR(50) | Twitter handle |
| `avatar_url` | VARCHAR(500) | Profile picture URL |
| `github_url` | VARCHAR(500) | Profile URL |
| `account_type` | ENUM | User / Organization |
| `is_hireable` | TINYINT | Open to hire flag |
| `created_at_github` | DATETIME | GitHub account creation |
| `fetched_at` | DATETIME | When we last synced |

#### `github_profile_stats`
Quantitative metrics derived from the profile.

| Column | Type | Description |
|---|---|---|
| `public_repos` | INT | Total public repos |
| `public_gists` | INT | Total public gists |
| `followers` | INT | Follower count |
| `following` | INT | Following count |
| `total_stars_received` | INT | Stars across all repos |
| `total_forks_received` | INT | Forks received |
| `original_repos` | INT | Non-forked repos |
| `forked_repos` | INT | Forked repos |
| `archived_repos` | INT | Archived repos |
| `avg_stars_per_repo` | DECIMAL | Average stars |
| `follower_following_ratio` | DECIMAL | >1 = more followers |
| `has_profile_readme` | TINYINT | Has special README repo |

#### `github_languages`
Language distribution across original repos.

| Column | Type | Description |
|---|---|---|
| `language` | VARCHAR(100) | Language name |
| `repo_count` | INT | Repos using this language |
| `percentage` | DECIMAL | % of total language repos |
| `is_primary` | TINYINT | Most-used language flag |

#### `github_top_repos`
Top 10 repos by star count.

| Column | Type | Description |
|---|---|---|
| `repo_name` | VARCHAR | Repository name |
| `full_name` | VARCHAR | `owner/repo` |
| `description` | TEXT | Repo description |
| `stars` | INT | Star count |
| `forks` | INT | Fork count |
| `language` | VARCHAR | Primary language |
| `topics` | JSON | Array of topics |
| `is_fork` | TINYINT | Is a fork |
| `is_archived` | TINYINT | Is archived |
| `pushed_at` | DATETIME | Last push |

#### `github_analysis_scores`
Computed developer scores and qualitative insights.

| Column | Type | Description |
|---|---|---|
| `overall_score` | DECIMAL(5,2) | Composite score 0–100 |
| `grade` | CHAR(2) | A+, A, B+, B, C+, C, D, F |
| `influence_score` | DECIMAL | Followers + stars score |
| `activity_score` | DECIMAL | Repos + recency score |
| `community_score` | DECIMAL | Forks + collaboration |
| `profile_completeness` | DECIMAL | How complete the profile is |
| `experience_level` | ENUM | Beginner/Intermediate/Advanced/Expert |
| `developer_type` | VARCHAR | e.g. "Open Source Leader" |
| `strengths` | JSON | Array of strengths |
| `recommendations` | JSON | Actionable suggestions |

### View: `v_profile_summary`
A convenience JOIN of all 3 main tables for quick dashboard queries.

---

## 📡 API Reference

Base URL: `http://localhost:3000`

### Analyse a Profile

```http
POST /api/profiles/analyse/:username
```

Fetches profile from GitHub, analyses it, and stores in DB. Returns cached result if fresh.

**Parameters:**
- `username` (path) — GitHub username
- `force_refresh=true` (query) — Bypass cache and re-fetch from GitHub

**Response:**
```json
{
  "success": true,
  "message": "Profile for 'torvalds' analysed and stored successfully",
  "cached": false,
  "data": {
    "id": 1,
    "username": "torvalds",
    "name": "Linus Torvalds",
    "bio": "...",
    "stats": {
      "public_repos": 12,
      "followers": 218000,
      "following": 0,
      "total_stars_received": 245000,
      "follower_following_ratio": 9999.0
    },
    "analysis": {
      "overall_score": 97.5,
      "grade": "A+",
      "experience_level": "Expert",
      "developer_type": "Open Source Leader",
      "strengths": ["Highly starred repositories", "Strong community following"],
      "recommendations": ["Add a bio to your profile"]
    },
    "languages": [
      { "language": "C", "repo_count": 4, "percentage": 40.0, "is_primary": 1 }
    ],
    "top_repos": [...]
  }
}
```

---

### List All Profiles

```http
GET /api/profiles
```

**Query Parameters:**

| Parameter | Default | Description |
|---|---|---|
| `page` | 1 | Page number |
| `limit` | 20 | Results per page (max 100) |
| `sort_by` | `fetched_at` | `fetched_at`, `username`, `followers`, `total_stars`, `overall_score`, `public_repos` |
| `sort_order` | `DESC` | `ASC` or `DESC` |
| `search` | — | Filter by username/name/location |

**Response:**
```json
{
  "success": true,
  "profiles": [...],
  "pagination": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

### Get a Single Profile

```http
GET /api/profiles/:username
```

Returns the full stored analysis for a username (no GitHub API call — DB only).

**404** if the username hasn't been analysed yet.

---

### Get Top Repositories

```http
GET /api/profiles/:username/repos?limit=10
```

---

### Get Language Breakdown

```http
GET /api/profiles/:username/languages
```

---

### Delete a Profile

```http
DELETE /api/profiles/:username
```

Removes the profile and all related data (cascades to stats, languages, repos, scores).

---

### Platform Statistics

```http
GET /api/stats
```

Returns total profiles analysed, average score, grade distribution, and top 5 profiles by score.

---

### GitHub Rate Limit

```http
GET /api/rate-limit
```

Shows remaining GitHub API calls and reset time.

---

### Health Check

```http
GET /health
```

---

## 🧮 Analysis Engine

The scoring engine (`src/utils/analyser.js`) computes four independent sub-scores:

| Score | Weight | Signals Used |
|---|---|---|
| **Influence Score** | 35% | followers, total stars, forks received |
| **Activity Score** | 30% | original repo count, recent pushes (≤1yr), gists |
| **Community Score** | 20% | forks on original repos, follower/following ratio, watchers |
| **Profile Completeness** | 15% | bio, email, location, company, blog, Twitter, profile README |

**Overall Score = Weighted Sum → Grade (A+ to F)**

```
A+: ≥90   A: ≥80   B+: ≥70   B: ≥60
C+: ≥50   C: ≥40   D: ≥25    F: <25
```

**Experience Level** is determined by: `stars × 0.4 + original_repos × 2 + followers × 0.3`

| Level | Threshold |
|---|---|
| Expert | ≥ 300 |
| Advanced | ≥ 100 |
| Intermediate | ≥ 25 |
| Beginner | < 25 |

---

## 🧪 Testing

```bash
npm test
```

27 unit tests covering:
- `computeStats()` — 8 tests
- `computeLanguages()` — 6 tests
- `getTopRepos()` — 4 tests
- `computeScores()` — 7 tests
- `analyseProfile()` — 2 integration tests

---

## 🌐 Deployment

### Railway / Render / Fly.io

1. Push your code to GitHub
2. Connect to Railway/Render and add a MySQL plugin
3. Set environment variables from `.env.example`
4. Set start command: `npm start`

### Environment Variables for Production

```env
NODE_ENV=production
PORT=3000
DB_HOST=<mysql_host>
DB_PORT=3306
DB_USER=<db_user>
DB_PASSWORD=<db_password>
DB_NAME=github_analyser
GITHUB_TOKEN=<your_token>
CACHE_TTL_SECONDS=3600
```

### Docker (Optional)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

---

## 📮 Postman Collection

Import `docs/github-profile-analyser.postman_collection.json` into Postman.

Set the `base_url` variable to `http://localhost:3000` (or your deployed URL).

---

## 📄 License

MIT
