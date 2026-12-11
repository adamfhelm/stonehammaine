import Cookies from "js-cookie";

export default {
  // get number of filter count matches
  async fetchCurrentCreatorFilterMatches({ commit }, filters) {
    try {
      let queryParams = new URLSearchParams();
      // Append filter parameters
      for (const key in filters) {
        if (filters.hasOwnProperty(key) && filters[key]) {
          queryParams.append(
            key,
            Array.isArray(filters[key]) ? filters[key].join(",") : filters[key]
          );
        }
      }

      // Note: No need to append pagination parameters for fetching counts
      console.log("Query params for count", queryParams.toString());

      // Construct the URL for the count endpoint
      const url = `/api/accordion-search/count?${queryParams.toString()}`;

      // Make the Axios call to the count endpoint
      const response = await this.$axios.get(url);
      // Commit the response data (the count) to the Vuex store
      // The response structure should match how your backend sends this count
      // Assuming the count is directly in `response.data.data`
      commit("SET_CURRENT_CREATOR_FILTER_MATCHES", response.data.data);
    } catch (error) {
      console.error("Error fetching current creator filter matches:", error);
    }
  },
  async fetchCreatorsByAccordionFilters(
    { commit },
    filters,
    { page = 1, limit = 50 } = {}
  ) {
    try {
      let queryParams = new URLSearchParams();
      // Append filter parameters
      for (const key in filters) {
        if (filters.hasOwnProperty(key) && filters[key]) {
          queryParams.append(
            key,
            Array.isArray(filters[key]) ? filters[key].join(",") : filters[key]
          );
        }
      }

      // Append pagination parameters
      queryParams.append("page", page.toString());
      queryParams.append("limit", limit.toString());

      console.log("queryParams", queryParams.toString());

      // Construct the full URL with query parameters
      const url = `/api/accordion-search?${queryParams.toString()}`;

      // Make the Axios call
      const response = await this.$axios.get(url);
      // Commit the response data to the Vuex store
      commit(
        "SET_ACCORDION_FILTERED_CREATORS",
        response.data.data.ethnicityResults
      );
    } catch (error) {
      console.error("Error fetching accordion filtered creators:", error);
    }
  },

  // used for spinners and load states

  setLoading({ commit }, isLoading) {
    commit("SET_LOADING", isLoading);
  },

  async fetchCreators({ commit, state }, { page = 1, limit = 50 } = {}) {
    // commit("SET_LOADING", true);
    try {
      // Directly use state.creators.searchCriteria instead of searchQuery parameter
      const searchCriteria = state.searchCriteria;

      const response = await this.$axios.get("/api/creators", {
        params: { page, limit, searchQuery: searchCriteria },
      });
      console.log("response", response.data.data);
      commit("APPEND_CREATORS", response.data.data.creators);
      commit("SET_LOADING", false);
      if (response.data.data.creators.length < limit) {
        commit("SET_ALL_CREATORS_LOADED", true);
      }
    } catch (error) {
      console.error("Error fetching creators:", error);
      commit("SET_LOADING", false);
    }
  },

  //search bar search from home
  async searchCombinedCreators({ commit, state }) {
    commit("SET_LOADING", true);
    const query = state.searchCriteria;
    try {
      const response = await this.$axios.get("/api/search-combined", {
        params: { query },
      });
      console.log("response", response);
      const {
        googleResults,
        bioResults,
        locationResults,
        creatorResults,
      } = response.data.data;
      commit("SET_COMBINED_CREATORS", {
        googleResults,
        bioResults,
        locationResults,
        creatorResults,
      });
      commit("SET_LOADING", false);
      // if the combined result is empty commit the mutation to set the searchResultsEmpty: false state to true for displaying
      // messages to end users that their search returned no results fromt the search bar in the search-results.vue.
      const isEmpty =
        !googleResults.length && !bioResults.length && !locationResults.length;
      commit("SET_SEARCH_RESULTS_EMPTY", isEmpty);
    } catch (error) {
      console.error("Error searching for combined creators:", error);
      commit("SET_LOADING", false);
    }
  },

  // search to determine if URL already exists in the database:

  async searchForExistingURL({ commit }, url) {
    try {
      const response = await this.$axios.get("/api/creators/url", {
        params: { url }, // Make sure this matches the expected parameter in your Express backend
      });
      // Check if the response has data
      if (
        response &&
        response.data &&
        response.data.data &&
        response.data.data.creator
      ) {
        // If there's a creator object, the URL exists
        //console.log("searching for url", response.data.data.creator);
        commit("SET_URL_FLAG", true);
        return { exists: true, data: response.data.data.creator }; // Returning the creator data
      } else {
        // If the response data's creator isn't set, the URL does not exist
        commit("SET_URL_FLAG", false);
        return { exists: false }; // Indicating the creator does not exist
      }
    } catch (error) {
      // Handle error response for 404 status
      if (error.response && error.response.status === 404) {
        commit("SET_URL_FLAG", false);
        return { exists: false, error: "Creator not found" }; // Indicating the creator does not exist along with error message
      } else {
        // Handle other potential errors, possibly setting an error state or logging
        console.error("Error searching for creator by URL:", error);
        // Consider whether you want to indicate an error occurred in the return value
        return {
          exists: false,
          error: "An error occurred while searching for the creator",
        };
      }
    }
  },

// delete creator by id:
async deleteCreatorById({ commit, rootGetters, rootState }, { ID, DMLMode, Role, login }) {
  try {
    const loginId = rootGetters["authentication/loginId"];
    console.log("deleting", { ID, DMLMode, Role, loginId, login });

    const response = await this.$axios.delete("/api/creators/id", {
      params: { ID, DMLMode, Role, loginId, login },
    });

    console.log("Creator successfully deleted:", response.data.message);

    if (DMLMode === 'delete' && Role.includes('default')) {
      // Commit the incremented profilesRemaining mutation within the context of the 'authentication' module
      await commit("authentication/SET_PROFILES_REMAINING", response.data.user.profilesRemaining, { root: true });
    }

    // on the add new creator display
    commit("REMOVE_SCRAPED_CREATOR", ID);
    // on the main search results view.
    commit("REMOVE_CREATOR_FROM_COMBINED_RESULTS", ID);
    // Commit the success flag true upon successful deletion
    commit("SET_DELETION_FLAG", true);
    // Set DMLMode state to 'deleted'
    commit("SET_DML_MODE", 'deleted');
  } catch (error) {
    if (
      error.response &&
      (error.response.status === 404 || error.response.status === 500)
    ) {
      console.warn("Error occurred:", error.response.data.message);
    } else {
      console.error("Error deleting creator by URL:", error);
    }
    // Commit the success flag false upon failure
    commit("SET_DELETION_FLAG", false);
  }
},


  // clear all search results
  clearSearchbarResults({ commit }) {
    commit("CLEAR_SEARCHBAR_RESULTS");
  },

  async fetchCreatorById({ commit }, creatorID) {
    try {
      const response = await this.$axios.get(`/api/creators/${creatorID}`);
      console.log("respose from fetchCreatorById", response);
      commit("SET_CURRENT_CREATOR", response.data.data.creator);
    } catch (error) {
      console.error("Error fetching creator by ID:", error);
    }
  },

  async updateCreator({ commit }, { creatorId, updateData }) {
    try {
      // Construct the endpoint URL
      const endpoint = `/api/creators/id?id=${encodeURIComponent(creatorId)}`;
      // Await the PUT request response
      const response = await this.$axios.put(endpoint, updateData);

      // Log the response for debugging
      console.log("Response from updateCreator", response);

      // Optionally, commit a mutation if you need to update the state
      // For example, update the currentCreator with the newly updated data
      // Ensure your backend sends back the updated creator object as expected
      commit("SET_CURRENT_CREATOR", response.data.data);

      // Return the response for further handling (e.g., showing a success message)
      return response;
    } catch (error) {
      // Log the error to the console
      console.error("Error updating creator:", error);

      // Optionally, handle the error further, e.g., by showing an error notification
      // You might want to re-throw the error or handle it differently depending on your application's needs
      throw error;
    }
  },

  async submitData({ dispatch, commit, rootState }, payload) {
    try {
      commit("SET_SCRAPED_COMPLETED_FLAG", false);
      console.log("submit payload", payload);
      const response = await this.$axios.$post("/api/add-creator", {
        param: payload,
      });
      console.log("response from submitData", response);
  
      // Commit the mutation within the context of the 'authentication' module
     await commit("authentication/SET_PROFILES_REMAINING", response.user.profilesRemaining, { root: true });
  
      // Update authToken and localStorage
      const auth = {
        username: rootState.authentication.username,
        token: rootState.authentication.token,
        roles: rootState.authentication.roles,
        loginId: rootState.authentication.loginId,
        profilesRemaining: response.user.profilesRemaining // Update profilesRemaining
      };
  
      // Commit mutation to update authToken
      commit("authentication/SET_AUTH", auth, {root: true});
  
      // Update localStorage
      localStorage.setItem("authentication", JSON.stringify(auth));

      // update cookie
      Cookies.set('authToken', JSON.stringify(auth), { expires: 7 }); 
  
      await dispatch("scrapeCreatorData");
      commit("SET_SCRAPED_COMPLETED_FLAG", true);
      return { success: true, data: response.data };
    } catch (error) {
      console.error("An error occurred while submitting the data:", error);
      return {
        success: false,
        error: error.response ? error.response.data : "Unknown error",
      };
    }
  },
  

  // based on new URL added scrape the data.
  async scrapeCreatorData({ commit }) {
    try {
      const response = await this.$axios.$post("/api/scrape-creators-data");
      // Assuming the response contains the array of creators under `data.data` based on typical Axios response structure.
      // Adjust the path according to your actual response structure.
      if (response && response.data && response.data.length > 0) {
        commit("SET_SCRAPED_CREATORS", response.data);
      } else {
        // Handle case where no creators are processed or returned
        commit("SET_SCRAPED_CREATORS", []);
      }
    } catch (error) {
      console.error(
        "An error occurred while scraping the creator's data:",
        error
      );
      // Optionally, handle the error more specifically, e.g., by setting an error state
    }
  },

  // filter counter actions:

  updateFilterCounter({ commit }, { type }) {
    if (type === "increment") {
      commit("INCREMENT_FILTER_COUNTER");
    } else if (type === "decrement") {
      commit("DECREMENT_FILTER_COUNTER");
    } else if (type === "reset") {
      commit("RESET_FILTER_COUNTER");
    }
  },

  setSearchType({ commit }, newType) {
    commit("SET_SEARCH_TYPE", newType);
    commit("FILTER_RESULTS");
  },

  setDMLMode({ commit }, mode) {
    return new Promise((resolve) => {
      commit("SET_DML_MODE", mode);
      resolve(); // Ensure the action returns a Promise that resolves
    });
  },

// Generalized action to fetch creators by any category -- used by text buttons
fetchCreatorsByCategory({ commit, state }, payload) {
  const { field, value, page, limit, criteria } = payload;
  if (state.isLoading || state.allDataLoaded) return;

  commit('SET_LOADING', true);

  const endpoint = criteria && criteria.trim() !== ""
    ? `/api/creators/scrollbartextbutton/criteria-category`
    : `/api/creators/scrollbartextbutton/category`;

  this.$axios.get(endpoint, {
    params: { field, value, page, limit, criteria }
  })
  .then(response => {
    //console.log('Full response:', response);
    const { creators, moreDataAvailable } = response.data.data;
    //console.log('creators combined results', creators);
    if (!moreDataAvailable) {
      commit('SET_ALL_DATA_LOADED', true);
    }
    commit(page === 1 ? 'SET_TEXT_SEARCH_RESULTS' : 'APPEND_TEXT_SEARCH_RESULTS', creators);
    commit('SET_LOADING', false);
  })
  .catch(error => {
    console.error(`Error fetching creators by ${field}: ${value}`, error);
    commit('SET_LOADING', false);
  });
},


//set the selected text button index
setSelectedTextButtonIndex({ commit }, index) {
  commit('SET_SELECTED_TEXT_BUTTON_INDEX', index);
},
// set the text button position
setTextButtonScrollLeft({ commit }, scrollLeft) {
  commit('SET_TEXT_BUTTON_SCROLL_LEFT', scrollLeft);
},
// set search bar show state
setShowSearchBar({ commit }, show) {
  commit('SET_SHOW_SEARCH_BAR', show);
},

};
