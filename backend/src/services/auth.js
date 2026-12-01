import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { InvalidStateError, RateLimitError, UnauthorizedError, ValidationError } from '../errors.js';

/** Stateless HS256 access (30m) and refresh (7d) tokens; user is re-read on every request. */
export function createAuthService(repo, cfg) {
  const sign = (user, type) => jwt.sign(
    { sub: user.id, businessId: user.businessId, role: user.role, type },
    cfg.jwtSecret,
    { expiresIn: type === 'access' ? cfg.accessTtl : cfg.refreshTtl },
  );

  return {
    async login({ phone, email, identifier, pin }) {
      const raw = typeof identifier === 'string'
        ? identifier.trim()
        : typeof phone === 'string'
          ? phone.trim()
          : typeof email === 'string'
            ? email.trim()
            : '';
      if (!raw || typeof pin !== 'string' || !pin) {
        throw new ValidationError('phone or email and pin are required');
      }
      const isEmail = raw.includes('@');
      if (!isEmail && !/^\d+$/u.test(raw)) {
        throw new ValidationError('valid phone number or email is required');
      }
      const user = isEmail
        ? await repo.findUserByEmail(raw.toLowerCase())
        : await repo.findUserByPhone(raw);
      if (!user || !user.active || !bcrypt.compareSync(pin, user.pinHash)) {
        throw new UnauthorizedError('invalid phone/email or PIN');
      }
      return {
        accessToken: sign(user, 'access'),
        refreshToken: sign(user, 'refresh'),
        businessId: user.businessId,
      };
    },

    async register({ fullName, shopName, shopType = '', email = '', phone, pin }) {
      const normalizedEmail = email ? email.trim().toLowerCase() : null;
      if (await repo.findUserByPhone(phone)) {
        throw new InvalidStateError('phone number already registered');
      }
      if (normalizedEmail && await repo.findUserByEmail(normalizedEmail)) {
        throw new InvalidStateError('email already registered');
      }
      const user = await repo.transaction(async (ctx) => {
        const businessId = randomUUID();
        await repo.createBusiness({
          _id: businessId,
          id: businessId,
          businessId,
          name: shopName,
          timezone: cfg.timezone,
          settings: shopType ? { shopType } : {},
        }, ctx);
        return repo.createUser({
          businessId,
          name: fullName,
          phone,
          email: normalizedEmail,
          pinHash: hashPin(pin, cfg.bcryptRounds),
          role: 'owner',
          active: true,
        }, ctx);
      });
      return {
        accessToken: sign(user, 'access'),
        refreshToken: sign(user, 'refresh'),
        businessId: user.businessId,
      };
    },

    async refresh({ refreshToken }) {
      if (typeof refreshToken !== 'string') throw new ValidationError('refreshToken is required');
      let claims;
      try {
        claims = jwt.verify(refreshToken, cfg.jwtSecret);
      } catch {
        throw new UnauthorizedError('invalid or expired refresh token');
      }
      if (claims.type !== 'refresh') throw new UnauthorizedError('refresh token required');
      const user = await repo.findUserById(claims.sub, claims.businessId);
      if (!user || !user.active) throw new UnauthorizedError('user inactive or not found');
      return { accessToken: sign(user, 'access'), businessId: user.businessId };
    },

    async authenticate(token) {
      let claims;
      try {
        claims = jwt.verify(token, cfg.jwtSecret);
      } catch {
        throw new UnauthorizedError('invalid or expired access token');
      }
      if (claims.type !== 'access') throw new UnauthorizedError('access token required');
      const user = await repo.findUserById(claims.sub, claims.businessId);
      if (!user || !user.active) throw new UnauthorizedError('user inactive or not found');
      return {
        userId: user.id,
        businessId: user.businessId,
        role: user.role,
      };
    },
  };
}

/** Per-process sliding window; swap for a shared store in multi-worker deployments. */
export function createLoginRateLimiter(cfg) {
  const attempts = new Map();
  return {
    checkAndRecord(key) {
      const now = Date.now();
      const times = (attempts.get(key) ?? []).filter((t) => now - t < cfg.loginWindowSeconds * 1000);
      if (times.length >= cfg.loginMaxAttempts) throw new RateLimitError('too many login attempts; try again later');
      times.push(now);
      attempts.set(key, times);
    },
    clear(key) {
      attempts.delete(key);
    },
  };
}

export const hashPin = (pin, rounds) => bcrypt.hashSync(pin, rounds);
