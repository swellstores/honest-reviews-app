import ClientPage from "@/components/admin/loader";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ClientPage name="detail" id={id} />;
}
