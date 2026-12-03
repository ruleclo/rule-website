import type { Brand } from "@/types";
import type { FaqItem } from "@/components/FaqView";

const shared: FaqItem[] = [
  {
    q: "How long does shipping take?",
    a: "Once your order is shipped, it's delivered within 2–3 days. Delivery is free on orders over Rs 5,000; below that, the charge for your area is shown at checkout.",
  },
  {
    q: "What is your return policy?",
    a: "For help with a return or exchange, contact us through the contact page and include your order ID.",
  },
  {
    q: "Which payment methods do you accept?",
    a: "Orders are submitted through checkout and confirmed with you on WhatsApp. Cash payment is due when your order is delivered.",
  },
  {
    q: "Can I track my order?",
    a: "We will share delivery updates with you over WhatsApp after confirming your order.",
  },
];

const originals: FaqItem[] = [
  {
    q: "How do I choose the right size?",
    a: "Check the sizes available on each product page. If you need help choosing a fit, send us a message through the contact page.",
  },
  {
    q: "How should I care for my clothes?",
    a: "Follow the care details listed on each product page. For most everyday pieces, wash cold on a gentle cycle and hang to dry.",
  },
  {
    q: "Can I change or cancel an order?",
    a: "Contact us as soon as possible through WhatsApp after placing your order. We will confirm what changes can be made before dispatch.",
  },
];

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function getFaqs(brand: Brand): FaqItem[] {
  return [...originals, ...shared];
}
