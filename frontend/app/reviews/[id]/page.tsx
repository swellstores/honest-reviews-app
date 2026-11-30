import { redirect } from "next/navigation";

// A review's own address opens it in the panel over the list
export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/reviews?status=all&review=${encodeURIComponent(id)}`);
}
