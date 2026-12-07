export type ClusterFaq = {
  question: string;
  answer: string;
  href?: string;
  linkLabel?: string;
};

export type ClusterSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  href?: string;
  linkLabel?: string;
};

export type ClusterImage = {
  src: string;
  alt: string;
  caption?: string;
};

export type ClusterRelated = {
  slug: string;
  label: string;
};

/** Above-the-fold commercial strip (price, proof, CTAs). */
export type ClusterOfferStrip = {
  priceLine: string;
  proofLine: string;
  bullets: string[];
  primaryCta: string;
  primaryHref: string;
  secondaryCta?: string;
  secondaryHref?: string;
  tertiaryCta?: string;
  tertiaryHref?: string;
};

/** Intent routers so commercial vs DIY traffic lands on the right page. */
export type ClusterIntentLink = {
  href: string;
  label: string;
  description: string;
};

export type ClusterPriceTier = {
  title: string;
  description: string;
  price: string;
  oldPrice?: string;
  unit?: string;
  featured?: boolean;
  badge?: string;
  includes?: string[];
  href: string;
  cta: string;
  moreHref?: string;
  moreCta?: string;
};

/** A short callout under the lead (e.g. the re-inspection deadline). */
export type ClusterNotice = {
  heading: string;
  body: string[];
};

/** "Polishing fixes this / doesn't fix this", side by side. */
export type ClusterFitCheck = {
  heading: string;
  fixesTitle: string;
  fixes: string[];
  notFixesTitle: string;
  notFixes: string[];
  note?: string;
};

/** "Osäker? Skicka en bild": opens the chat's photo step (SendPhotoButton). */
export type ClusterPhotoPrompt = {
  heading: string;
  body: string;
  /** Button text; SendPhotoButton's default when left out. */
  label?: string;
};

/** Official sources the page's rules come from, listed under the sections. */
export type ClusterSource = {
  label: string;
  href: string;
};

export type ClusterKind =
  | "service-polering"
  | "service-renovering"
  | "service-ppf"
  | "service-combo"
  | "location"
  | "faq"
  | "other";

export type ClusterDoc = {
  slug: string;
  kind: ClusterKind;
  title: string;
  description: string;
  h1: string;
  lead: string;
  locationName?: string;
  sections: ClusterSection[];
  faqs?: ClusterFaq[];
  images?: ClusterImage[];
  /** Same before/after CompareReveal as the homepage results section. */
  compareSlider?: boolean;
  /** Show price/proof CTAs under the lead (before media). */
  offerStrip?: ClusterOfferStrip;
  /** Short routers for price / upsell / compare intents. */
  intentLinks?: ClusterIntentLink[];
  priceTiers?: ClusterPriceTier[];
  notice?: ClusterNotice;
  fitCheck?: ClusterFitCheck;
  photoPrompt?: ClusterPhotoPrompt;
  sources?: ClusterSource[];
  related: ClusterRelated[];
  /** `YYYY-MM-DD` the page first went live. Falls back to the site-wide date. */
  publishedAt?: string;
  /** `YYYY-MM-DD` of the last real content change. Falls back to the site-wide date. */
  updatedAt?: string;
};
