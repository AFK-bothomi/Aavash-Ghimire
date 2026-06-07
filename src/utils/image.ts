/**
 * Utilities for processing and formatting images in the Midnight Cafe ecosystem.
 */

export const DEFAULT_FOOD_IMAGE = "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=400";

/**
 * Automagically transforms common image sharing page URLs (like Google Drive viewing link, 
 * Dropbox, Imgur page link) into there embeddable or direct raw image URL representation.
 * 
 * @param url The raw pasted URL or preset URL
 */
export function getEmbeddableImageUrl(url: string | null | undefined): string {
  if (!url) return DEFAULT_FOOD_IMAGE;
  const trimmed = url.trim();
  if (!trimmed) return DEFAULT_FOOD_IMAGE;

  try {
    // 1. Google Drive Sharing Link
    // Format: https://drive.google.com/file/d/FILE_ID/view?usp=sharing or similar
    const gdRegex = /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/;
    const gdMatch = trimmed.match(gdRegex);
    if (gdMatch && gdMatch[1]) {
      return `https://drive.google.com/uc?export=view&id=${gdMatch[1]}`;
    }

    // Google Drive direct export links format
    const gdOpenRegex = /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/;
    const gdOpenMatch = trimmed.match(gdOpenRegex);
    if (gdOpenMatch && gdOpenMatch[1]) {
      return `https://drive.google.com/uc?export=view&id=${gdOpenMatch[1]}`;
    }

    // 2. Dropbox share link
    // Format: https://www.dropbox.com/s/something/image.jpg?dl=0
    if (trimmed.includes("dropbox.com")) {
      let cleanUrl = trimmed.replace(/\?dl=[01]/, "").replace(/&dl=[01]/, "");
      if (cleanUrl.includes("?")) {
        cleanUrl += "&raw=1";
      } else {
        cleanUrl += "?raw=1";
      }
      cleanUrl = cleanUrl.replace("www.dropbox.com", "dl.dropboxusercontent.com");
      return cleanUrl;
    }

    // 3. Imgur upload page links
    // Format: https://imgur.com/a/albumId or https://imgur.com/imageHash
    const imgurRegex = /imgur\.com\/([a-zA-Z0-9]+)$/;
    const imgurMatch = trimmed.match(imgurRegex);
    if (imgurMatch && imgurMatch[1]) {
      if (!trimmed.includes("imgur.com/a/") && !trimmed.includes("imgur.com/gallery/")) {
        return `https://i.imgur.com/${imgurMatch[1]}.jpg`;
      }
    }
  } catch (e) {
    console.error("Error transforming image URL:", url, e);
  }

  return trimmed;
}
