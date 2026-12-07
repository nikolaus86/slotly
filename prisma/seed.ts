import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main(){
  for(const tenant of [{name:"Nova Studio",token:"slotly_demo_token_a",plan:"Free",limit:3},{name:"Beauty Point",token:"slotly_demo_token_b",plan:"Pro",limit:10}]){
    await prisma.tenant.upsert({where:{token:tenant.token},create:tenant,update:{name:tenant.name,plan:tenant.plan,limit:tenant.limit}});
  }
  console.log("Demo tenants initialized. Existing bookings preserved.");
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>prisma.$disconnect());
