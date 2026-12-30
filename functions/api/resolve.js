// Resolve known provider redirects without proxying media.
export async function onRequestGet({request}) {
  const input = new URL(request.url).searchParams.get("url") || "";
  let url;
  try { url = new URL(input); } catch { return Response.json({error:"Invalid URL"},{status:400}); }
  const shortLink = url.hostname === "jmp2.uk" && !url.search &&
    /^\/(?:stvp-[A-Za-z0-9]+|(?:plu|rok)-[a-f0-9]{24,64}\.m3u8)$/.test(url.pathname);
  const plexLink = url.hostname === "epg.provider.plex.tv" &&
    /^\/library\/parts\/[A-Za-z0-9-]+\/?$/.test(url.pathname);
  if (url.protocol !== "https:" || url.port || url.username || url.password ||
      url.hash || (!shortLink && !plexLink)) {
    return Response.json({error:"Unsupported link"},{status:400});
  }
  try {
    const response = await fetch(url.href,{redirect:"manual"});
    const location = response.headers.get("Location");
    if (response.status < 300 || response.status >= 400 || !location)
      throw Error("No redirect");
    const target = new URL(location,url);
    if (target.protocol !== "https:" || target.username || target.password)
      throw Error("Unsupported destination");
    return Response.json({url:target.href},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({error:"Could not resolve stream"},{status:502});
  }
}
