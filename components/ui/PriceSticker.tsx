type PriceStickerProps = {
  /** Short true label above the price, e.g. "Fast pris". Never a former price. */
  label: string;
  price: string;
  unit: string;
};

export function PriceSticker({ label, price, unit }: PriceStickerProps) {
  return (
    <p className="price-sticker" aria-label={`${label}: ${price}/${unit}`}>
      <span className="price-sticker-old">{label}</span>
      <span className="price-sticker-now">
        {price}
        <span>/{unit}</span>
      </span>
    </p>
  );
}
