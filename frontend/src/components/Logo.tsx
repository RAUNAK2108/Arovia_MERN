import { useId } from 'react';

// Arovia mark: a medical cross (healthcare) with a single relay line
// reaching out to a connection node (connectivity/relay-between-people —
// the brand concept). Drawn in `currentColor` with no background of its
// own, so it drops into the existing `.brand-mark` badge container
// (sidebar/header/footer in src/index.css), which already supplies the
// colored circle/square background per context — exactly how the icon
// it replaces (lucide's HeartPulse) worked. Keep this in sync with
// public/favicon.svg, which is the same mark as a self-contained
// (non-currentColor) badge for use outside any styled container.
export function LogoMark({ size = 21 }: { size?: number }) {
  const titleId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-labelledby={titleId}
    >
      <title id={titleId}>Arovia</title>
      <rect x="10.4" y="3.8" width="3.2" height="13.4" rx="1.6" fill="currentColor" />
      <rect x="3.8" y="10.4" width="13.4" height="3.2" rx="1.6" fill="currentColor" />
      <line x1="15.3" y1="9" x2="18.6" y2="5.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="19.4" cy="4.7" r="1.9" fill="currentColor" />
    </svg>
  );
}

export default function Logo() {
  return (
    <div className="brand">
      <div className="brand-mark"><LogoMark /></div>
      <div><strong>Arovia</strong><span>Connected healthcare. Reaching everyone.</span></div>
    </div>
  );
}
