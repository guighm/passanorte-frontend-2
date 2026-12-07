import { NextResponse, type NextRequest } from "next/server";
// Session is browser-only. This proxy migrates URLs and clears legacy cookies.
export function proxy(request: NextRequest) {
  const old = request.nextUrl.pathname;
  let path = old
    .replace(/^\/admin\/attractions(?=\/|$)/, "/admin/pontos")
    .replace(/^\/admin\/events(?=\/|$)/, "/admin/eventos")
    .replace(/^\/admin\/tours(?=\/|$)/, "/admin/rotas")
    .replace(/^\/admin\/employees(?=\/|$)/, "/admin/usuarios");
  if (path !== old)
    path = path
      .replace(/\/new$/, path.startsWith("/admin/rotas") ? "/nova" : "/novo")
      .replace(/\/edit$/, "");
  const url = request.nextUrl.clone();
  url.pathname = path;
  const response =
    path !== old ? NextResponse.redirect(url, 307) : NextResponse.next();
  for (const name of ["passanorte.session", "passanorte.refresh"]) {
    if (request.cookies.has(name)) response.cookies.delete(name);
  }
  return response;
}
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|logo.svg).*)"],
};
