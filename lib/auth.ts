import { prisma } from "@/lib/prisma";
import { NextRequest } from "next/server";
export async function getTenant(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  return prisma.tenant.findUnique({where:{token}});
}
