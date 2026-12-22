import logo from '@/assets/logo-artha.png'

// The Artha logo of the website (Company-Profile-Artha public/assets/logos/artha.png, trimmed to
// 763 × 271), with a "CMS" tag so the admin is not mistaken for the public site.
export function BrandLogo() {
  return (
    <>
      <img src={logo} width={763} height={271} alt="Artha" className="brand-logo" />
      <span className="brand-tag">CMS</span>
    </>
  )
}
