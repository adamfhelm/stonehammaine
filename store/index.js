export const state = () => ({});

export const mutations = {};

//export const actions = {};
export const actions = {
  async nuxtClientInit({ commit, dispatch }) {
    console.log("Root nuxtClientInit called");
    await dispatch("authentication/nuxtClientInit");
    console.log("Dispatched authentication/nuxtClientInit");
  },
};
