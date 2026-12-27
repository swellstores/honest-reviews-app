import { Block, Loading, Numbers, Rows } from "@/components/admin/skeleton";

// Shown at once while a page's data is on its way
export default function OverviewLoading() {
  return (
    <Loading>
      <Numbers count={5} />
      <Rows count={5} />
      <div className="halves">
        <Block height={160} />
        <Block height={160} />
      </div>
    </Loading>
  );
}
