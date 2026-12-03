import { CartSkeleton } from "@/components/CartSkeletons";

export default function CartLoading() {
  return (
    <div className="theme-decor">
      <CartSkeleton />
    </div>
  );
}
