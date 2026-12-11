// // plugins/nuxtClientInit.js
export default async ({ store }) => {
  await store.dispatch("authentication/nuxtClientInit");
};
