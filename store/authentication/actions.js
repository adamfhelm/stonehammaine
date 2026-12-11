import Cookies from "js-cookie";

export default {
        nuxtClientInit({ commit }) {
          if (process.client) {
            const token = Cookies.get("authToken");
            if (token) {
              try {
                const auth = JSON.parse(token);
                commit("SET_AUTH", auth);
              } catch (e) {
                console.error("Error parsing token from cookie:", e);
              }
            }
          }
        },
      
        async POST_LOGIN({ commit }, data) {
          try {
            const response = await this.$axios.post("/api/login", data);
            // Including loginId in the authentication data stored in cookies and state
            const authData = {
              username: response.data.username,
              token: response.data.token,
              roles: response.data.roles,
              loginId: response.data.loginId, // Assume this is returned by your API
              profilesRemaining: response.data.profilesRemaining,
            };
            commit("SET_AUTH", authData);
      
            if (process.client) {
              Cookies.set("authToken", JSON.stringify(authData), { expires: 7 }); // Setting cookie with a 7 days expiration
            }
            return response;
          } catch (error) {
            console.error("Error in POST_LOGIN action:", error);
            throw error;
          }
        },
      
        async CREATE_LOGIN({ commit }, data) {
          try {
            const response = await this.$axios.post("/api/login/new/mail", data);
            const authData = {
              username: response.data.username,
              token: response.data.token,
              roles: response.data.roles || [], // Ensure roles is always an array
              loginId: response.data.loginId,
            };
            commit("SET_AUTH", authData);
            return response;
          } catch (error) {
            console.error("Error in CREATE_LOGIN action:", error);
            throw error;
          }
        },
      
        async UNSET_AUTH({ commit }) {
          commit("UNSET_AUTH");
          if (process.client) {
            Cookies.remove("authToken"); // Removed domain specific setting for broader applicability
          }
        },
      
        POST_CONFIRM_LOGIN({ commit }, data) {
          return this.$axios.post("/api/login/confirm", data);
        },
      
        POST_RESET_PASSWORD({ commit }, data) {
          return this.$axios.post("/api/login/resetPassword", data);
        },
      
        async POST_FORGOT_PASSWORD({ commit }, data) {
          try {
            const response = await this.$axios.post("/api/login/forgot", data);
            // Handle response or commit a mutation if necessary
            return response;
          } catch (error) {
            console.error("Error in POST_FORGOT_PASSWORD action:", error);
            throw error;
          }
        },
        // get all the profiles to be managed by the userid
        async GET_CREATORS_BY_USERID({ commit, state }) {
          try {
            const loginId = state.loginId;
      
            if (!loginId) {
              throw new Error("Login ID is not available in the state.");
            }
      
            const response = await this.$axios.get("/api/creators/get-profiles-byuserid", {
              params: { login: loginId }
            });
      
            commit("SET_PROFILES", response.data.data.creators);
      
            return response;
          } catch (error) {
            if (error.response && error.response.status === 404 && error.response.data.status === "not_found") {
              console.log(error.response.data.message); // Log the message if creators are not found
              commit("SET_PROFILES", []); // Clear the profiles if none are found
              return { status: "not_found", message: error.response.data.message };
            }
            console.error("Error in GET_CREATORS_BY_USERID action:", error);
            throw error;
          }
        }
        
        
        
}