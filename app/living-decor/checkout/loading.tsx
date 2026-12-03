import { CheckoutSkeleton } from "@/components/CartSkeletons";

export default function CheckoutLoading() {
  return (
    <div className="theme-decor">
      <CheckoutSkeleton />
    </div>
  );
}
