// secureCookies.js
export default function(context) {
  const { isServer, app } = context;
  const isProduction = process.env.NODE_ENV === "production";
  const isSecure =
    isServer &&
    isProduction &&
    (context.req.secure ||
      context.req.headers["x-forwarded-proto"] === "https");

  app.$cookies.set("example", "test", {
    path: "/",
    httpOnly: true,
    secure: isSecure,
    sameSite: isSecure ? "None" : "Lax",
  });
}
