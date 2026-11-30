import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main(){
  await prisma.booking.deleteMany();
  await prisma.tenant.deleteMany();
  await prisma.tenant.createMany({data:[
    {name:"Nova Studio",token:"slotly_demo_token_a",plan:"Free",limit:3},
    {name:"Beauty Point",token:"slotly_demo_token_b",plan:"Pro",limit:10}
  ]});
  console.log("Seed complete. Demo tokens initialized.");
}
main().catch(e=>{console.error(e);process.exit(1)}).finally(()=>prisma.$disconnect());
