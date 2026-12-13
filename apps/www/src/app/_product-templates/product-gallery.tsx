"use client";

import Image from "next/image";
import { type ReactNode, useState } from "react";
import { imageAlt } from "@/lib/image-alt";

type ProductGalleryProps = {
  name: string;
  imageUrls: string[];
  /** Size and shape of the main photo, per template. */
  mainClassName: string;
  /** Layout of the thumbnail row, per template. */
  thumbsClassName: string;
  /** Size of one thumbnail. Default: 96px high, full row height from lg. */
  thumbClassName?: string;
  /** Badges shown on top of the main photo. */
  overlay?: ReactNode;
};

/** Main photo with a thumbnail row. Clicking a thumbnail shows it as the main photo. */
export function ProductGallery({
  name,
  imageUrls,
  mainClassName,
  thumbsClassName,
  thumbClassName = "h-24 lg:h-full",
  overlay,
}: ProductGalleryProps) {
  const [active, setActive] = useState(0);
  const current = imageUrls[active] ?? imageUrls[0];

  return (
    <div className="flex flex-col gap-3">
      <div
        className={`relative overflow-hidden rounded-[8px] bg-[#f4ece8] shadow-[0_2px_4px_-2px_rgba(0,0,0,0.1),0_4px_6px_-1px_rgba(0,0,0,0.1)] ${mainClassName}`}
      >
        {current ? (
          <Image
            src={current}
            alt={imageAlt(current, name)}
            fill
            sizes="(min-width: 1024px) 576px, 100vw"
            unoptimized
            priority
            className="object-cover"
          />
        ) : null}
        {overlay}
      </div>

      {imageUrls.length > 1 ? (
        <div className={thumbsClassName}>
          {imageUrls.map((url, index) => (
            <button
              key={url}
              type="button"
              aria-label={`Fotografie ${index + 1} z ${imageUrls.length}`}
              aria-pressed={index === active}
              onClick={() => setActive(index)}
              className={`relative overflow-hidden rounded-[8px] bg-[#f4ece8] ${thumbClassName} ${
                index === active ? "ring-2 ring-[#1e3f35]" : ""
              }`}
            >
              <Image
                src={url}
                alt=""
                fill
                sizes="140px"
                unoptimized
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
