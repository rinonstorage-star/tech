import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PATHS = ["/", "/login"];
const PROTECTED_PREFIXES = [
    "/ph",
    "/kp",
    "/sales-order",
    "/faktur",
    "/sertifikat",
    "/pricelist",
    "/customer",
    "/dokumen",
];

function isPublicPath(pathname: string): boolean {
    return PUBLIC_PATHS.includes(pathname);
}

function isProtectedPath(pathname: string): boolean {
    return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    if (pathname.startsWith("/_next") || pathname.startsWith("/api") || pathname.startsWith("/favicon")) {
        return NextResponse.next();
    }

    const sessionCookie = request.cookies.get("tech_session")?.value;
    const isLoggedIn = Boolean(sessionCookie);

    if (isProtectedPath(pathname) && !isLoggedIn) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
    }

    if (pathname === "/login" && isLoggedIn) {
        return NextResponse.redirect(new URL("/", request.url));
    }

    if (isPublicPath(pathname) || isProtectedPath(pathname)) {
        return NextResponse.next();
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
