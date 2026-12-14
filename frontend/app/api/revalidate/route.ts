import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

// Called by the browser after every successful write (see purgePublicPageCache in
// lib/api/api.ts). A Route Handler rather than a Server Action on purpose: revalidatePath in a
// Server Action also re-renders the page the caller is on, which for an autosaving editor would
// mean a full server render after every keystroke batch. Here it only marks the cache stale, and
// pages are re-rendered when someone next visits them.
export async function POST() {
  // Only signed-in users can change anything, so an anonymous call has nothing to purge, and
  // refusing it keeps this from being a free way to bust the cache.
  const cookieStore = await cookies();
  if (!cookieStore.has("flashit_token")) {
    return new Response(null, { status: 401 });
  }

  // One write can show up on several pages (a topo is listed on its own page, its crag's page and
  // its author's profile) and writes are rare next to reads, so dropping every cached page is
  // simpler and safer than mapping each backend endpoint to the pages it affects.
  revalidatePath("/[locale]", "layout");
  return new Response(null, { status: 204 });
}
