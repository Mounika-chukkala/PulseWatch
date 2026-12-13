const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const ApiError = require('../utils/ApiError');

const REFRESH_DAYS = 90;

const DUMMY_HASH = bcrypt.hashSync('pulsewatch-timing-pad', 10);

function toUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueSession(user) {
  const refreshToken = crypto.randomBytes(32).toString('hex');
  await RefreshToken.create({
    user: user._id,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000),
  });
  return { token: signToken(user), refreshToken, user: toUser(user) };
}

async function register({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'EMAIL_IN_USE', 'An account with that email already exists');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });
  return issueSession(user);
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  return issueSession(user);
}

async function refresh(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again');
  }

  const existing = await RefreshToken.findOne({ tokenHash: hashRefreshToken(refreshToken) });
  if (!existing || existing.expiresAt.getTime() <= Date.now()) {
    if (existing) await existing.deleteOne();
    throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again');
  }

  const user = await User.findById(existing.user);
  if (!user) {
    await existing.deleteOne();
    throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again');
  }

  await existing.deleteOne();
  return issueSession(user);
}

async function logout(refreshToken) {
  if (!refreshToken) return;
  await RefreshToken.deleteOne({ tokenHash: hashRefreshToken(refreshToken) });
}

async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return toUser(user);
}

module.exports = { register, login, refresh, logout, getMe, toUser };
