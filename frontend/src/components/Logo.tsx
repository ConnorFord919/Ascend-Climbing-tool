// The app's logo everywhere it appears: to change it, replace this file or its path.
import logoSrc from "../assets/logo.webp";

// Give it a height; the width follows from the image.
function Logo({ className }: { className: string }) {
  return <img src={logoSrc} alt="Ascend" className={`w-auto max-w-full object-contain ${className}`} />;
}

export default Logo;
