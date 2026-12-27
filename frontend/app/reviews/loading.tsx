import { Loading, Rows } from "@/components/admin/skeleton";

export default function ReviewsLoading() {
  return (
    <Loading>
      <Rows count={8} check toolbar={720} />
    </Loading>
  );
}
