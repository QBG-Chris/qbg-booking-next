/** Covers the texts and photos that clients agree to on this site. */
export function PrivacyLink() {
  return (
    <a
      href="https://quantumbeautygroup.com/privacy-policy"
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-2 hover:text-foreground"
    >
      Privacy policy<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
