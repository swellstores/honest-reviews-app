import { Block, Line, Loading, Numbers } from "@/components/admin/skeleton";

export default function ReportsLoading() {
  return (
    <Loading>
      <Line />
      <Numbers count={4} />
      <Block height={200} />
      <div className="halves">
        <Block height={200} />
        <Block height={200} />
      </div>
    </Loading>
  );
}
