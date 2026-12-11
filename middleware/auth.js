import cookieparser from "cookieparser";

export default function({ store, req }) {
  // Only run on server-side and if req (request object) is defined
  if (process.server && req) {
    const parsedCookies = cookieparser.parse(req.headers.cookie || "");
    try {
      const authToken = parsedCookies.authToken;
      if (authToken) {
        const auth = JSON.parse(authToken);
        store.commit("authentication/SET_AUTH", auth);
      }
    } catch (e) {
      console.error("Error parsing token from cookie:", e);
    }
  }
}
