export default () => ({
  // State: Holds the central data of the creators store, including lists of creators, search results, and UI state indicators.
  creators: [],
  combinedResults: {
    // Holds search results from different sources (Google, bio, location).
    googleResults: [],
    bioResults: [],
    locationResults: [],
    creatorResults: [],
  },
  isLoading: false, // for application load states spinners etc.
  accordionFilteredCreators: [], // Creators filtered by accordion selections.
  searchResultsEmpty: false, // Initially false, indicating that search results are not empty
  creatorWithURL: false, // creator with this url exists in database
  scrapedCreators: [], // Holds creators obtained from scraping.
  currentCreator: {}, // Holds the current creator being viewed.
  currentValue: '', // Holds the current search value from the text search buttons, example "White", "Black", etc.
  currentField: '', // Holds the current search field from the text search buttons, exampe Ethnicity, Age, etc.
  allDataLoaded: false, // Initially false, indicating that all data has not been loaded when clicking on the text search buttons.
  scrapingCompleted: true,
  deleteCreatorSuccess: false, // This flag will track whether the deletion was successful
  routePreviousToUpdate: {},
  searchCriteria: "",
  // search bar show state
  showSearchBar: true,
  // used for the filters pseudo selector
  filterCounter: 0,
  // used for the number of creators that match the current filter criteria
  currentCreatorFilterMatches: 0,
  DMLMode: "",
  // state associated with text button search scrollbar
  textButtonSearchResults: [],
  // state associated with text button selection state
  selectedTextButtonIndex: 0,
  // state associated with text button location
  textButtonScrollLeft: 0,
 
});
