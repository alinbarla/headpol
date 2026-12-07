"use client";

/**
 * "Skicka en bild" button for any page: opens the chat on the photo step
 * (the widget listens for `spc:open` with `detail.view === "photo"`).
 * Sending a photo is never required; the picture goes to Teo, not to Lumi.
 */
export function SendPhotoButton({
  label = "Skicka en bild i chatten",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new CustomEvent("spc:open", { detail: { view: "photo" } }))}
    >
      {label}
    </button>
  );
}
