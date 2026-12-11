export default function({ store, redirect }) {
  // Assuming your store correctly updates the authentication state with roles
  if (!store.state.authentication.roles.includes("Admin") && !store.state.authentication.roles.includes("default")) {
    // Redirect to home page or a "not authorized" page if user is not an Admin
    return redirect("/not-authorized");
  }
}
