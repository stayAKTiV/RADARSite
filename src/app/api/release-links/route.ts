import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getClientAddress, isSameOriginMutation, rateLimit } from "@/lib/request-security";
import { getSessionCookieName, isSessionValid } from "@/lib/studio-server";
import { getReleaseLink, listReleaseLinks, scrapeReleaseSource, upsertReleaseLink, slugify, type ReleaseLink, type ReleasePlatform } from "@/lib/release-links";
import { normalizeAccentColor, resolveAccentOnSave } from "@/lib/artwork-palette";
import { extractBackgroundColorServerSide } from "@/lib/artwork-color-server";
export const dynamic = "force-dynamic";
function json(data: unknown, init?: ResponseInit) { const response = NextResponse.json(data, init); response.headers.set("Cache-Control", "no-store, max-age=0"); response.headers.set("X-Content-Type-Options", "nosniff"); return response; }
function auth(request: NextRequest) { return isSessionValid(request.cookies.get(getSessionCookieName())?.value) ? null : json({ error: "Admin authentication required" }, { status: 401 }); }
function text(value: unknown, max=500) { return typeof value === "string" ? value.trim().slice(0,max) : ""; }
function url(value: unknown, field: string, required=false) { const raw=text(value,2000); if(!raw&&!required)return ""; try { const parsed=new URL(raw); if(!["http:","https:"].includes(parsed.protocol)||["localhost","127.0.0.1","0.0.0.0"].includes(parsed.hostname))throw Error(); return parsed.toString(); } catch { throw Error(field+" must be a public HTTP(S) URL."); } }
function platforms(value: unknown): ReleasePlatform[] { if(!Array.isArray(value))throw Error("Platform links must be a list."); const seen=new Set<string>(); return value.slice(0,40).map(entry=>{const item=entry as Record<string,unknown>;const name=text(item.name,80);if(!name)throw Error("Every platform link needs a name.");if(seen.has(name.toLowerCase()))throw Error("Platform names must be unique.");seen.add(name.toLowerCase());return {name,href:url(item.href,"Platform URL",true),tone:text(item.tone,60)||"custom",...(item.verification==="source"||item.verification==="metadata"?{verification:item.verification}:{}),...(item.kind==="presave"||item.kind==="stream"?{kind:item.kind}:{})};});}
export async function GET(request: NextRequest) { const limited=rateLimit(request,"release-links-read",60);if(!limited.allowed)return json({error:"Too many requests"},{status:429});const denied=auth(request);if(denied)return denied;try{return json({releases:await listReleaseLinks()});}catch(error){return json({error:error instanceof Error?error.message:"Unable to load release links"},{status:503});}}
export async function POST(request: NextRequest) {
 if(!isSameOriginMutation(request))return json({error:"Cross-origin mutation rejected"},{status:403});
 const limited=rateLimit(request,"release-links-write:"+getClientAddress(request),30);if(!limited.allowed)return json({error:"Too many requests"},{status:429});
 const denied=auth(request);if(denied)return denied;
 const body=await request.json().catch(()=>null) as {action?:unknown;sourceUrl?:unknown;release?:Record<string,unknown>}|null;if(!body)return json({error:"JSON body required"},{status:400});
 try {
  if(body.action==="scrape")return json({release:await scrapeReleaseSource(url(body.sourceUrl,"Source URL",true))});
  if(body.action==="save"&&body.release){const x=body.release;const title=text(x.title,240),artist=text(x.artist,240),releaseDate=text(x.releaseDate,10);if(!title||!artist)return json({error:"Release title and artist are required."},{status:400});if(!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)||Number.isNaN(Date.parse(releaseDate)))return json({error:"Release date must use YYYY-MM-DD."},{status:400});
   const release:ReleaseLink={id:text(x.id,160)||"release-"+slugify(title),slug:slugify(text(x.slug,160)||title),title,artist,releaseDate,coverImage:url(x.coverImage,"Cover artwork URL"),sourceUrl:url(x.sourceUrl,"Source URL"),sourceTitle:text(x.sourceTitle,300)||artist+" — "+title,platformLinks:platforms(x.platformLinks||[]),status:x.status==="draft"?"draft":"published",updatedAt:new Date().toISOString(),description:text(x.description,5000),featuredArtists:Array.isArray(x.featuredArtists)?x.featuredArtists.slice(0,20).map(v=>text(v,160)).filter(Boolean):[],panelBackground:url(x.panelBackground,"Panel background URL"),...(text(x.artistKey,160)?{artistKey:text(x.artistKey,160)}:{}),...(text(x.detectedBy,500)?{detectedBy:text(x.detectedBy,500)}:{})};
   // Artwork colour: persist the editor colour (previously dropped here,
   // wiping every save to ""). Manual wins; else derive server-side when
   // artwork changed / none stored. Failed extraction preserves stored.
   const requestedAccent=normalizeAccentColor(x.accentColor);
   const requestedSource=x.accentSource==="manual"?"manual":"auto";
   let stored:ReleaseLink|null=null;
   try{stored=await getReleaseLink(release.slug);}catch{stored=null;}
   const artworkChanged=Boolean(release.coverImage)&&release.coverImage!==(stored?.coverImage||"");
   const needsExtraction=requestedSource!=="manual"&&(!requestedAccent||artworkChanged);
   const extracted=needsExtraction&&release.coverImage?await extractBackgroundColorServerSide(release.coverImage):"";
   const manualColor=requestedSource==="manual"?requestedAccent:"";
   const resolvedAccent=resolveAccentOnSave({manualColor,extractedColor:extracted,storedColor:stored?.accentColor||"",artworkChanged});
   release.accentColor=resolvedAccent;
   release.accentSource=manualColor?"manual":(stored?.accentSource==="manual"&&!artworkChanged?"manual":"auto");
   if(release.accentSource==="manual"&&!manualColor){release.accentColor=normalizeAccentColor(stored?.accentColor||"")||resolvedAccent;}
   const saved=await upsertReleaseLink(release);
   try{revalidatePath("/"+saved.slug);}catch{/* no cache in build/test */}
   return json({saved:true,release:saved});
  }
  return json({error:"Use action scrape or save"},{status:400});
 }catch(error){return json({error:error instanceof Error?error.message:"Release-link operation failed"},{status:400});}
}
export async function HEAD(request:NextRequest){const slug=text(request.nextUrl.searchParams.get("slug"),160);return slug?json({exists:Boolean(await getReleaseLink(slug))}):json({ok:true});}
