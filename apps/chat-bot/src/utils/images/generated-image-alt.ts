export function getGeneratedImageAlt(alt: string | null | undefined, fallback: string) {
  return alt?.trim().slice(0, 200) || fallback;
}
