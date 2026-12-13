import bcrypt from 'bcryptjs';
import { env } from './env.js';
import { prisma } from './prisma.js';

async function main(){
  if(!env.BOOTSTRAP_ADMIN_EMAIL || !env.BOOTSTRAP_ADMIN_PASSWORD) throw new Error('Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in server/.env first.');
  const email=env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const passwordHash=await bcrypt.hash(env.BOOTSTRAP_ADMIN_PASSWORD,12);
  const user=await prisma.user.upsert({where:{email},update:{role:'ADMIN',status:'ACTIVE',passwordHash},create:{name:'MEDICARE Platform Admin',email,passwordHash,role:'ADMIN'}});
  console.log(`Admin account ready: ${user.email}`);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>prisma.$disconnect());
