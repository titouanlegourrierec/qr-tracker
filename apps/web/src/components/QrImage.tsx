import { useEffect, useState } from "react";

import { qrSvg } from "../lib/qr.js";

/** The QR code of `value`, drawn on white so it stays scannable in dark mode too. */
export function QrImage({
  value,
  alt,
  className,
}: {
  value: string;
  alt: string;
  className: string;
}) {
  const [rendered, setRendered] = useState<{ value: string; markup: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    qrSvg(value).then(
      (markup) => {
        if (!cancelled) setRendered({ value, markup });
      },
      () => {
        // Nothing to show; the download buttons report their own failures.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [value]);

  if (rendered?.value !== value) {
    return <span className={`${className} qr-placeholder`} aria-hidden="true" />;
  }
  return (
    <img
      className={className}
      src={`data:image/svg+xml;utf8,${encodeURIComponent(rendered.markup)}`}
      alt={alt}
    />
  );
}
