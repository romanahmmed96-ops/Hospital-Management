import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './prisma.js';
import { requireAuth, requireRole } from './security.js';
export const trackingRouter=Router(); trackingRouter.use(requireAuth);
const asyncHandler=(fn:any)=>(req:any,res:any,next:any)=>Promise.resolve(fn(req,res,next)).catch(next);
async function verifiedOperator(userId:string){const p=await prisma.ambulanceOperatorProfile.findUnique({where:{userId}});return p?.verificationStatus==='APPROVED'?p:null;}
trackingRouter.post('/requests/:id/location',requireRole('AMBULANCE_OPERATOR'),asyncHandler(async(req,res)=>{
 const parsed=z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),accuracyM:z.number().min(0).max(10000).optional()}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
 const profile=await verifiedOperator(req.auth!.sub);if(!profile)return res.status(403).json({error:'VERIFIED_OPERATOR_REQUIRED'});
 const request=await prisma.ambulanceRequest.findFirst({where:{id:req.params.id,operatorProfileId:profile.id,status:{in:['ACCEPTED','EN_ROUTE']}}});
 if(!request)return res.status(404).json({error:'ACTIVE_ASSIGNED_REQUEST_NOT_FOUND'});
 const point=await prisma.ambulanceLocation.create({data:{requestId:request.id,operatorId:profile.id,...parsed.data}});
 await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'AMBULANCE_LOCATION_UPDATED',targetType:'AmbulanceRequest',targetId:request.id}});
 res.status(201).json({location:{latitude:point.latitude,longitude:point.longitude,accuracyM:point.accuracyM,recordedAt:point.recordedAt}});
}));
trackingRouter.get('/requests/:id/tracking',asyncHandler(async(req,res)=>{
 const request=await prisma.ambulanceRequest.findUnique({where:{id:req.params.id},select:{id:true,userId:true,status:true,operatorProfileId:true,pickupAddress:true,destinationHospital:true,operatorProfile:{select:{companyName:true,vehicleRegistration:true,verificationStatus:true}}}});
 if(!request)return res.status(404).json({error:'NOT_FOUND'});
 let allowed=req.auth!.role==='ADMIN'||request.userId===req.auth!.sub;
 if(!allowed&&req.auth!.role==='AMBULANCE_OPERATOR'){const p=await verifiedOperator(req.auth!.sub);allowed=!!p&&request.operatorProfileId===p.id;}
 if(!allowed)return res.status(403).json({error:'FORBIDDEN'});
 const locations=await prisma.ambulanceLocation.findMany({where:{requestId:request.id},orderBy:{recordedAt:'desc'},take:100,select:{latitude:true,longitude:true,accuracyM:true,recordedAt:true}});
 res.json({request:{id:request.id,status:request.status,pickupAddress:request.pickupAddress,destinationHospital:request.destinationHospital,operator:request.operatorProfile?.verificationStatus==='APPROVED'?{companyName:request.operatorProfile.companyName,vehicleRegistration:request.operatorProfile.vehicleRegistration}:null},locations:locations.reverse()});
}));
