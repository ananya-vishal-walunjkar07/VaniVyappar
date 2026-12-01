import { Router } from 'express';
import { loginSchema, refreshSchema, registerSchema } from '../schemas.js';

export function authRouter({ authService, rateLimiter }) {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    try {
      const body = registerSchema.parse(req.body);
      const result = await authService.register(body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const body = loginSchema.parse(req.body);
      const key = (body.identifier ?? body.phone ?? body.email ?? '').trim().toLowerCase() || 'unknown';
      rateLimiter.checkAndRecord(key);
      const result = await authService.login(body);
      rateLimiter.clear(key);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/refresh', async (req, res, next) => {
    try {
      const body = refreshSchema.parse(req.body);
      res.json(await authService.refresh(body));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
