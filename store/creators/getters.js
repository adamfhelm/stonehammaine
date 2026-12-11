export default {
  /**
   * Retrieves a filtered list of unique creators based on combined search results.
   * This getter first checks if there are any results from the searches performed
   * on different criteria (Google, Bio, Location). If search results are present,
   * it combines these results into a single array, ensuring that each creator appears
   * only once despite potentially being found in multiple search categories. This
   * is achieved by using a Map to filter out duplicate creators based on their unique
   * identifier (_id). If no search results are available, it defaults to returning
   * the initial list of all creators. If there are accordionFilteredCreators results,
   * it processes these results, ensuring that creators found in multiple ethnicities
   * are not duplicated.
   *
   * @param {Object} state - The Vuex state object containing both the initial list
   * of creators, the combined search results across different criteria, and the
   * accordionFilteredCreators results.
   * @returns {Array} A list of unique creators, either filtered from search results,
   * the accordionFilteredCreators, or the initial full list from the state if no
   * search or accordion results are found.
   */

  filteredCreators: (state) => {
    // Check if there are any search results
    const hasSearchResults =
      state.combinedResults.googleResults.length > 0 ||
      state.combinedResults.bioResults.length > 0 ||
      state.combinedResults.locationResults.length > 0 ||
      state.combinedResults.creatorResults.length > 0;

    // Check if there's accordion results
    const hasAccordionResults = state.accordionFilteredCreators.length > 0;

    if (hasSearchResults) {
      // Combine all search results into one array
      const combinedResults = [
        ...state.combinedResults.googleResults,
        ...state.combinedResults.bioResults,
        ...state.combinedResults.locationResults,
        ...state.combinedResults.creatorResults,
      ];

      // Use a Map to filter out duplicates based on a unique identifier (_id assumed here)
      const uniqueResultsMap = new Map(
        combinedResults.map((creator) => [creator._id, creator])
      );

      // Convert the Map values back to an array
      return Array.from(uniqueResultsMap.values());
    } else if (hasAccordionResults) {
      // Flatten the accordion results
      const flattenedAccordionResults = state.accordionFilteredCreators.reduce(
        (acc, current) => {
          const ethnicityResults = Object.values(current)[0].creators; // Assuming the first value is the results object
          return acc.concat(ethnicityResults);
        },
        []
      );

      // Filter out duplicates from flattened accordion results
      const uniqueAccordionResultsMap = new Map(
        flattenedAccordionResults.map((creator) => [creator._id, creator])
      );

      // Convert the Map values back to an array
      return Array.from(uniqueAccordionResultsMap.values());
    }

    // Return the initial list of creators if no search results
    return state.creators;
  },
  // getter for the currently selected text button index.
  getSelectedTextButtonIndex: (state) => state.selectedTextButtonIndex,
  // getter for the text button scroll location
  getTextButtonScrollLeft: (state) => state.textButtonScrollLeft,
};
