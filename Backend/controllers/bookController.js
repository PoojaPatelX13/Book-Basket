
import Book from "../models/Book.js";

// ========================================
// FETCH BOOKS FROM GOOGLE BOOKS AND OPEN LIBRARY
// ========================================

const fetchBooksFromSources = async (query) => {
  let googleBooks = [];
  let openLibraryBooks = [];

  // 1. Google Books API
  try {
    const googleURL =
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=30`;

    const googleResponse = await fetch(googleURL);

    if (googleResponse.ok) {
      const googleData = await googleResponse.json();

      googleBooks = (googleData.items || []).map((item) => {
        const info = item.volumeInfo || {};

        return {
          id: item.id,
          googleBooksId: item.id,
          title: info.title || "Unknown Title",
          authors: info.authors || ["Unknown Author"],
          description: info.description || "",
          coverImage:
            info.imageLinks?.thumbnail?.replace("http://", "https://") || "",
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
    } else {
      console.log("Google Books API error:", googleResponse.status);
    }
  } catch (error) {
    console.log("Google Books error:", error.message);
  }

  // 2. Open Library API
  try {
    const openLibraryURL =
      `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=30`;

    const openLibraryResponse = await fetch(openLibraryURL);

    if (openLibraryResponse.ok) {
      const openLibraryData = await openLibraryResponse.json();

      openLibraryBooks = (openLibraryData.docs || []).map((book) => ({
        id: book.key || "",
        openLibraryId: book.key || "",
        title: book.title || "Unknown Title",
        authors: book.author_name || ["Unknown Author"],
        description: "",
        coverImage: book.cover_i
          ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`
          : "",
        category: book.subject?.[0] || "General",
        categories: book.subject || [],
        publisher: book.publisher?.[0] || "",
        publishedDate: book.first_publish_year
          ? String(book.first_publish_year)
          : "",
        isbn: book.isbn || [],
        source: "Open Library",
      }));
    } else {
      console.log("Open Library API error:", openLibraryResponse.status);
    }
  } catch (error) {
    console.log("Open Library error:", error.message);
  }

  // 3. Combine results and remove duplicates
  const combinedBooks = [...googleBooks];

  for (const openBook of openLibraryBooks) {
    const isDuplicate = combinedBooks.some((googleBook) => {
      const sameTitle =
        googleBook.title.toLowerCase() === openBook.title.toLowerCase();

      const googleAuthors = googleBook.authors.map((author) =>
        author.toLowerCase()
      );

      const openAuthors = openBook.authors.map((author) =>
        author.toLowerCase()
      );

      const sameAuthor = googleAuthors.some((author) =>
        openAuthors.includes(author)
      );

      return sameTitle && sameAuthor;
    });

    if (!isDuplicate) {
      combinedBooks.push(openBook);
    }
  }

  return {
    books: combinedBooks,
    sources: {
      googleBooks: googleBooks.length,
      openLibrary: openLibraryBooks.length,
    },
  };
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
    const result = await fetchBooksFromSources(
      "bestselling popular books"
    );

    res.status(200).json({
      success: true,
      count: result.books.length,
      books: result.books,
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
    const category = req.params.category;

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "Please provide a book category.",
      });
    }

    const result = await fetchBooksFromSources(category);

    res.status(200).json({
      success: true,
      category,
      count: result.books.length,
      books: result.books,
    });
  } catch (error) {
    console.error("Category books error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load category books.",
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

    // Google Books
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

      bookDetails = {
        title: info.title || "",
        authors: info.authors || ["Unknown Author"],
        description: info.description || "",
        coverImage:
          info.imageLinks?.thumbnail?.replace("http://", "https://") || "",
        publisher: info.publisher || "",
        publishedDate: info.publishedDate || "",
        categories: info.categories || [],
      };
    }

    // Open Library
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

      bookDetails = {
        title: data.title || "",
        authors: ["Unknown Author"],
        description:
          typeof data.description === "string"
            ? data.description
            : data.description?.value || "",
        coverImage: data.covers?.[0]
          ? `https://covers.openlibrary.org/b/id/${data.covers[0]}-L.jpg`
          : "",
        publisher: "",
        publishedDate: "",
        categories: data.subjects || [],
      };
    }

    // Unsupported source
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
