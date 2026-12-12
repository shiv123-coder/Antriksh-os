const encodeSvg = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const OFFLINE_SAR_PREVIEW = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="#181c24"/>
  <g stroke="#394150" stroke-width="1" opacity="0.6">
    <path d="M0 96 L400 72 M0 208 L400 184 M0 312 L400 292 M110 0 L132 400 M264 0 L248 400"/>
  </g>
  <path d="M0 248 Q120 204 220 232 T400 198 L400 250 Q280 282 180 258 T0 296 Z" fill="#0f1218"/>
  <rect x="148" y="108" width="96" height="72" rx="2" fill="#4b5563" opacity="0.55"/>
  <rect x="268" y="128" width="68" height="48" rx="2" fill="#6b7280" opacity="0.45"/>
</svg>`);

export const OFFLINE_OPTICAL_CLOUDY_PREVIEW = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="#3a5244"/>
  <path d="M0 248 Q120 204 220 232 T400 198 L400 250 Q280 282 180 258 T0 296 Z" fill="#2c4458"/>
  <rect x="148" y="108" width="96" height="72" rx="2" fill="#5e6b58"/>
  <g fill="#f3f5f8" opacity="0.88">
    <circle cx="140" cy="150" r="78"/>
    <circle cx="218" cy="136" r="88"/>
    <circle cx="282" cy="184" r="72"/>
    <circle cx="176" cy="212" r="76"/>
  </g>
</svg>`);

export const OFFLINE_CLOUD_FREE_PREVIEW = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="#3b5e46"/>
  <rect x="32" y="32" width="108" height="84" fill="#4f7951"/>
  <rect x="152" y="36" width="112" height="76" fill="#688d59"/>
  <rect x="276" y="40" width="92" height="84" fill="#456b49"/>
  <rect x="44" y="132" width="96" height="68" fill="#77965d"/>
  <rect x="152" y="124" width="104" height="72" fill="#8b9588"/>
  <rect x="268" y="136" width="96" height="64" fill="#577d52"/>
  <path d="M0 248 Q120 204 220 232 T400 198 L400 250 Q280 282 180 258 T0 296 Z" fill="#24537a"/>
  <rect x="48" y="308" width="144" height="64" fill="#4c744c"/>
  <rect x="212" y="296" width="152" height="76" fill="#638756"/>
</svg>`);

