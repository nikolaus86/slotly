import { NextRequest, NextResponse } from "next/server";
import { getTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const tenant = await getTenant(req);
  if (!tenant) return NextResponse.json({error:"Unauthorized"},{status:401});
  return NextResponse.json(await prisma.booking.findMany({where:{tenantId:tenant.id},orderBy:{id:"asc"}}));
}
export async function POST(req: NextRequest) {
  const tenant = await getTenant(req);
  if (!tenant) return NextResponse.json({error:"Unauthorized"},{status:401});
  const body = await req.json().catch(()=>null);
  if (!body || typeof body.customerName !== "string" || !body.customerName.trim() || body.customerName.trim().length > 100 || typeof body.service !== "string" || !body.service.trim() || body.service.trim().length > 100 || typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) return NextResponse.json({error:"Invalid input"},{status:400});
  const parsed = new Date(`${body.date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== body.date) return NextResponse.json({error:"Invalid date"},{status:400});
  // Serialize creates for this tenant: counting and inserting must be atomic.
  const result = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenant.id} FOR UPDATE`;
    const currentTenant = await tx.tenant.findUnique({where:{id:tenant.id}});
    if (!currentTenant) return {kind:"unauthorized"} as const;
    const count = await tx.booking.count({where:{tenantId:tenant.id}});
    if (count >= currentTenant.limit) return {kind:"limit",limit:currentTenant.limit,count} as const;
    const booking = await tx.booking.create({data:{tenantId:tenant.id,customerName:body.customerName.trim(),service:body.service.trim(),date:body.date}});
    return {kind:"created",booking} as const;
  });
  if (result.kind === "unauthorized") return NextResponse.json({error:"Unauthorized"},{status:401});
  if (result.kind === "limit") return NextResponse.json({error:"BOOKING_LIMIT_REACHED",message:`Your plan allows up to ${result.limit} bookings.`,limit:result.limit,current:result.count},{status:403});
  return NextResponse.json(result.booking,{status:201});
}
