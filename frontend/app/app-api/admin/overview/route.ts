import { overview } from "@/lib/admin";
import { adminContext, backendOf, handle, json } from "@/lib/swell";

export function GET(request: Request) {
  return handle(async () => {
    const { context } = await adminContext(request);
    return json(await overview(backendOf(context), context));
  });
}
