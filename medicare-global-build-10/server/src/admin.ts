import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './prisma.js';
import { requireAuth, requireRole } from './security.js';
export const adminRouter=Router();
adminRouter.use(requireAuth,requireRole('ADMIN'));
adminRouter.get('/users',async(req,res)=>{
  const page=Math.max(1,Number(req.query.page)||1), limit=Math.min(50,Math.max(1,Number(req.query.limit)||20));
  const [items,total]=await Promise.all([
    prisma.user.findMany({skip:(page-1)*limit,take:limit,orderBy:{createdAt:'desc'},select:{id:true,name:true,email:true,phone:true,role:true,status:true,createdAt:true}}),
    prisma.user.count()
  ]);
  res.json({items,total,page,limit});
});
adminRouter.patch('/users/:id/role',async(req,res)=>{
  const parsed=z.object({role:z.enum(['PATIENT','DOCTOR','HOSPITAL','AMBULANCE_OPERATOR','ADMIN'])}).safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'INVALID_ROLE'});
  if(req.params.id===req.auth!.sub && parsed.data.role!=='ADMIN') return res.status(400).json({error:'CANNOT_DEMOTE_SELF'});
  const target=await prisma.user.findUnique({where:{id:req.params.id}});
  if(!target) return res.status(404).json({error:'USER_NOT_FOUND'});
  if(parsed.data.role==='DOCTOR'||parsed.data.role==='HOSPITAL'){const verified=await prisma.providerProfile.findFirst({where:{userId:target.id,type:parsed.data.role,verificationStatus:'APPROVED'}});if(!verified)return res.status(400).json({error:'PROVIDER_VERIFICATION_REQUIRED'});}
  if(parsed.data.role==='AMBULANCE_OPERATOR'){const verified=await prisma.ambulanceOperatorProfile.findFirst({where:{userId:target.id,verificationStatus:'APPROVED'}});if(!verified)return res.status(400).json({error:'OPERATOR_VERIFICATION_REQUIRED'});}
  const updated=await prisma.user.update({where:{id:target.id},data:{role:parsed.data.role},select:{id:true,name:true,email:true,role:true,status:true}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'ADMIN_ROLE_UPDATE',targetType:'User',targetId:target.id,metadata:{role:parsed.data.role}}});
  res.json({user:updated});
});
adminRouter.patch('/users/:id/status',async(req,res)=>{
  const parsed=z.object({status:z.enum(['ACTIVE','SUSPENDED','PENDING_VERIFICATION'])}).safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'INVALID_STATUS'});
  if(req.params.id===req.auth!.sub && parsed.data.status!=='ACTIVE') return res.status(400).json({error:'CANNOT_SUSPEND_SELF'});
  const target=await prisma.user.findUnique({where:{id:req.params.id}});
  if(!target) return res.status(404).json({error:'USER_NOT_FOUND'});
  const user=await prisma.user.update({where:{id:target.id},data:{status:parsed.data.status},select:{id:true,name:true,email:true,role:true,status:true}});
  if(parsed.data.status!=='ACTIVE') await prisma.refreshSession.updateMany({where:{userId:target.id,revokedAt:null},data:{revokedAt:new Date()}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'ADMIN_ACCOUNT_STATUS_UPDATE',targetType:'User',targetId:target.id,metadata:{status:parsed.data.status}}});
  res.json({user});
});


adminRouter.get('/providers',async(req,res)=>{
  const status=typeof req.query.status==='string'&&['PENDING','APPROVED','REJECTED'].includes(req.query.status)?req.query.status:'PENDING';
  const providers=await prisma.providerProfile.findMany({where:{verificationStatus:status as any},include:{user:{select:{name:true,email:true,phone:true}},documents:{select:{id:true,type:true,documentUrl:true,label:true,createdAt:true}}},orderBy:{createdAt:'asc'},take:100});
  res.json({providers});
});
adminRouter.patch('/providers/:id/review',async(req,res)=>{
  const parsed=z.object({decision:z.enum(['APPROVED','REJECTED']),reviewNote:z.string().trim().max(500).optional()}).safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
  const profile=await prisma.providerProfile.findUnique({where:{id:req.params.id}});
  if(!profile) return res.status(404).json({error:'PROVIDER_NOT_FOUND'});
  const result=await prisma.$transaction(async(tx)=>{
    const updated=await tx.providerProfile.update({where:{id:profile.id},data:{verificationStatus:parsed.data.decision,reviewNote:parsed.data.reviewNote??null,reviewedById:req.auth!.sub,reviewedAt:new Date()}});
    await tx.user.update({where:{id:profile.userId},data:{role:parsed.data.decision==='APPROVED'?profile.type:'PATIENT'}});
    await tx.auditLog.create({data:{actorId:req.auth!.sub,action:'PROVIDER_VERIFICATION_REVIEWED',targetType:'ProviderProfile',targetId:profile.id,metadata:{decision:parsed.data.decision,reviewNote:parsed.data.reviewNote??null}}});
    return updated;
  });
  res.json({profile:result});
});

adminRouter.get('/operators',async(req,res)=>{
 const status=typeof req.query.status==='string'&&['PENDING','APPROVED','REJECTED'].includes(req.query.status)?req.query.status:'PENDING';
 const operators=await prisma.ambulanceOperatorProfile.findMany({where:{verificationStatus:status as any},include:{user:{select:{name:true,email:true}},documents:{select:{id:true,type:true,documentUrl:true,label:true}}},orderBy:{createdAt:'asc'},take:100});res.json({operators});
});
adminRouter.patch('/operators/:id/review',async(req,res)=>{
 const parsed=z.object({decision:z.enum(['APPROVED','REJECTED']),reviewNote:z.string().trim().max(500).optional()}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'VALIDATION_ERROR'});
 const profile=await prisma.ambulanceOperatorProfile.findUnique({where:{id:req.params.id}});if(!profile)return res.status(404).json({error:'OPERATOR_NOT_FOUND'});
 const updated=await prisma.$transaction(async tx=>{const p=await tx.ambulanceOperatorProfile.update({where:{id:profile.id},data:{verificationStatus:parsed.data.decision,reviewNote:parsed.data.reviewNote??null,reviewedById:req.auth!.sub,reviewedAt:new Date()}});await tx.user.update({where:{id:profile.userId},data:{role:parsed.data.decision==='APPROVED'?'AMBULANCE_OPERATOR':'PATIENT'}});await tx.auditLog.create({data:{actorId:req.auth!.sub,action:'AMBULANCE_OPERATOR_REVIEWED',targetType:'AmbulanceOperatorProfile',targetId:profile.id,metadata:{decision:parsed.data.decision}}});return p;});res.json({profile:updated});
});
adminRouter.get('/ambulance/requests',async(req,res)=>{const requests=await prisma.ambulanceRequest.findMany({where:{status:'RECEIVED',operatorProfileId:null},include:{user:{select:{name:true}}},orderBy:{createdAt:'asc'},take:100});const operators=await prisma.ambulanceOperatorProfile.findMany({where:{verificationStatus:'APPROVED'},select:{id:true,companyName:true,operatorName:true,vehicleType:true,vehicleRegistration:true}});res.json({requests,operators});});
adminRouter.patch('/ambulance/requests/:id/assign',async(req,res)=>{const parsed=z.object({operatorProfileId:z.string().min(1)}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'VALIDATION_ERROR'});const operator=await prisma.ambulanceOperatorProfile.findFirst({where:{id:parsed.data.operatorProfileId,verificationStatus:'APPROVED'}});if(!operator)return res.status(400).json({error:'VERIFIED_OPERATOR_NOT_FOUND'});const result=await prisma.ambulanceRequest.updateMany({where:{id:req.params.id,status:'RECEIVED',operatorProfileId:null},data:{operatorProfileId:operator.id}});if(!result.count)return res.status(409).json({error:'REQUEST_ALREADY_ASSIGNED_OR_NOT_FOUND'});await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'AMBULANCE_OPERATOR_ASSIGNED',targetType:'AmbulanceRequest',targetId:req.params.id,metadata:{operatorProfileId:operator.id}}});res.json({ok:true});});
