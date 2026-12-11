//db.creator.findOne({ URL: "https://onlyfans.com/bentleeofficial" });

//const { db } = require("./server/api/modules/ofcreators/models/creatorModel");

// db.logins.updateOne(
//   { _id: ObjectId("65beeb3dd6bc90cdec6a23bb") },
//   { $push: { roles: "Admin" } }
// );
// const searchTerm = 'Tij'
// db.creator.find({
//     Location: { $regex: searchTerm, $options: "i" },
//   });

// db.logins.update(
//    { _id: ObjectId("6627c0cd79c7fc0e351faec7") }, // Match the document with the specified _id
//    { $set: { profilesRemaining: 3 } } // Set the profilesRemaining field to 3
//  )

//  db.logins.findOne({
//   _id: ObjectId("6627c0cd79c7fc0e351faec7")
//  })
  


//db.creator.deleteOne({ _id: ObjectId("65f888b79cb01774f196bc7f") });
//db.creator.findOne({ URL: "https://onlyfans.com/sabrinafrencharabgirl" });
//db.creator.findOne({ URL: "https://onlyfans.com/kittenginger" });
//db.creator.findById("650e03e8be61c49d406d466f");
//db.creator.findOne({ URL: "https://onlyfans.com/samantha_twin" });
//db.creator.findOne({ URL: "https://onlyfans.com/skylarmaexo" });
//db.creator.find({ URL: "https://onlyfans.com/kellycampbell" });
//db.creator.find({ Creator: null });
//db.creator.findOne({ URL: "https://onlyfans.com/rosabrighid" });

//db.creator.createIndex({ BioKeywords: "text" });

//https://thumbs.onlyfans.com/media/files/thumbs/c144/j/jr/jr3/jr3docdlujy0jmr5y1fsucf4ohaljs6i1583968800/R2HNGMYX_normal.jpg?Tag=2&amp;Expires=1706297705&amp;Signature=XC7NSsgQwnkgS~NdOiriroee4bSR0TUOKHwsPWyiWsgGebaZg-F2P505cSQiX~p8C20-J~df7ItjZf4W9pllyBGzzyOTYDVkzMdUG93PqZSuuMnU-ZVlwW8uBz5xPRue2u5eM9VnZ7Ba0RbVL-3e~IYfCsOr2cK7Wwdi3nS67JAiz~edTSWGzr72Y6-REta7frnyQcFbec2huCdWUWtLdKgF4-mobyoEmPYPLyXmL~aZgZ7ptph3xXpmLchc6J~GVNSAMe44SMz8ufMLERoqUz6yNy8BsiDxAP0mvx55zD2sMPxzqUhs8v7CSL2SZWk3l3JPsYSO8BqbYwEuFxznMQ__&amp;Key-Pair-Id=K2WKEE5OAFHPJ8
//https://thumbs.onlyfans.com/media/files/thumbs/c144/j/jr/jr3/jr3docdlujy0jmr5y1fsucf4ohaljs6i1583968800/R2HNGMYX_normal.jpg?Tag=2&Expires=1706294505&Signature=S34vC3k7A9CB26M1rz1C3cy0rp8RLOgqzeTPN~dqhIZfSvoloJTZ9P7SS2wxME2v97jISQVXAbynvzYh49p9G9YbImCJ7k6JZN0AGyw9cL5k0KohozLKfi1afoyM7zhs~gKvA8bR~nSdZ4yc0yT-UZdoTOsREjb0QUnGNErCnJPQm6FdrwiJiyG6eoMqQ7l4vpHNcypU9c14D~xcVQAdh-jiLfL1~PtAcVBpq~0lxMzUUS0IFmIH5yQAxHo8QKhZEnklbz8GGsphsyhVb7IlkSEGNIsiChngBpBKuGn0qwHXS9G2QqVcpA~t2Kr2NhgKYAK1KbEjvG2Ic8Am1pGXcw__&Key-Pair-Id=K2WKEE5OAFHPJ8

//"BioKeywords": "Let’s have some fun 💫 Keep it between us 😏\n💫fun content\n💫even more fun content\n💫solo content\n💫monkeybars 🍑\n💫new content always available 😈\n\n© 2022 Adam  BY THESE LAWS.",

// db.creator.updateMany(
//     { Location: { $ne: null } }, // Match documents where location is not null
//     [{
//       $set: {
//         SearchTerms: {
//           $concatArrays: [
//             "$SearchTerms", // Preserves the existing SearchTerms array
//             // Adds "Location: " followed by the location string if location is not an empty string
//             [{ $cond: [{ $ne: ["$Location", ""] }, { $concat: ["Location: ", "$Location"] }, ""] }]
//           ]
//         }
//       }
//     }]
// )

// db.creator.updateMany(
//     { Location: { $ne: null } }, // Match documents where location is not null
//     [{
//         $set: {
//             SearchTerms: {
//                 $filter: {
//                     input: "$SearchTerms", // The array to filter
//                     as: "term", // Variable name for the array element
//                     cond: { $ne: ["$$term", { $concat: ["$Location", ":"] }] } // Condition to filter out the location
//                 }
//             }
//         }
//     }]
// )
// db.creator.find().forEach(function(doc) {
//     if (doc.SearchTerms && doc.SearchTerms.length === 1) {
//       // Split the single string in the array into multiple elements
//       var newSearchTerms = doc.SearchTerms[0].split(", ");
//       // Update the document with the new array of terms
//       db.creator.updateOne(
//         { _id: doc._id },
//         { $set: { SearchTerms: newSearchTerms } }
//       );
//     }
//   });

// db.creator.updateOne(
//     { URL: "https://onlyfans.com/milfapalooza" }, // Replace with the specific URL you're targeting
//     { $set: { SearchTerms: ["Milf", "Curvy", "Creamy"] } } // Action: set SearchTerms to an empty array
//   );

// db.creator.updateMany(
//   { Profile: "Old" }, // Match documents where the accept array contains "fizz"
//   { $set: { "Profile.$[elem]": "MILF" } }, // Replace "fizz" with "buzz"
//   { arrayFilters: [{ elem: "Old" }] } // Array filter to only replace "fizz"
// );

//db.creator.find({ login: ObjectId("6627c0cd79c7fc0e351faec7") }).pretty();


//db.creator.find({ Tattoos: { $ne: [] } })

// db.creator.aggregate([
//     { $sample: { size: 10 } }
//   ])
  

// db.creator.find(
//     { Tattoos: { $exists: true, $not: { $size: 0 } } },
//     { URL: 1, Tattoos: 1, Tattoo: 1, _id: 0 }
//   )

// db.creator.updateMany(
//     { $or: [{ Tattoos: { $exists: false } }, { Tattoos: { $size: 0 } }, { Tattoos: ["None"] }, { Tattoos: ["None "] }] },
//     { $set: { Tattoo: false } }
//   )
  

  
// db.creator.updateMany(
//   { "Ethnicity": "Arabe" },
//   { $set: { "Gender": "Arab" } }
// )

// db.creator.updateMany(
//   { login: { $exists: false } },
//   { $set: { login: { $oid: "6596ea3392fbd11226a0e499" } } }
// )

//db.creator.find({ login: ObjectId("6596ea3392fbd11226a0e499") }).pretty()










