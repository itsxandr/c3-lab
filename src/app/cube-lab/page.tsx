import { Suspense } from "react";
import { CubeLab } from "./cube-lab";
export default function CubeLabPage() {
  return (
    <Suspense>
      <CubeLab />
    </Suspense>
  );
}
