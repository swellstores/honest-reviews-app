import { anonymizeCustomer } from "@/lib/admin";
import { adminContext, backendOf, handle, json } from "@/lib/swell";

// For a customer's privacy request: their reviews stay, without their name, email, photos or account
export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { context, user } = await adminContext(request);
    const { id } = await params;
    return json({ anonymized: await anonymizeCustomer(backendOf(context), context, user.userId, id) });
  });
}
