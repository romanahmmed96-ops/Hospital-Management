import { Router } from 'express';
import { z } from 'zod';
import { prisma } from './prisma.js';
import { requireAuth, requireRole } from './security.js';

export const communityRouter = Router();
communityRouter.use(requireAuth);
const phone = z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/);
const blood = z.enum(['A+','A-','B+','B-','O+','O-','AB+','AB-']);
const text = (max=120) => z.string().trim().min(1).max(max);
const fail = (res:any, parsed:any) => res.status(400).json({error:'VALIDATION_ERROR',details:parsed.error.flatten()});
const asyncHandler = (handler:any) => (req:any,res:any,next:any) => Promise.resolve(handler(req,res,next)).catch(next);

// Appointments are requests only. Confirmation must be performed by an authorized provider workflow.
communityRouter.post('/appointments', asyncHandler(async (req,res) => {
  const parsed=z.object({patientName:text(100),phone,doctorName:text(120),department:text(80),appointmentDate:z.string().datetime(),providerId:z.string().optional(),consultationMode:z.enum(['IN_PERSON','ONLINE']).default('IN_PERSON'),note:z.string().max(500).optional()}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const data=parsed.data;
  if(new Date(data.appointmentDate).getTime() < Date.now()-60_000) return res.status(400).json({error:'DATE_IN_PAST'});
  const provider=data.providerId?await prisma.providerProfile.findFirst({where:{id:data.providerId,verificationStatus:'APPROVED',type:'DOCTOR'}}):null;
  if(data.providerId&&!provider)return res.status(400).json({error:'VERIFIED_PROVIDER_NOT_FOUND'});
  const slotDate=new Date(data.appointmentDate);
  if(provider){const slotEnd=new Date(slotDate.getTime()+30*60_000);const conflict=await prisma.appointment.findFirst({where:{providerId:provider.id,status:{in:['REQUESTED','CONFIRMED']},appointmentDate:{gte:new Date(slotDate.getTime()-30*60_000),lt:slotEnd}}});if(conflict)return res.status(409).json({error:'APPOINTMENT_SLOT_UNAVAILABLE'});}
  const appointment=await prisma.appointment.create({data:{...data,doctorName:provider?.displayName??data.doctorName,department:provider?.specialty??data.department,providerId:provider?.id??null,appointmentDate:slotDate,userId:req.auth!.sub}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'APPOINTMENT_REQUEST_CREATED',targetType:'Appointment',targetId:appointment.id}});
  res.status(201).json({appointment});
}));
communityRouter.get('/appointments/availability',asyncHandler(async(req,res)=>{
  const parsed=z.object({providerId:z.string().min(1),date:z.string().date()}).safeParse(req.query);
  if(!parsed.success)return fail(res,parsed);
  const provider=await prisma.providerProfile.findFirst({where:{id:parsed.data.providerId,type:'DOCTOR',verificationStatus:'APPROVED'}});
  if(!provider)return res.status(404).json({error:'VERIFIED_PROVIDER_NOT_FOUND'});
  const start=new Date(`${parsed.data.date}T00:00:00.000Z`);const end=new Date(start.getTime()+24*60*60_000);
  const booked=await prisma.appointment.findMany({where:{providerId:provider.id,status:{in:['REQUESTED','CONFIRMED']},appointmentDate:{gte:start,lt:end}},select:{appointmentDate:true}});
  const busy=booked.map(x=>x.appointmentDate.toISOString());res.json({providerId:provider.id,date:parsed.data.date,busySlots:busy,slotDurationMinutes:30});
}));
communityRouter.patch('/appointments/:id/reschedule',asyncHandler(async(req,res)=>{
  const parsed=z.object({appointmentDate:z.string().datetime()}).safeParse(req.body);if(!parsed.success)return fail(res,parsed);
  const nextDate=new Date(parsed.data.appointmentDate);if(nextDate.getTime()<Date.now()+5*60_000)return res.status(400).json({error:'DATE_TOO_SOON'});
  const current=await prisma.appointment.findFirst({where:{id:req.params.id,userId:req.auth!.sub,status:{in:['REQUESTED','CONFIRMED']}}});
  if(!current)return res.status(404).json({error:'APPOINTMENT_NOT_FOUND_OR_NOT_EDITABLE'});
  if(current.providerId){const conflict=await prisma.appointment.findFirst({where:{id:{not:current.id},providerId:current.providerId,status:{in:['REQUESTED','CONFIRMED']},appointmentDate:{gte:new Date(nextDate.getTime()-30*60_000),lt:new Date(nextDate.getTime()+30*60_000)}}});if(conflict)return res.status(409).json({error:'APPOINTMENT_SLOT_UNAVAILABLE'});}
  await prisma.appointment.update({where:{id:current.id},data:{appointmentDate:nextDate,status:'REQUESTED',meetingUrl:null}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'APPOINTMENT_RESCHEDULED',targetType:'Appointment',targetId:current.id}});res.json({ok:true,status:'REQUESTED',message:'PROVIDER_RECONFIRMATION_REQUIRED'});
}));
communityRouter.patch('/appointments/:id/cancel',asyncHandler(async(req,res)=>{
  const result=await prisma.appointment.updateMany({where:{id:req.params.id,userId:req.auth!.sub,status:{in:['REQUESTED','CONFIRMED']}},data:{status:'CANCELLED',meetingUrl:null}});
  if(!result.count)return res.status(404).json({error:'APPOINTMENT_NOT_FOUND_OR_NOT_CANCELLABLE'});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'APPOINTMENT_CANCELLED_BY_PATIENT',targetType:'Appointment',targetId:req.params.id}});res.json({ok:true,status:'CANCELLED'});
}));

communityRouter.get('/appointments',asyncHandler(async(req,res)=>{
  const provider=await prisma.providerProfile.findUnique({where:{userId:req.auth!.sub}});
  const where=req.auth!.role==='ADMIN'?{}:provider?.verificationStatus==='APPROVED'?{providerId:provider.id}:{userId:req.auth!.sub};
  const appointments=await prisma.appointment.findMany({where,orderBy:{createdAt:'desc'},take:100});
  res.json({appointments});
}));
communityRouter.patch('/appointments/:id/status',requireRole('ADMIN'),asyncHandler(async(req,res)=>{
  const parsed=z.object({status:z.enum(['CONFIRMED','CANCELLED','COMPLETED'])}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const result=await prisma.appointment.updateMany({where:{id:req.params.id},data:{status:parsed.data.status}});
  if(!result.count) return res.status(404).json({error:'NOT_FOUND'});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'APPOINTMENT_STATUS_UPDATED',targetType:'Appointment',targetId:req.params.id,metadata:parsed.data}});
  res.json({ok:true});
}));

communityRouter.post('/blood/donors',asyncHandler(async(req,res)=>{
  const parsed=z.object({name:text(100),bloodGroup:blood,area:text(120),phone,lastDonationDate:z.string().date().optional()}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const d=parsed.data;
  const donor=await prisma.bloodDonor.upsert({where:{userId:req.auth!.sub},create:{...d,lastDonationDate:d.lastDonationDate?new Date(d.lastDonationDate):null,userId:req.auth!.sub},update:{...d,lastDonationDate:d.lastDonationDate?new Date(d.lastDonationDate):null,isAvailable:true}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'BLOOD_DONOR_REGISTERED',targetType:'BloodDonor',targetId:donor.id}});
  res.status(201).json({donor:{...donor,phone:undefined}});
}));
communityRouter.get('/blood/donors',asyncHandler(async(req,res)=>{
  const group=typeof req.query.group==='string'?req.query.group:undefined;
  const donors=await prisma.bloodDonor.findMany({where:{isAvailable:true,...(blood.safeParse(group).success?{bloodGroup:group}:{})},orderBy:{createdAt:'desc'},take:100,select:{id:true,name:true,bloodGroup:true,area:true,phone:true,lastDonationDate:true,isVerified:true,createdAt:true}});
  res.json({donors});
}));
communityRouter.post('/blood/requests',asyncHandler(async(req,res)=>{
  const parsed=z.object({patientName:text(100),bloodGroup:blood,area:text(120),phone,units:z.number().int().min(1).max(20).default(1),neededBy:z.string().datetime().optional(),note:z.string().max(500).optional()}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const d=parsed.data;
  const request=await prisma.bloodRequest.create({data:{...d,neededBy:d.neededBy?new Date(d.neededBy):null,userId:req.auth!.sub}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'BLOOD_REQUEST_CREATED',targetType:'BloodRequest',targetId:request.id}});
  res.status(201).json({request});
}));
communityRouter.get('/blood/requests',asyncHandler(async(_req,res)=>{
  const requests=await prisma.bloodRequest.findMany({where:{status:'OPEN'},orderBy:{createdAt:'desc'},take:100,select:{id:true,patientName:true,bloodGroup:true,area:true,phone:true,units:true,neededBy:true,status:true,createdAt:true}});
  res.json({requests});
}));
communityRouter.patch('/blood/requests/:id/status',asyncHandler(async(req,res)=>{
  const parsed=z.object({status:z.enum(['FULFILLED','CANCELLED'])}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const result=await prisma.bloodRequest.updateMany({where:{id:req.params.id,...(req.auth!.role==='ADMIN'?{}:{userId:req.auth!.sub})},data:{status:parsed.data.status}});
  if(!result.count) return res.status(404).json({error:'NOT_FOUND'});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'BLOOD_REQUEST_STATUS_UPDATED',targetType:'BloodRequest',targetId:req.params.id,metadata:{status:parsed.data.status}}});
  res.json({ok:true});
}));

communityRouter.post('/ambulance/requests',asyncHandler(async(req,res)=>{
  const parsed=z.object({patientName:text(100),phone,pickupAddress:text(250),destinationHospital:text(180),notes:z.string().max(500).optional(),latitude:z.number().min(-90).max(90).optional(),longitude:z.number().min(-180).max(180).optional()}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const request=await prisma.ambulanceRequest.create({data:{...parsed.data,userId:req.auth!.sub}});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'AMBULANCE_REQUEST_CREATED',targetType:'AmbulanceRequest',targetId:request.id}});
  res.status(201).json({request});
}));
communityRouter.get('/ambulance/requests',asyncHandler(async(req,res)=>{
  const canViewAll=req.auth!.role==='ADMIN';
  const requests=await prisma.ambulanceRequest.findMany({where:canViewAll?{}:{userId:req.auth!.sub},orderBy:{createdAt:'desc'},take:100});
  res.json({requests});
}));
communityRouter.patch('/ambulance/requests/:id/status',requireRole('ADMIN'),asyncHandler(async(req,res)=>{
  const parsed=z.object({status:z.enum(['ACCEPTED','EN_ROUTE','COMPLETED','CANCELLED']),operatorNote:z.string().max(500).optional()}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const result=await prisma.ambulanceRequest.updateMany({where:{id:req.params.id},data:parsed.data});
  if(!result.count) return res.status(404).json({error:'NOT_FOUND'});
  await prisma.auditLog.create({data:{actorId:req.auth!.sub,action:'AMBULANCE_STATUS_UPDATED',targetType:'AmbulanceRequest',targetId:req.params.id,metadata:{status:parsed.data.status,operatorNote:parsed.data.operatorNote??null}}});
  res.json({ok:true});
}));

communityRouter.get('/chat/messages',asyncHandler(async(req,res)=>{
  const before=typeof req.query.before==='string'?new Date(req.query.before):undefined;
  const messages=await prisma.chatMessage.findMany({where:before&&!Number.isNaN(before.getTime())?{createdAt:{lt:before}}:{},orderBy:{createdAt:'desc'},take:50,include:{sender:{select:{role:true}}}});
  res.json({messages:messages.reverse().map(m=>({id:m.id,sender:m.senderName,text:m.body,time:m.createdAt,role:m.sender.role}))});
}));
communityRouter.post('/chat/messages',asyncHandler(async(req,res)=>{
  const parsed=z.object({body:text(2000)}).safeParse(req.body);
  if(!parsed.success) return fail(res,parsed);
  const sender=await prisma.user.findUnique({where:{id:req.auth!.sub},select:{name:true}});
  const message=await prisma.chatMessage.create({data:{senderId:req.auth!.sub,senderName:sender?.name||'Member',body:parsed.data.body}});
  res.status(201).json({message:{id:message.id,sender:message.senderName,text:message.body,time:message.createdAt}});
}));
