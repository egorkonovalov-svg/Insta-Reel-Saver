const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

export interface Reel {
  id: string;
  user_id: string;
  url: string | null;
  title: string;
  summary: string;
  transcript: string;
  tips: string[];
  tags: string[];
  thumbnail_url: string | null;
  actionability_score: number;
  created_at: string;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

export async function processReelUrl(url: string, userId: string): Promise<Reel> {
  const res = await fetch(`${API_URL}/reels/process/url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, user_id: userId }),
  });
  return handleResponse<Reel>(res);
}

export async function processReelFile(
  fileUri: string,
  fileName: string,
  mimeType: string,
  userId: string
): Promise<Reel> {
  const formData = new FormData();
  formData.append("video", { uri: fileUri, name: fileName, type: mimeType } as any);
  formData.append("user_id", userId);

  const res = await fetch(`${API_URL}/reels/process`, {
    method: "POST",
    body: formData,
  });
  return handleResponse<Reel>(res);
}

export async function getReels(userId: string): Promise<Reel[]> {
  const res = await fetch(`${API_URL}/reels?user_id=${encodeURIComponent(userId)}`);
  return handleResponse<Reel[]>(res);
}

export async function updateReel(
  id: string,
  data: { title?: string; tags?: string[] }
): Promise<Reel> {
  const res = await fetch(`${API_URL}/reels/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return handleResponse<Reel>(res);
}

export async function deleteReel(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/reels/${id}`, { method: "DELETE" });
  await handleResponse<unknown>(res);
}
