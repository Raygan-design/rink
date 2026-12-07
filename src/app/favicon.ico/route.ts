import { NextResponse, type NextRequest } from "next/server";

/** Old browsers, Slack and feed readers still ask for /favicon.ico: send them to the PNG icon. */
export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL("/apple-icon", req.url), 308);
}
