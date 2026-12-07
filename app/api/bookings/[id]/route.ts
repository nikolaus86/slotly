import { NextRequest, NextResponse } from "next/server";
import { getTenant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
type Context = {params:Promise<{id:string}>};
const validId = (id:string) => /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id)>0 && Number(id)<=2147483647;
export async function GET(req:NextRequest,{params}:Context){
 const t=await getTenant(req);if(!t)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;if(!validId(id))return NextResponse.json({error:"Not found"},{status:404});
 const b=await prisma.booking.findFirst({where:{id:Number(id),tenantId:t.id}});
 if(!b)return NextResponse.json({error:"Not found"},{status:404});return NextResponse.json(b);
}
export async function DELETE(req:NextRequest,{params}:Context){
 const t=await getTenant(req);if(!t)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;if(!validId(id))return NextResponse.json({error:"Not found"},{status:404});
 const result=await prisma.booking.deleteMany({where:{id:Number(id),tenantId:t.id}});
 if(!result.count)return NextResponse.json({error:"Not found"},{status:404});return NextResponse.json({deleted:true});
}
