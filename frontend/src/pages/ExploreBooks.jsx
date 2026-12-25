
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  BookOpen,
  Plus,
  LoaderCircle,
} from "lucide-react";

import api from "../services/api";
import "./ExploreBooks.css";

// ========================================
// NORMALIZE BOOK DATA
// ========================================

const normalizeBook = (data) => {
  const details = data?.book || data || {};
  const volumeInfo = details.volumeInfo || {};

  const openLibraryId =
    details.openLibraryId ||
    (details.source === "Open Library" ? details.id : "") ||
    "";

  const googleBooksId =
    details.googleBooksId ||
    (details.source === "Google Books" ? details.id : "") ||
    "";

  const openLibraryKey = openLibraryId
    .replace("/works/", "")
    .replace("/books/", "");

  const coverCandidates = [
    ...(Array.isArray(details.coverCandidates)
      ? details.coverCandidates
      : []),

    details.coverImage,
    details.image,

    details.imageLinks?.extraLarge,
    details.imageLinks?.large,
    details.imageLinks?.medium,
    details.imageLinks?.thumbnail,

    volumeInfo.imageLinks?.extraLarge,
    volumeInfo.imageLinks?.large,
    volumeInfo.imageLinks?.medium,
    volumeInfo.imageLinks?.thumbnail,

    openLibraryKey
      ? `https://covers.openlibrary.org/b/olid/${openLibraryKey}-L.jpg?default=false`
      : "",

    googleBooksId
      ? `https://books.google.com/books/content?id=${googleBooksId}&printsec=frontcover&img=1&zoom=1&source=gbs_api`
      : "",
  ]
    .filter(Boolean)
    .map((url) => url.replace("http://", "https://"))
    .filter((url, index, array) => array.indexOf(url) === index);

  const rawCategories =
    details.categories ||
    details.category ||
    volumeInfo.categories ||
    [];

  return {
    id: String(
      details.id ||
      details._id ||
      googleBooksId ||
      openLibraryId ||
      ""
    ),

    title: details.title || volumeInfo.title || "",

    authors:
      details.authors ||
      volumeInfo.authors ||
      ["Unknown Author"],

    description:
      details.description ||
      volumeInfo.description ||
      "",

    coverCandidates,
    coverImage: coverCandidates[0] || "",

    publisher:
      details.publisher ||
      volumeInfo.publisher ||
      "",

    publishedDate:
      details.publishedDate ||
      volumeInfo.publishedDate ||
      "",

    categories: Array.isArray(rawCategories)
      ? rawCategories
      : [rawCategories],

    source:
      details.source ||
      (googleBooksId
        ? "Google Books"
        : openLibraryId
          ? "Open Library"
          : ""),

    googleBooksId,
    openLibraryId,
  };
};

// ========================================
// ART BOOK RELEVANCE FILTER
// ========================================

const isRelevantArtBook = (book) => {
  const title = (book.title || "").toLowerCase();

  const bookCategories = (book.categories || [])
    .map((category) => String(category).toLowerCase())
    .filter(Boolean);

  const artKeywords = [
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

  const excludedCategories = [
    "language arts",
    "liberal arts",
    "martial arts",
    "performing arts",
    "public speaking",
  ];

  const hasExcludedCategory = bookCategories.some((category) =>
    excludedCategories.some((excluded) =>
      category.includes(excluded)
    )
  );

  if (hasExcludedCategory) return false;

  const titleMatches = artKeywords.some((keyword) =>
    title.includes(keyword)
  );

  const categoryMatches = bookCategories.some((category) =>
    category === "art" ||
    category.startsWith("art /") ||
    category.startsWith("arts /") ||
    artKeywords.some((keyword) =>
      category.includes(keyword)
    )
  );

  return titleMatches || categoryMatches;
};

// ========================================
// BOOK CATEGORIES
// ========================================

const categories = [
  "All Books",
  "Fiction",
  "Romance",
  "Mystery",
  "Thriller",
  "Fantasy",
  "Horror",
  "Adventure",
  "Science Fiction",
  "Self Help",
  "Motivation",
  "Personal Development",
  "Biography",
  "Autobiography",
  "History",
  "Science",
  "Technology",
  "Education",
  "Business",
  "Finance",
  "Psychology",
  "Philosophy",
  "Religion",
  "Spirituality",
  "Poetry",
  "Classics",
  "Literature",
  "Children's Books",
  "Comics",
  "Graphic Novels",
  "Health",
  "Travel",
  "Cooking",
  "Art",
];

// ========================================
// GET BOOKS FROM API RESPONSE
// ========================================

const getBookResults = (response) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.books)) return data.books;

  if (Array.isArray(data?.items)) return data.items;

  if (Array.isArray(data?.data?.books)) return data.data.books;

  return [];
};

// ========================================
// EXPLORE BOOKS COMPONENT
// ========================================

const ExploreBooks = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const initialCategory = categories.includes(
    location.state?.category
  )
    ? location.state.category
    : "All Books";

  const [searchTerm, setSearchTerm] = useState("");
  const [books, setBooks] = useState([]);

  const [activeCategory, setActiveCategory] =
    useState(initialCategory);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [addingBook, setAddingBook] = useState(null);
  const [message, setMessage] = useState("");

  // ========================================
  // LOAD BOOKS
  // ========================================

  useEffect(() => {
    let isActive = true;

    const loadBooks = async () => {
      try {
        setLoading(true);
        setError("");
        setMessage("");

        const query = searchTerm.trim();

        let response;

        // SEARCH BOOKS
        if (query.length >= 2) {
          response = await api.get("/books/search", {
            params: { q: query },
          });
        }

        // ALL BOOKS
        else if (activeCategory === "All Books") {
          response = await api.get("/books/featured");
        }

        // CATEGORY BOOKS
        else {
          response = await api.get(
            `/books/category/${encodeURIComponent(activeCategory)}`
          );
        }

        const results = getBookResults(response);

        let normalizedBooks = results
          .map(normalizeBook)
          .filter((book) => book.id && book.title);

        // ART CATEGORY FILTER
        if (
          activeCategory === "Art" &&
          query.length < 2
        ) {
          normalizedBooks = normalizedBooks.filter(
            isRelevantArtBook
          );
        }

        if (isActive) {
          setBooks(normalizedBooks);

          if (normalizedBooks.length === 0) {
            console.log(
              `No books found for category: ${activeCategory}`
            );
          }
        }
      } catch (err) {
        console.error(
          "Load books error:",
          err.response?.data || err
        );

        if (isActive) {
          setBooks([]);

          setError(
            err.response?.data?.message ||
            "Unable to load books. Please try again."
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    const query = searchTerm.trim();

    const timer = setTimeout(
      loadBooks,
      query.length >= 2 ? 500 : 0
    );

    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [searchTerm, activeCategory]);

  // ========================================
  // VIEW BOOK DETAILS
  // ========================================

  const handleViewDetails = (book) => {
    const bookData = normalizeBook(book);

    if (!bookData.id || !bookData.title) {
      setMessage("Book details are incomplete.");
      return;
    }

    navigate(`/book/${encodeURIComponent(bookData.id)}`, {
      state: {
        book: bookData,
      },
    });
  };

  // ========================================
  // ADD BOOK TO LIBRARY
  // ========================================

  const handleAddToLibrary = async (book) => {
    const bookData = normalizeBook(book);

    if (!bookData.id || !bookData.title) {
      setMessage("Book ID or title is missing.");
      return;
    }

    try {
      setAddingBook(bookData.id);
      setMessage("");

      const payload = {
        book: bookData,
        status: "Want to Read",
      };

      const response = await api.post("/library", payload);

      setMessage(
        response.data.message ||
        `${bookData.title} added to your library!`
      );
    } catch (err) {
      console.error(
        "Add book error:",
        err.response?.data || err
      );

      setMessage(
        err.response?.data?.message ||
        "Unable to add book. Please try again."
      );
    } finally {
      setAddingBook(null);
    }
  };

  // ========================================
  // SELECT CATEGORY
  // ========================================

  const handleCategoryChange = (category) => {
    setActiveCategory(category);
    setBooks([]);
    setMessage("");
    setError("");
  };

  // ========================================
  // BOOK COVER FALLBACK
  // ========================================

  const handleCoverError = (event, book) => {
    const image = event.currentTarget;
    const candidates = book.coverCandidates || [];

    const currentIndex = Number(
      image.dataset.coverIndex || 0
    );

    const nextIndex = currentIndex + 1;

    if (nextIndex < candidates.length) {
      image.dataset.coverIndex = String(nextIndex);
      image.src = candidates[nextIndex];
    } else {
      image.onerror = null;
      image.src = "/placeholder-book.png";
    }
  };

  // ========================================
  // FILTERED BOOKS
  // ========================================

  const filteredBooks = books;

  // ========================================
  // UI
  // ========================================

  return (
    <div className="explore-page">

      {/* PAGE HEADING */}

      <div className="explore-heading">
        <div>
          <span className="explore-subtitle">
            DISCOVER YOUR NEXT READ
          </span>

          <h1>Explore Books</h1>

          <p>
            Find stories, ideas and adventures waiting for you.
          </p>
        </div>
      </div>

      {/* SEARCH BAR */}

      <div className="explore-search">
        <Search size={21} />

        <input
          type="text"
          placeholder="Search by book title or author..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm("")}
          >
            Clear
          </button>
        )}
      </div>

      {/* CATEGORIES */}

      <section className="explore-filters">
        <div className="filter-heading">
          <SlidersHorizontal size={18} />
          <span>Categories</span>
        </div>

        <div className="category-filters">
          {categories.map((category) => (
            <button
              type="button"
              key={category}
              className={
                activeCategory === category ? "selected" : ""
              }
              onClick={() => handleCategoryChange(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* RESULTS HEADING */}

      <div className="explore-results-heading">
        <h2>
          {searchTerm.trim().length >= 2
            ? "Search Results"
            : activeCategory === "All Books"
              ? "Find Your Favourite Book"
              : activeCategory}
        </h2>

        {!loading && (
          <span>{filteredBooks.length} books found</span>
        )}
      </div>

      {/* SUCCESS MESSAGE */}

      {message && (
        <div className="explore-message">
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div className="explore-error">
          {error}
        </div>
      )}

      {/* LOADING */}

      {loading && (
        <div className="explore-status">
          <LoaderCircle
            className="loading-icon"
            size={28}
          />

          <p>Finding your books...</p>
        </div>
      )}

      {/* BOOKS GRID */}

      {!loading && filteredBooks.length > 0 && (
        <div className="explore-books-grid">
          {filteredBooks.map((book) => (
            <div
              className="explore-book-card"
              key={book.id}
            >
              <div className="explore-book-cover">
                <img
                  src={
                    book.coverCandidates?.[0] ||
                    "/placeholder-book.png"
                  }
                  data-cover-index="0"
                  alt={book.title}
                  onError={(event) =>
                    handleCoverError(event, book)
                  }
                />
              </div>

              <div className="explore-book-info">
                <h3>{book.title}</h3>

                <p>
                  {Array.isArray(book.authors)
                    ? book.authors.join(", ")
                    : book.authors || "Unknown Author"}
                </p>

                <div className="explore-book-actions">
                  <button
                    type="button"
                    className="details-button"
                    onClick={() => handleViewDetails(book)}
                  >
                    <BookOpen size={15} />
                    Details
                  </button>

                  <button
                    type="button"
                    className="add-book-button"
                    disabled={addingBook !== null}
                    onClick={() => handleAddToLibrary(book)}
                  >
                    {addingBook === book.id ? (
                      <LoaderCircle
                        size={15}
                        className="loading-icon"
                      />
                    ) : (
                      <Plus size={15} />
                    )}

                    {addingBook === book.id
                      ? "Adding..."
                      : "Add"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* EMPTY STATE */}

      {!loading &&
        filteredBooks.length === 0 &&
        !error && (
          <div className="explore-empty">
            <span>
              {searchTerm.trim().length >= 2 ? "🔎" : "📚"}
            </span>

            <h3>
              {searchTerm.trim().length >= 2
                ? "No books found"
                : "No books available"}
            </h3>

            <p>
              {searchTerm.trim().length >= 2
                ? "Try another title or author name."
                : `No books are currently available in ${activeCategory}. Please try again later.`}
            </p>
          </div>
        )}

    </div>
  );
};

export default ExploreBooks;
