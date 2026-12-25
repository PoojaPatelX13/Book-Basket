
import Book from "../models/Book.js";

// ========================================
// API CACHE
// ========================================

const apiCache = new Map();
const CACHE_DURATION = 10 * 60 * 1000;

const getCachedData = (key) => {
  const cached = apiCache.get(key);

  if (!cached) return null;

  if (Date.now() - cached.time > CACHE_DURATION) {
    apiCache.delete(key);
    return null;
  }

  return cached.data;
};

const setCachedData = (key, data) => {
  apiCache.set(key, {
    data,
    time: Date.now(),
  });
};

// ========================================
// CATEGORY SEARCH QUERIES
// ========================================

const getCategoryQueries = (category) => {
  const normalized = category.toLowerCase().trim();

  const categoryQueries = {
    fiction: ["fiction", "novels", "short stories"],
    romance: ["romance", "love stories"],
    mystery: ["mystery", "detective fiction"],
    thriller: ["thriller", "suspense"],
    fantasy: ["fantasy", "magic"],
    horror: ["horror", "ghost stories"],
    adventure: ["adventure", "action fiction"],
    "science fiction": ["science fiction", "space fiction"],
    "self help": ["self-help", "self improvement"],
    motivation: ["motivation", "inspiration"],
    "personal development": [
      "personal development",
      "personal growth",
      "self improvement",
    ],
    biography: ["biography", "biographical"],
    autobiography: ["autobiography", "memoirs"],
    history: ["history", "world history"],
    science: ["science", "natural science"],
    technology: ["technology", "computer science"],
    education: ["education", "learning"],
    business: ["business", "management"],
    finance: ["finance", "personal finance"],
    psychology: ["psychology", "human behavior"],
    philosophy: ["philosophy", "ethics"],
    religion: ["religion", "religious studies"],
    spirituality: ["spirituality", "spiritual life"],
    poetry: ["poetry", "poems"],
    classics: ["classics", "classic literature"],
    literature: ["literature", "world literature"],
    "children's books": [
      "juvenile fiction",
      "children's literature",
      "children's books",
    ],
    comics: ["comics", "comic books"],
    "graphic novels": ["graphic novels", "graphic fiction"],
    health: ["health", "wellness"],
    travel: ["travel", "travel guides"],
    cooking: ["cooking", "cookbooks"],
    art: ["art", "drawing", "painting", "graphic design"],
  };

  return categoryQueries[normalized] || [normalized];
};

// ========================================
// FETCH BOOKS FROM GOOGLE BOOKS
// ========================================

const fetchGoogleBooks = async (query) => {
  try {
    const url =
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=30`;

    const response = await fetch(url);

    if (!response.ok) {
      console.log("Google Books API error:", response.status);
      return [];
    }

    const data = await response.json();

    return (data.items || []).map((item) => {
      const info = item.volumeInfo || {};
      const imageLinks = info.imageLinks || {};

      const coverCandidates = [
        imageLinks.extraLarge,
        imageLinks.large,
        imageLinks.medium,
        imageLinks.thumbnail,
        imageLinks.smallThumbnail,
      ]
        .filter(Boolean)
        .map((image) => image.replace("http://", "https://"));

      return {
        id: item.id,
        googleBooksId: item.id,
        title: info.title || "Unknown Title",
        authors: info.authors || ["Unknown Author"],
        description: info.description || "",
        coverImage: coverCandidates[0] || "",
        coverCandidates,
        category: info.categories?.[0] || "General",
        categories: info.categories || [],
        publisher: info.publisher || "",
        publishedDate: info.publishedDate || "",
        isbn: (info.industryIdentifiers || []).map(
          (identifier) => identifier.identifier
        ),
        source: "Google Books",
      };
    });
  } catch (error) {
    console.log("Google Books error:", error.message);
    return [];
  }
};

// ========================================
// FETCH BOOKS FROM OPEN LIBRARY SEARCH
// ========================================

const fetchOpenLibraryBooks = async (query) => {
  try {
    const url =
      `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=30`;

    const response = await fetch(url);

    if (!response.ok) {
      console.log("Open Library API error:", response.status);
      return [];
    }

    const data = await response.json();

    return (data.docs || []).map((book) => {
      const coverImage = book.cover_i
        ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`
        : "";

      return {
        id: book.key || "",
        openLibraryId: book.key || "",
        title: book.title || "Unknown Title",
        authors: book.author_name || ["Unknown Author"],
        description: "",
        coverImage,
        coverCandidates: coverImage ? [coverImage] : [],
        category: book.subject?.[0] || "General",
        categories: book.subject || [],
        publisher: book.publisher?.[0] || "",
        publishedDate: book.first_publish_year
          ? String(book.first_publish_year)
          : "",
        isbn: book.isbn || [],
        source: "Open Library",
      };
    });
  } catch (error) {
    console.log("Open Library error:", error.message);
    return [];
  }
};

// ========================================
// FETCH OPEN LIBRARY BOOKS BY SUBJECT
// ========================================

const fetchOpenLibraryBySubject = async (subject) => {
  try {
    const url =
      `https://openlibrary.org/search.json?subject=${encodeURIComponent(subject)}&limit=30`;

    const response = await fetch(url);

    if (!response.ok) {
      console.log("Open Library subject API error:", response.status);
      return [];
    }

    const data = await response.json();

    return (data.docs || []).map((book) => {
      const coverImage = book.cover_i
        ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`
        : "";

      return {
        id: book.key || "",
        openLibraryId: book.key || "",
        title: book.title || "Unknown Title",
        authors: book.author_name || ["Unknown Author"],
        description: "",
        coverImage,
        coverCandidates: coverImage ? [coverImage] : [],
        category: subject,
        categories: book.subject || [subject],
        publisher: book.publisher?.[0] || "",
        publishedDate: book.first_publish_year
          ? String(book.first_publish_year)
          : "",
        isbn: book.isbn || [],
        source: "Open Library",
      };
    });
  } catch (error) {
    console.log("Open Library subject error:", error.message);
    return [];
  }
};

// ========================================
// REMOVE DUPLICATES AND MERGE BOOK COVERS
// ========================================

const removeDuplicateBooks = (books) => {
  const uniqueBooks = new Map();

  for (const book of books) {
    const title = (book.title || "").toLowerCase().trim();

    const authors = (book.authors || [])
      .map((author) => String(author).toLowerCase().trim())
      .sort()
      .join(",");

    const key = `${title}-${authors}`;

    if (!title || title === "unknown title") continue;

    const existingBook = uniqueBooks.get(key);

    if (!existingBook) {
      const covers = [
        ...(book.coverCandidates || []),
        book.coverImage,
      ].filter(Boolean);

      uniqueBooks.set(key, {
        ...book,
        coverImage: book.coverImage || covers[0] || "",
        coverCandidates: [...new Set(covers)],
      });

      continue;
    }

    const mergedCovers = [
      ...(existingBook.coverCandidates || []),
      ...(book.coverCandidates || []),
      existingBook.coverImage,
      book.coverImage,
    ].filter(Boolean);

    uniqueBooks.set(key, {
      ...existingBook,

      coverImage:
        existingBook.coverImage ||
        book.coverImage ||
        mergedCovers[0] ||
        "",

      coverCandidates: [...new Set(mergedCovers)],

      description:
        existingBook.description || book.description || "",

      publisher:
        existingBook.publisher || book.publisher || "",

      publishedDate:
        existingBook.publishedDate || book.publishedDate || "",

      isbn:
        existingBook.isbn?.length
          ? existingBook.isbn
          : book.isbn || [],
    });
  }

  return Array.from(uniqueBooks.values());
};

// ========================================
// ART BOOK RELEVANCE FILTER
// ========================================

const isRelevantArtBook = (book) => {
  const title = (book.title || "").toLowerCase();

  const categories = (book.categories || [])
    .map((item) => String(item).toLowerCase());

  const keywords = [
    "drawing",
    "painting",
    "fine art",
    "fine arts",
    "art history",
    "visual art",
    "visual arts",
    "graphic design",
    "illustration",
    "photography",
    "sculpture",
    "watercolor",
    "watercolour",
    "sketching",
    "printmaking",
    "digital art",
    "contemporary art",
    "modern art",
    "traditional art",
    "art techniques",
    "art education",
    "oil painting",
    "acrylic painting",
    "calligraphy",
  ];

  const excluded = [
    "language arts",
    "liberal arts",
    "martial arts",
    "performing arts",
    "public speaking",
  ];

  if (
    categories.some((category) =>
      excluded.some((word) => category.includes(word))
    )
  ) {
    return false;
  }

  const titleMatch = keywords.some((word) =>
    title.includes(word)
  );

  const categoryMatch = categories.some((category) =>
    category === "art" ||
    category.startsWith("art /") ||
    category.startsWith("arts /") ||
    keywords.some((word) => category.includes(word))
  );

  return titleMatch || categoryMatch;
};

// ========================================
// FEATURED BOOK RELEVANCE FILTER
// ========================================

const isRelevantFeaturedBook = (book) => {
  const title = (book.title || "").toLowerCase().trim();

  if (!title || title === "unknown title") return false;

  const excludedKeywords = [
    "workbook",
    "answer key",
    "teacher's guide",
    "study guide",
    "test preparation",
    "exam preparation",
    "sample papers",
    "question papers",
    "album",
    "journal",
  ];

  if (
    excludedKeywords.some((word) => title.includes(word))
  ) {
    return false;
  }

  return true;
};

// ========================================
// FETCH BOOKS FROM BOTH SOURCES WITH CACHE
// ========================================

const fetchBooksFromSources = async (query) => {
  const cacheKey = `books:${query.toLowerCase().trim()}`;

  const cached = getCachedData(cacheKey);

  if (cached) return cached;

  const [googleBooks, openLibraryBooks] = await Promise.all([
    fetchGoogleBooks(query),
    fetchOpenLibraryBooks(query),
  ]);

  const combinedBooks = removeDuplicateBooks([
    ...googleBooks,
    ...openLibraryBooks,
  ]);

  const result = {
    books: combinedBooks,
    sources: {
      googleBooks: googleBooks.length,
      openLibrary: openLibraryBooks.length,
    },
  };

  if (combinedBooks.length > 0) {
    setCachedData(cacheKey, result);
  }

  return result;
};

// ========================================
// GET ALL BOOKS FROM MONGODB
// ========================================

export const getAllBooks = async (req, res) => {
  try {
    const books = await Book.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: books.length,
      books,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// SEARCH BOOKS
// ========================================

export const searchBooks = async (req, res) => {
  try {
    const query = req.query.q;

    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a book title or author name.",
      });
    }

    console.log("Searching for:", query);

    const result = await fetchBooksFromSources(query.trim());

    console.log("Google Books results:", result.sources.googleBooks);
    console.log("Open Library results:", result.sources.openLibrary);
    console.log("Combined results:", result.books.length);

    res.status(200).json({
      success: true,
      query,
      count: result.books.length,
      sources: result.sources,
      books: result.books,
    });
  } catch (error) {
    console.error("Search error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to search books.",
      error: error.message,
    });
  }
};

// ========================================
// GET FEATURED BOOKS
// ========================================

export const getFeaturedBooks = async (req, res) => {
  try {
    const result = await fetchBooksFromSources("bestselling books");

    const filteredBooks = result.books.filter(
      isRelevantFeaturedBook
    );

    res.status(200).json({
      success: true,
      count: filteredBooks.length,
      books: filteredBooks,
    });
  } catch (error) {
    console.error("Featured books error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load popular books.",
    });
  }
};

// ========================================
// GET BOOKS BY CATEGORY
// ========================================

export const getBooksByCategory = async (req, res) => {
  try {
    const category = (req.params.category || "").trim();

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "Please provide a book category.",
      });
    }

    const normalizedCategory = category.toLowerCase();

    const cacheKey = `category:${normalizedCategory}`;

    const cached = getCachedData(cacheKey);

    if (cached) {
      return res.status(200).json(cached);
    }

    console.log("Loading category:", category);

    const searchQueries = getCategoryQueries(category);

    // Fetch all category searches from both APIs.
    const results = await Promise.all(
      searchQueries.map(async (subject) => {
        const [googleBooks, openLibraryBooks] =
          await Promise.all([
            fetchGoogleBooks(`subject:${subject}`),
            fetchOpenLibraryBySubject(subject),
          ]);

        return [...googleBooks, ...openLibraryBooks];
      })
    );

    const allBooks = results.flat();

    let uniqueBooks = removeDuplicateBooks(allBooks);

    if (normalizedCategory === "art") {
      uniqueBooks = uniqueBooks.filter(isRelevantArtBook);
    }

    const responseData = {
      success: true,
      category,
      count: uniqueBooks.length,
      books: uniqueBooks,
    };

    if (uniqueBooks.length > 0) {
      setCachedData(cacheKey, responseData);
    }

    console.log(
      `${category}: ${uniqueBooks.length} books found`
    );

    res.status(200).json(responseData);
  } catch (error) {
    console.error("Category books error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load category books.",
      error: error.message,
    });
  }
};

// ========================================
// ADD A NEW BOOK
// ========================================

export const addBook = async (req, res) => {
  try {
    const book = await Book.create(req.body);

    res.status(201).json({
      success: true,
      message: "Book added successfully.",
      book,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// GET BOOK BY MONGODB ID
// ========================================

export const getBookById = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    res.status(200).json({
      success: true,
      book,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// GET FULL DETAILS FROM EXTERNAL APIs
// ========================================

export const getExternalBookDetails = async (req, res) => {
  try {
    const { source, id } = req.query;

    if (!source || !id) {
      return res.status(400).json({
        success: false,
        message: "Book source and ID are required.",
      });
    }

    let bookDetails;

    // ------------------------------------
    // GOOGLE BOOKS DETAILS
    // ------------------------------------

    if (source === "Google Books") {
      const response = await fetch(
        `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(id)}`
      );

      if (!response.ok) {
        return res.status(response.status).json({
          success: false,
          message: "Unable to fetch Google Books details.",
        });
      }

      const data = await response.json();
      const info = data.volumeInfo || {};
      const imageLinks = info.imageLinks || {};

      const coverCandidates = [
        imageLinks.extraLarge,
        imageLinks.large,
        imageLinks.medium,
        imageLinks.thumbnail,
        imageLinks.smallThumbnail,
      ]
        .filter(Boolean)
        .map((image) => image.replace("http://", "https://"));

      bookDetails = {
        title: info.title || "",
        authors: info.authors || ["Unknown Author"],
        description: info.description || "",
        coverImage: coverCandidates[0] || "",
        coverCandidates,
        publisher: info.publisher || "",
        publishedDate: info.publishedDate || "",
        categories: info.categories || [],
      };
    }

    // ------------------------------------
    // OPEN LIBRARY DETAILS + EDITION COVERS
    // ------------------------------------

    else if (source === "Open Library") {
      const key = id.startsWith("/")
        ? id
        : `/works/${id}`;

      const response = await fetch(
        `https://openlibrary.org${key}.json`
      );

      if (!response.ok) {
        return res.status(response.status).json({
          success: false,
          message: "Unable to fetch Open Library details.",
        });
      }

      const data = await response.json();

      let publisher = "";
      let publishedDate = data.publish_date || "";

      if (Array.isArray(data.publishers)) {
        publisher = data.publishers.find(Boolean) || "";
      }

      const coverCandidates = [];

      if (Array.isArray(data.covers)) {
        data.covers.forEach((coverId) => {
          if (coverId) {
            coverCandidates.push(
              `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
            );
          }
        });
      }

      // Fetch edition covers.
      if (key.startsWith("/works/")) {
        try {
          const editionsResponse = await fetch(
            `https://openlibrary.org${key}/editions.json?limit=50`
          );

          if (editionsResponse.ok) {
            const editionsData = await editionsResponse.json();
            const editions = editionsData.entries || [];

            for (const edition of editions) {
              if (Array.isArray(edition.covers)) {
                edition.covers.forEach((coverId) => {
                  if (coverId) {
                    coverCandidates.push(
                      `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
                    );
                  }
                });
              }

              if (!publisher && Array.isArray(edition.publishers)) {
                publisher =
                  edition.publishers.find(Boolean) || "";
              }

              if (!publishedDate && edition.publish_date) {
                publishedDate = edition.publish_date;
              }

              if (
                coverCandidates.length >= 10 &&
                publisher &&
                publishedDate
              ) {
                break;
              }
            }
          } else {
            console.log(
              "Open Library editions API error:",
              editionsResponse.status
            );
          }
        } catch (error) {
          console.log(
            "Open Library editions error:",
            error.message
          );
        }
      }

      const uniqueCoverCandidates = [
        ...new Set(coverCandidates),
      ];

      bookDetails = {
        title: data.title || "",
        authors: ["Unknown Author"],
        description:
          typeof data.description === "string"
            ? data.description
            : data.description?.value || "",
        coverImage: uniqueCoverCandidates[0] || "",
        coverCandidates: uniqueCoverCandidates,
        publisher,
        publishedDate,
        categories: data.subjects || [],
      };
    }

    // ------------------------------------
    // INVALID SOURCE
    // ------------------------------------

    else {
      return res.status(400).json({
        success: false,
        message: "Unsupported book source.",
      });
    }

    res.status(200).json({
      success: true,
      book: bookDetails,
    });
  } catch (error) {
    console.error("External book details error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch complete book details.",
    });
  }
};

// ========================================
// UPDATE BOOK
// ========================================

export const updateBook = async (req, res) => {
  try {
    const book = await Book.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Book updated successfully.",
      book,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// DELETE BOOK
// ========================================

export const deleteBook = async (req, res) => {
  try {
    const book = await Book.findByIdAndDelete(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Book deleted successfully.",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};
