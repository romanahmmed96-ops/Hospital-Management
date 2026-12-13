import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './prisma.js';
import { requireAuth, requireRole } from './security.js';

export const clinicalRouter = Router();
clinicalRouter.use(requireAuth);
const asyncHandler=(fn:any)=>(req:any,res:any,next:any)=>Promise.resolve(fn(req,res,next)).catch(next);

const recordSchema=z.object({
  patientId:z.string().min(1).max(64),
  recordType:z.enum(['VISIT_NOTE','LAB_RESULT','DISCHARGE_SUMMARY','FOLLOW_UP']),
  title:z.string().trim().min(2).max(160),
  summary:z.string().trim().min(2).max(3000)
});

// Patients can only retrieve their own records.
clinicalRouter.get('/mine',requireRole('PATIENT'),asyncHandler(async(req,res)=>{
  const records=await prisma.clinicalRecord.findMany({
    where:{patientId:req.auth!.sub},
    include:{provider:{select:{displayName:true,type:true}},author:{select:{name:true}}},
    orderBy:{recordedAt:'desc'},take:100
  });
  res.json({records});
}));

// A verified provider can see records only for a patient with an appointment assigned to that provider.
clinicalRouter.get('/patients/:patientId',requireRole('DOCTOR','HOSPITAL'),asyncHandler(async(req,res)=>{
  const profile=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub}});
  if(!profile||profile.verificationStatus!=='APPROVED'||profile.type!=='DOCTOR')
    return res.status(403).json({error:'VERIFIED_DOCTOR_REQUIRED'});
  const relationship=await prisma.appointment.findFirst({
    where:{userId:req.params.patientId,providerId:profile.id,status:{in:['CONFIRMED','COMPLETED']}}
  });
  if(!relationship) return res.status(403).json({error:'PATIENT_RELATIONSHIP_REQUIRED'});
  const records=await prisma.clinicalRecord.findMany({
    where:{patientId:req.params.patientId,providerId:profile.id},
    include:{author:{select:{name:true}}},orderBy:{recordedAt:'desc'},take:100
  });
  res.json({records});
}));

clinicalRouter.post('/',requireRole('DOCTOR'),asyncHandler(async(req,res)=>{
  const parsed=recordSchema.safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
  const profile=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub}});
  if(!profile||profile.type!=='DOCTOR'||profile.verificationStatus!=='APPROVED')
    return res.status(403).json({error:'VERIFIED_DOCTOR_REQUIRED'});
  const appointment=await prisma.appointment.findFirst({
    where:{userId:parsed.data.patientId,providerId:profile.id,status:{in:['CONFIRMED','COMPLETED']}}
  });
  if(!appointment) return res.status(403).json({error:'PATIENT_RELATIONSHIP_REQUIRED'});
  const record=await prisma.clinicalRecord.create({data:{
    ...parsed.data,authorId:req.auth!.sub,providerId:profile.id
  },include:{provider:{select:{displayName:true}}}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'CLINICAL_RECORD_CREATED',targetType:'ClinicalRecord',targetId:record.id,metadata:{patientId:record.patientId,recordType:record.recordType}}});
  res.status(201).json({record});
}));
