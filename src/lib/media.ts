import malabarSaltImg from "@/assets/territory-malabar-salt.jpg";
import deccanCedarImg from "@/assets/territory-deccan-cedar.jpg";
import basaltRainImg from "@/assets/territory-basalt-rain.jpg";
import coorgNeroliImg from "@/assets/territory-coorg-neroli.jpg";
import kutchSiltImg from "@/assets/territory-kutch-silt.jpg";
import perfumerCraftImg from "@/assets/perfumer-craft.jpg";
import journalMonsoonImg from "@/assets/journal-monsoon.jpg";
import journalBasaltImg from "@/assets/journal-basalt.jpg";
import journalMacerationImg from "@/assets/journal-maceration.jpg";

export interface EditorialAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const EDITORIAL_ASSETS: Record<string, EditorialAsset> = {
  "malabar-salt": {
    src: malabarSaltImg,
    alt: "Malabar Salt extrait flacon resting on damp coastal slate and unbleached linen",
    width: 896,
    height: 1120,
  },
  "deccan-cedar": {
    src: deccanCedarImg,
    alt: "Deccan Cedar extrait bottle beside weathered cedar bark on matte travertine stone",
    width: 896,
    height: 1120,
  },
  "basalt-rain": {
    src: basaltRainImg,
    alt: "Basalt Rain glass bottle standing on wet volcanic basalt against pale limestone",
    width: 896,
    height: 1120,
  },
  "coorg-neroli": {
    src: coorgNeroliImg,
    alt: "Coorg Neroli bottle on handmade cotton paper next to a dried bitter-orange blossom twig",
    width: 896,
    height: 1120,
  },
  "kutch-silt": {
    src: kutchSiltImg,
    alt: "Kutch Silt extrait flacon on sun-baked matte clay and folded unbleached linen",
    width: 896,
    height: 1120,
  },
  "perfumer-craft": {
    src: perfumerCraftImg,
    alt: "Perfumer hands in thin cotton gloves pipetting botanical extrait beside an open elevation notebook",
    width: 1200,
    height: 800,
  },
  "journal-monsoon": {
    src: journalMonsoonImg,
    alt: "Archival herbarium specimen of pressed vetiver roots and coastal fennel on cream cotton paper",
    width: 1200,
    height: 800,
  },
  "journal-basalt": {
    src: journalBasaltImg,
    alt: "Volcanic basalt fragments, limestone powder, and dried orris root specimens on linen paper",
    width: 1200,
    height: 800,
  },
  "journal-maceration": {
    src: journalMacerationImg,
    alt: "Amber glass maceration bottles with brass calipers and pipettes on raw oak atelier shelving",
    width: 1200,
    height: 800,
  },
};

export function getEditorialAsset(key: string): EditorialAsset {
  return EDITORIAL_ASSETS[key] ?? EDITORIAL_ASSETS["deccan-cedar"]!;
}

function optimizedImageUrl(src: string, width: number): string {
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(src)) return src;
  if (/\/image\/upload\/[^/]*f_auto/.test(src)) return src;
  const safeWidth = Math.max(64, Math.min(2400, Math.round(width)));
  return src.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${safeWidth}/`);
}

export function getProductAsset({
  imageUrl,
  imageKey,
  alt,
  width = 1200,
}: {
  imageUrl?: string | null | undefined;
  imageKey: string;
  alt?: string | undefined;
  width?: number | undefined;
}): EditorialAsset {
  const fallback = getEditorialAsset(imageKey);
  if (imageUrl) {
    return { ...fallback, src: optimizedImageUrl(imageUrl, width), alt: alt ?? fallback.alt };
  }
  return alt ? { ...fallback, alt } : fallback;
}
