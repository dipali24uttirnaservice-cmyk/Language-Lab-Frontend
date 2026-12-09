"use client";

import { useEffect, useState } from "react";
import { publicInstituteApi } from "@/services/institute/publicInstituteApi";
import { resolveMediaUrl } from "@/utils/media";

// Loads the featured institute (including its local-DB landing_page settings)
// from the public institute list endpoint without firing a nonexistent
// /subdomain/:subdomain request.
export function useFeaturedInstitute() {
  const [institute, setInstitute] = useState(null);

  useEffect(() => {
    publicInstituteApi
      .getPublicList()
      .then((res) => {
        const list = res?.data?.data ?? [];
        setInstitute(list[0] ?? null);
      })
      .catch(() => setInstitute(null));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !institute) return;
    const customLogo = institute?.landing_page?.logo_url
      ? resolveMediaUrl(institute.landing_page.logo_url)
      : "";
    const iconHref = customLogo || institute.logo;
    if (!iconHref) return;

    let iconLink = document.querySelector("link[rel~='icon']");
    if (!iconLink) {
      iconLink = document.createElement("link");
      iconLink.rel = "icon";
      document.head.appendChild(iconLink);
    }
    iconLink.href = iconHref;
  }, [institute]);

  return institute;
}
