import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from './prisma.js';
import { env } from './env.js';
import { clearRefreshCookie, hashToken, makeRefresh, REFRESH_COOKIE, setRefreshCookie, signAccess } from './security.js';
import { requireAuth } from './security.js';

export const authRouter = Router();
const registerSchema = z.object({
  name:z.string().trim().min(2).max(80),
  email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),
  phone:z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/).optional().or(z.literal('')),
  password:z.string().min(10).max(72).regex(/[A-Za-z]/).regex(/[0-9]/)
});
const loginSchema = z.object({ email:z.string().email().transform(v=>v.toLowerCase()), password:z.string().min(1).max(72) });
const publicUser = (u:any) => ({id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role,status:u.status,createdAt:u.createdAt});
async function issueSession(user:any,req:any,res:any) {
  const refresh = makeRefresh();
  await prisma.refreshSession.create({data:{tokenHash:hashToken(refresh),userId:user.id,
    expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_DAYS*86400000),
    userAgent:String(req.headers['user-agent']||'').slice(0,300),ipAddress:req.ip}});
  setRefreshCookie(res,refresh);
  return {accessToken:signAccess(user),user:publicUser(user)};
}

authRouter.post('/register',async(req,res)=>{
  const parsed=registerSchema.safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
  const {name,email,phone,password}=parsed.data;
  try {
    const passwordHash=await bcrypt.hash(password,12);
    const user=await prisma.user.create({data:{name,email,phone:phone||null,passwordHash,role:'PATIENT'}});
    const result=await issueSession(user,req,res);
    await prisma.auditLog.create({data:{actorId:user.id,action:'AUTH_REGISTER'}});
    return res.status(201).json(result);
  } catch(e:any) {
    if(e?.code==='P2002') return res.status(409).json({error:'EMAIL_OR_PHONE_ALREADY_REGISTERED'});
    console.error(e); return res.status(500).json({error:'SERVER_ERROR'});
  }
});

authRouter.post('/login',async(req,res)=>{
  const parsed=loginSchema.safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'INVALID_CREDENTIALS'});
  const user=await prisma.user.findUnique({where:{email:parsed.data.email}});
  if(!user || !(await bcrypt.compare(parsed.data.password,user.passwordHash))) return res.status(401).json({error:'INVALID_CREDENTIALS'});
  if(user.status!=='ACTIVE') return res.status(403).json({error:'ACCOUNT_UNAVAILABLE'});
  const result=await issueSession(user,req,res);
  await prisma.auditLog.create({data:{actorId:user.id,action:'AUTH_LOGIN'}});
  return res.json(result);
});

authRouter.post('/refresh',async(req,res)=>{
  const token=req.cookies?.[REFRESH_COOKIE];
  if(!token) return res.status(401).json({error:'REFRESH_REQUIRED'});
  const tokenHash=hashToken(token);
  const session=await prisma.refreshSession.findUnique({where:{tokenHash},include:{user:true}});
  if(!session || session.revokedAt || session.expiresAt<=new Date() || session.user.status!=='ACTIVE') {
    clearRefreshCookie(res); return res.status(401).json({error:'REFRESH_INVALID'});
  }
  const nextToken=makeRefresh();
  await prisma.$transaction([
    prisma.refreshSession.update({where:{id:session.id},data:{revokedAt:new Date()}}),
    prisma.refreshSession.create({data:{tokenHash:hashToken(nextToken),userId:session.userId,expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_DAYS*86400000),userAgent:String(req.headers['user-agent']||'').slice(0,300),ipAddress:req.ip}})
  ]);
  setRefreshCookie(res,nextToken);
  return res.json({accessToken:signAccess(session.user),user:publicUser(session.user)});
});

authRouter.post('/logout',async(req,res)=>{
  const token=req.cookies?.[REFRESH_COOKIE];
  if(token) await prisma.refreshSession.updateMany({where:{tokenHash:hashToken(token),revokedAt:null},data:{revokedAt:new Date()}});
  clearRefreshCookie(res); return res.status(204).send();
});

authRouter.get('/me',requireAuth,async(req,res)=>{
  const user=await prisma.user.findUnique({where:{id:req.auth!.sub},select:{id:true,name:true,email:true,phone:true,role:true,status:true,createdAt:true}});
  if(!user) return res.status(404).json({error:'USER_NOT_FOUND'});
  return res.json({user});
});
