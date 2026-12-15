export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs leading-snug text-slate-400 ${className}`}>
      Ratings are based on borrowings listed in public databases. They aren&apos;t legal judgments, and there may be
      samples nobody has documented yet.
    </p>
  );
}
