import {NextRequest,NextResponse} from "next/server";
import {getTenant} from "@/lib/auth";
export async function GET(req:NextRequest){const t=await getTenant(req);if(!t)return NextResponse.json({error:"Unauthorized"},{status:401});return NextResponse.json({name:t.name,plan:t.plan,limit:t.limit});}
