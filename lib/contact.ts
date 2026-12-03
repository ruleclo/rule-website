/**
 * Rule's contact details, in one place: the contact page, the footer and the
 * shop's details for Google all read them from here. Leave a value empty and
 * it is hidden everywhere it would show.
 */
export const CONTACT = {
  /** e.g. "hello@ruleclo.com" */
  email: "",
  /** As customers should see it, e.g. "+977 98XXXXXXXX". Calls dial its digits. */
  phone: "",
  /** The area customers can visit, e.g. "Teku, Kathmandu". It also places the map. */
  location: "",
};

export type Social = {
  label: "Instagram" | "TikTok" | "Facebook" | "Pinterest";
  handle: string;
  href: string;
};

export const INSTAGRAM: Social = {
  label: "Instagram",
  handle: "@rule.clo",
  href: "https://www.instagram.com/rule.clo/",
};

/** Rule's profiles elsewhere, in the order they're shown. Add TikTok, Facebook or Pinterest here. */
export const SOCIALS: Social[] = [INSTAGRAM];
