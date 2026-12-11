export default function({ store, redirect }) {
  if (!store.state.authentication.username) {
    return redirect("/authentication");
  }
}
