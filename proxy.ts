import { NextRequest, NextResponse } from "next/server";

// Give the dedicated Foundry hostname a storefront-first root without
// changing the primary remradar.com homepage.
export function proxy(request: NextRequest) {
  const hostname = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (hostname === "foundry.remradar.com" && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/foundry";
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
