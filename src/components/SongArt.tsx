import { artDataUri, initials as toInitials } from "@/lib/art";

/** Generated cover tile for a song (no real artwork is used). */
export function SongArt({
  id,
  title,
  size = 48,
  className = "",
  round = false,
  showInitials = true,
}: {
  id: string;
  title: string;
  size?: number;
  className?: string;
  round?: boolean;
  showInitials?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI, nothing to optimise
    <img
      src={artDataUri(id, { initials: showInitials ? toInitials(title) : undefined })}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={`shrink-0 object-cover shadow-[0_8px_24px_rgba(0,0,0,0.5)] ${round ? "rounded-full" : "rounded-md"} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
