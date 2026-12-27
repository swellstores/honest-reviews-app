import { Block, Line, Loading, Numbers, Rows } from "@/components/admin/skeleton";

export default function RequestsLoading() {
  return (
    <Loading>
      <Line />
      <Numbers count={3} />
      <Block height={60} />
      <Rows />
    </Loading>
  );
}
