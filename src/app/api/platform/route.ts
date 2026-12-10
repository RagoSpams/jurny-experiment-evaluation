import { platformData } from "@/evaluation/repository";
import { configurations } from "@/evaluation/providers";
import { apiError } from "@/evaluation/api";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json({ ...(await platformData()), configurations });
  } catch (e) {
    return apiError(e);
  }
}
