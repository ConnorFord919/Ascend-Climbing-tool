// Mirrors backend/Dtos/Photos.

export interface Photo {
  id: number;
  // Signed links that expire. Pass them through mediaUrl before use.
  url: string;
  thumbnailUrl: string;
  width: number;
  height: number;
}
