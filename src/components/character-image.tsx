"use client";

import type { ImageProps } from "next/image";
import Image from "next/image";
import { useState } from "react";

import { BLUR_DATA_URL } from "~/lib";

const placeholder = "/assets/placeholder.webp";

export function CharacterImage({ alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      src={failed ? placeholder : props.src}
      onError={() => setFailed(true)}
      referrerPolicy="no-referrer"
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
    />
  );
}
