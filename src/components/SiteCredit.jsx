import { LuGlobe } from 'react-icons/lu';

/** Credit badge for the top bar, linking to the portfolio site. */
export function SiteCredit() {
  return (
    <a
      className="credit-badge hidden md:inline-flex"
      href="https://nuwan.dev"
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Designed and built by Nuwan: nuwan.dev (opens in a new tab)"
      data-tip="Designed & built by nuwan.dev"
      data-noread
    >
      <span className="credit-badge-icon">
        <LuGlobe aria-hidden="true" />
      </span>
      <span className="credit-badge-text">
        designed &amp; built by
        <b>nuwan.dev</b>
      </span>
    </a>
  );
}
