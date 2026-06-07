# GitHub Profile Analyser - API Testing Guide

## Server Status

- **Status**: ✅ Running
- **Port**: 3000
- **Base URL**: http://localhost:3000

## Test All Endpoints

### 1. Health Check

```bash
curl -X GET http://localhost:3000/health
```

**Expected Response**: 200 OK with health status

### 2. API Info (Root)

```bash
curl -X GET http://localhost:3000/
```

**Expected Response**: 200 OK with API documentation and all endpoints

### 3. Get All Profiles (Empty initially)

```bash
curl -X GET http://localhost:3000/api/profiles
```

**Expected Response**: 200 OK with empty profiles array

### 4. Analyse a GitHub Profile

```bash
curl -X POST http://localhost:3000/api/profiles/analyse/torvalds
```

**Expected Response**: 200 OK with full profile analysis data
**Note**: First request may take 5-10 seconds as it fetches from GitHub API

### 5. Get Specific Profile

```bash
curl -X GET http://localhost:3000/api/profiles/torvalds
```

**Expected Response**: 200 OK with cached profile data

### 6. Get Profile Repositories

```bash
curl -X GET http://localhost:3000/api/profiles/torvalds/repos
```

**Expected Response**: 200 OK with top 10 repositories

### 7. Get Profile Languages

```bash
curl -X GET http://localhost:3000/api/profiles/torvalds/languages
```

**Expected Response**: 200 OK with language breakdown

### 8. Get Platform Statistics

```bash
curl -X GET http://localhost:3000/api/stats
```

**Expected Response**: 200 OK with total profiles, average score, top profiles, grade distribution

### 9. Check GitHub API Rate Limit

```bash
curl -X GET http://localhost:3000/api/rate-limit
```

**Expected Response**: 200 OK with GitHub API rate limit info

### 10. Delete a Profile

```bash
curl -X DELETE http://localhost:3000/api/profiles/torvalds
```

**Expected Response**: 200 OK with deletion confirmation

## Testing with Query Parameters

### Test Pagination

```bash
curl -X GET "http://localhost:3000/api/profiles?page=1&limit=10"
```

### Test Sorting

```bash
curl -X GET "http://localhost:3000/api/profiles?sort_by=overall_score&sort_order=DESC"
```

### Test Search

```bash
curl -X GET "http://localhost:3000/api/profiles?search=linus"
```

### Force Refresh Profile

```bash
curl -X POST "http://localhost:3000/api/profiles/analyse/torvalds?force_refresh=true"
```

### Custom Repo Limit

```bash
curl -X GET "http://localhost:3000/api/profiles/torvalds/repos?limit=5"
```

## Error Cases to Test

### Invalid Username Format

```bash
curl -X POST http://localhost:3000/api/profiles/analyse/invalid--username
```

**Expected Response**: 400 Bad Request with validation error

### Non-existent GitHub User

```bash
curl -X POST http://localhost:3000/api/profiles/analyse/nonexistentuser12345xyz
```

**Expected Response**: 404 Not Found from GitHub API

### Non-existent Profile in DB

```bash
curl -X GET http://localhost:3000/api/profiles/nonexistent
```

**Expected Response**: 404 Not Found

### Invalid Sort Field

```bash
curl -X GET "http://localhost:3000/api/profiles?sort_by=invalid_field"
```

**Expected Response**: 400 Bad Request with validation error

### Page Out of Range

```bash
curl -X GET "http://localhost:3000/api/profiles?page=0"
```

**Expected Response**: 400 Bad Request

## Expected Test Results

✅ All 10 main endpoints should return 200 OK
✅ Database caching should work (second request faster than first)
✅ Error handling should return appropriate status codes
✅ Validation should reject invalid inputs with 400 errors

## Notes

- First profile analysis takes time because it fetches from GitHub API
- Subsequent requests for same profile use cache (default 1 hour)
- Use `force_refresh=true` to bypass cache
- GitHub API has rate limits (5000/hr with token, 60/hr without)
