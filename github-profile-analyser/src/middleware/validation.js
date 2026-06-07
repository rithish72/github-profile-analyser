const { param, query, validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

const usernameParam = [
  param('username')
    .trim()
    .notEmpty()
    .withMessage('Username is required')
    .isLength({ min: 1, max: 39 })
    .withMessage('GitHub username must be between 1-39 characters')
    .matches(/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .withMessage('Invalid GitHub username format (alphanumeric and hyphens only, cannot start/end with hyphen)'),
  validate
];

const profileListQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1-100'),
  query('sort_by')
    .optional()
    .isIn(['fetched_at', 'username', 'followers', 'total_stars', 'overall_score', 'public_repos', 'created_at'])
    .withMessage('Invalid sort_by field'),
  query('sort_order')
    .optional()
    .isIn(['ASC', 'DESC', 'asc', 'desc'])
    .withMessage('sort_order must be ASC or DESC'),
  validate
];

module.exports = { usernameParam, profileListQuery };
