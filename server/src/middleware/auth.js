const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  if (!payload || !payload.sub) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  req.user = {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
  };
  return next();
});

module.exports = { requireAuth };
