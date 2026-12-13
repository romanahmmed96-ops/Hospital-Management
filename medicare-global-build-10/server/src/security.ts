import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Response, Request, NextFunction } from 'express';
import { env } from './env.js';
import { prisma } from './prisma.js';

export type AccessClaims = { sub: string; role: string; email: string; typ: 'access' };
export const REFRESH_COOKIE = 'mc_refresh';
export const hashToken = (value: string) => crypto.createHmac('sha256', env.REFRESH_TOKEN_SECRET).update(value).digest('hex');
export const signAccess = (user: {id:string;role:string;email:string}) => jwt.sign(
  { sub:user.id, role:user.role, email:user.email, typ:'access' } satisfies AccessClaims,
  env.JWT_ACCESS_SECRET, { expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'], issuer:'medicare-global' }
);
export const makeRefresh = () => crypto.randomBytes(48).toString('base64url');
export const setRefreshCookie = (res: Response, token: string) => res.cookie(REFRESH_COOKIE, token, {
  httpOnly:true, secure:env.COOKIE_SECURE === 'true', sameSite:'lax', path:'/api/auth',
  maxAge:env.REFRESH_TOKEN_DAYS*24*60*60*1000
});
export const clearRefreshCookie = (res: Response) => res.clearCookie(REFRESH_COOKIE, {
  httpOnly:true, secure:env.COOKIE_SECURE === 'true', sameSite:'lax', path:'/api/auth'
});

declare global { namespace Express { interface Request { auth?: AccessClaims } } }
export async function requireAuth(req:Request,res:Response,next:NextFunction) {
  const raw = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
  if (!raw) return res.status(401).json({error:'AUTH_REQUIRED'});
  try {
    const claims = jwt.verify(raw,env.JWT_ACCESS_SECRET,{issuer:'medicare-global'}) as AccessClaims;
    if (claims.typ !== 'access') return res.status(401).json({error:'INVALID_TOKEN'});
    const user = await prisma.user.findUnique({where:{id:claims.sub},select:{status:true,role:true,email:true}});
    if (!user || user.status !== 'ACTIVE') return res.status(401).json({error:'ACCOUNT_UNAVAILABLE'});
    // Use the current database role, not a possibly stale role claim in the access token.
    req.auth = {...claims, role:user.role, email:user.email}; next();
  } catch { return res.status(401).json({error:'INVALID_OR_EXPIRED_TOKEN'}); }
}
export const requireRole = (...roles:string[]) => (req:Request,res:Response,next:NextFunction) => {
  if (!req.auth || !roles.includes(req.auth.role)) return res.status(403).json({error:'FORBIDDEN'});
  next();
};
