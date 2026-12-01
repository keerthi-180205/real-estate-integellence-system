export default function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden>
      <rect width="36" height="36" rx="9" fill="#172b4d" />
      <rect x="9" y="20" width="4" height="7" rx="1" fill="#ffffff" opacity="0.65" />
      <rect x="16" y="15" width="4" height="12" rx="1" fill="#ffffff" />
      <rect x="23" y="9" width="4" height="18" rx="1" fill="#c6a15b" />
    </svg>
  );
}
