export default {
  SET_CURRENT_SEARCH(state, { field, value }) {
    state.currentField = field;
    state.currentValue = value;
  },
  // used for infinite scrolling of text button search results
  SET_TEXT_SEARCH_RESULTS(state, results) {
    // filter out duplicates with map
    state.textButtonSearchResults = [...new Map(results.map(creator => [creator.URL, creator])).values()];
  },
  APPEND_TEXT_SEARCH_RESULTS(state, results) {
    const combinedResults = [...state.textButtonSearchResults, ...results];
    // filter out duplicates with map
    state.textButtonSearchResults = [...new Map(combinedResults.map(creator => [creator.URL, creator])).values()];
  },
  // clear text button search results
  CLEAR_TEXT_SEARCH_RESULTS(state) {
    state.textButtonSearchResults = [];
  },
  // set the all data loaded flag.
  SET_ALL_DATA_LOADED(state, payload) {
    state.allDataLoaded = payload;
  },
  SET_LOADING(state, isLoading) {
    state.isLoading = isLoading;
  },
  SET_ALL_CREATORS_LOADED(state, allLoaded) {
    state.allCreatorsLoaded = allLoaded;
  },
  SET_ACCORDION_FILTERED_CREATORS(state, creators) {
    console.log("I fired");
    state.accordionFilteredCreators = creators;
  },
  // set URL flag to true used to notify data entry that the creator already
  // exists in the database.
  SET_URL_FLAG(state, isUrl) {
    state.creatorWithURL = isUrl;
  },
  // set scrapedCreators state to the current scraped creator and others that match the search criteria
  SET_SCRAPED_CREATORS(state, creators) {
    console.log("setting scraped creators", creators);
    state.scrapedCreators.push(creators[0]);
  },
  // Mutation to reset scrapedCreators
  RESET_SCRAPED_CREATORS(state) {
    state.scrapedCreators = [];
  },
  REMOVE_SCRAPED_CREATOR(state, creatorId) {
    console.log("removing scraped ceraor", creatorId);
    const index = state.scrapedCreators.findIndex(
      (creator) => creator._id === creatorId.ID
    );
    if (index !== -1) {
      state.scrapedCreators.splice(index, 1);
    }
  },
  SET_SCRAPED_COMPLETED_FLAG(state, isScraped) {
    state.scrapingCompleted = isScraped;
  },

  // Modify mutations.js
  CLEAR_RESULTS(state) {
    state.creators = [];
  },

  SET_FILTER_COUNTER(state, value) {
    state.filterCounter = value;
  },
  // reset the filters
  RESET_FILTER_COUNTER(state) {
    state.filterCounter = 0;
  },
  CLEAR_SEARCHBAR_RESULTS(state) {
    // Reset the necessary state, for example:
    state.combinedResults.googleResults = [];
    state.combinedResults.bioResults = [];
    state.combinedResults.locationResults = [];
    state.combinedResults.creatorResults = [];
    // Add any other state resets needed for your search functionality
  },
  APPEND_CREATORS(state, creators) {
    const existingURLs = new Set(state.creators.map((c) => c.URL));
    const uniqueCreators = creators.filter((c) => !existingURLs.has(c.URL));
    state.creators = [...state.creators, ...uniqueCreators];
  },
  SET_CURRENT_CREATOR(state, creator) {
    state.currentCreator = creator;
  },
  // set route previous to update mutation
  SET_ROUTE_PREVIOUS_TO_UPDATE(state, route) {
    console.log("previous route", route);
    state.routePreviousToUpdate = route;
  },
  // used for no search results message.
  SET_SEARCH_RESULTS_EMPTY(state, isEmpty) {
    state.searchResultsEmpty = isEmpty;
  },
  //combined search
  SET_COMBINED_CREATORS(
    state,
    { googleResults, bioResults, locationResults, creatorResults }
  ) {
    state.combinedResults.googleResults = googleResults;
    state.combinedResults.bioResults = bioResults;
    state.combinedResults.locationResults = locationResults;
    state.combinedResults.creatorResults = creatorResults;
  },
  // Mutation to set the deletion success flag
  SET_DELETION_FLAG(state, flag) {
    state.deleteCreatorSuccess = flag;
  },
  SET_SEARCH_CRITERIA(state, searchTerms) {
    state.searchCriteria = searchTerms;
  },
  // used for resetting combined results when deleting
  REMOVE_CREATOR_FROM_COMBINED_RESULTS(state, creatorId) {
    // Filter out the deleted creator from each results array
    console.log(
      "attempting to remove creator from combinded reslts",
      creatorId
    );
    state.combinedResults.googleResults = state.combinedResults.googleResults.filter(
      (creator) => creator._id !== creatorId.ID
    );
    state.combinedResults.bioResults = state.combinedResults.bioResults.filter(
      (creator) => creator._id !== creatorId.ID
    );
    state.combinedResults.locationResults = state.combinedResults.locationResults.filter(
      (creator) => creator._id !== creatorId.ID
    );
  },
  // set the currentCreatorFilterMatches with the results of the
  // query to mongo for the number of matching documents matching the
  // currently selected filters
  SET_CURRENT_CREATOR_FILTER_MATCHES(state, count) {
    state.currentCreatorFilterMatches = count;
  },
  // set DMLMode state for the purposes of properly incrementing profilesRemaining
  // for create state, decrement
  // for refesh retain current number
  // for delete, increment
  SET_DML_MODE(state, mode) {
    state.DMLMode = mode;
  },
// set the selected text button index
SET_SELECTED_TEXT_BUTTON_INDEX(state, index) {
  state.selectedTextButtonIndex = index;
},
// set the text button scroll position
SET_TEXT_BUTTON_SCROLL_LEFT(state, scrollLeft) {
  state.textButtonScrollLeft = scrollLeft;
},
// set the show state bool for the search bar:
SET_SHOW_SEARCH_BAR(state, show) {
  state.showSearchBar = show;
},

};
