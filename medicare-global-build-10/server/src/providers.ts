import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './prisma.js';
import { requireAuth, requireRole } from './security.js';

export const providerRouter = Router();
providerRouter.use(requireAuth);
const asyncHandler=(fn:any)=>(req:any,res:any,next:any)=>Promise.resolve(fn(req,res,next)).catch(next);
const txt=(max=160)=>z.string().trim().min(1).max(max);
const docType=z.enum(['PROFESSIONAL_LICENSE','MEDICAL_REGISTRATION','BUSINESS_REGISTRATION','FACILITY_LICENSE','IDENTITY','OTHER']);
const safeUrl=z.string().url().refine(v=>v.startsWith('https://'),'HTTPS_REQUIRED');

// Provider applicants submit document references; the server never treats a URL as proof.
providerRouter.post('/apply',asyncHandler(async(req,res)=>{
  const parsed=z.object({type:z.enum(['DOCTOR','HOSPITAL']),displayName:txt(160),specialty:z.string().trim().max(120).optional(),qualification:z.string().trim().max(180).optional(),registrationNumber:txt(100),facilityAddress:z.string().trim().max(250).optional(),phone:z.string().trim().max(25).optional(),documents:z.array(z.object({type:docType,documentUrl:safeUrl,label:z.string().trim().max(100).optional()})).min(1).max(8)}).safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
  if(req.auth!.role==='ADMIN') return res.status(400).json({error:'ADMIN_CANNOT_APPLY'});
  const d=parsed.data;
  const existing=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub}});
  if(existing?.verificationStatus==='APPROVED') return res.status(409).json({error:'PROVIDER_ALREADY_VERIFIED'});
  const profile=await prisma.providerProfile.upsert({where:{userId:req.auth!.sub},create:{userId:req.auth!.sub,type:d.type,displayName:d.displayName,specialty:d.specialty,qualification:d.qualification,registrationNumber:d.registrationNumber,facilityAddress:d.facilityAddress,phone:d.phone,documents:{create:d.documents.map(x=>({type:x.type,documentUrl:x.documentUrl,label:x.label}))}},update:{type:d.type,displayName:d.displayName,specialty:d.specialty,qualification:d.qualification,registrationNumber:d.registrationNumber,facilityAddress:d.facilityAddress,phone:d.phone,verificationStatus:'PENDING',reviewNote:null,reviewedAt:null,documents:{deleteMany:{},create:d.documents.map(x=>({type:x.type,documentUrl:x.documentUrl,label:x.label}))}},include:{documents:true}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'PROVIDER_VERIFICATION_SUBMITTED',targetType:'ProviderProfile',targetId:profile.id,metadata:{type:d.type,documentCount:d.documents.length}}});
  res.status(201).json({profile:{id:profile.id,type:profile.type,displayName:profile.displayName,verificationStatus:profile.verificationStatus,documents:profile.documents.map(x=>({id:x.id,type:x.type,label:x.label}))},message:'SUBMITTED_FOR_REVIEW'});
}));
providerRouter.get('/me',asyncHandler(async(req,res)=>{
 const profile=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub},include:{documents:{select:{id:true,type:true,label:true,createdAt:true}}}});
 res.json({profile});
}));
providerRouter.get('/directory',asyncHandler(async(req,res)=>{
 const type=typeof req.query.type==='string'&&['DOCTOR','HOSPITAL'].includes(req.query.type)?req.query.type:undefined;
 const providers=await prisma.providerProfile.findMany({where:{verificationStatus:'APPROVED',...(type?{type:type as any}:{})},select:{id:true,type:true,displayName:true,specialty:true,qualification:true,facilityAddress:true},orderBy:{displayName:'asc'},take:100});
 res.json({providers});
}));

// Providers can only see appointments explicitly assigned to their own verified profile.
providerRouter.get('/appointments',requireRole('DOCTOR','HOSPITAL'),asyncHandler(async(req,res)=>{
 const profile=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub}});
 if(!profile||profile.verificationStatus!=='APPROVED') return res.status(403).json({error:'VERIFIED_PROVIDER_REQUIRED'});
 const appointments=await prisma.appointment.findMany({where:{providerId:profile.id},include:{user:{select:{name:true}}},orderBy:{appointmentDate:'asc'},take:100});
 res.json({appointments});
}));
providerRouter.patch('/appointments/:id/decision',requireRole('DOCTOR','HOSPITAL'),asyncHandler(async(req,res)=>{
 const parsed=z.object({status:z.enum(['CONFIRMED','CANCELLED']),note:z.string().trim().max(500).optional(),meetingUrl:z.string().url().refine(v=>v.startsWith('https://'),'HTTPS_REQUIRED').optional()}).safeParse(req.body);
 if(!parsed.success) return res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
 const profile=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub}});
 if(!profile||profile.verificationStatus!=='APPROVED') return res.status(403).json({error:'VERIFIED_PROVIDER_REQUIRED'});
 const target=await prisma.appointment.findFirst({where:{id:req.params.id,providerId:profile.id,status:'REQUESTED'}});
 if(!target)return res.status(404).json({error:'APPOINTMENT_NOT_FOUND_OR_NOT_ASSIGNED'});
 if(parsed.data.status==='CONFIRMED'&&target.consultationMode==='ONLINE'&&!parsed.data.meetingUrl)return res.status(400).json({error:'SECURE_MEETING_URL_REQUIRED'});
 const result=await prisma.appointment.updateMany({where:{id:target.id,providerId:profile.id,status:'REQUESTED'},data:{status:parsed.data.status,providerDecisionNote:parsed.data.note,meetingUrl:parsed.data.status==='CONFIRMED'?parsed.data.meetingUrl:null}});
 if(!result.count) return res.status(404).json({error:'APPOINTMENT_NOT_FOUND_OR_NOT_ASSIGNED'});
 await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'PROVIDER_APPOINTMENT_DECISION',targetType:'Appointment',targetId:req.params.id,metadata:{status:parsed.data.status}}});
 res.json({ok:true,status:parsed.data.status});
}));
