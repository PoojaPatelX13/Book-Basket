
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Heart,
  LoaderCircle,
  Plus,
} from "lucide-react";

import api from "../services/api";
import "./BookDetails.css";

// ========================================
// NORMALIZE BOOK DATA
// ========================================

const normalizeBook = (data, fallbackId) => {
  const details = data?.book || data || {};
  const volumeInfo = details.volumeInfo || {};

  const description =
    details.description ||
    volumeInfo.description ||
    "";

  const coverCandidates = [
    ...(details.coverCandidates || []),
    details.coverImage,
    details.image,
    details.imageLinks?.extraLarge,
    details.imageLinks?.large,
    details.imageLinks?.thumbnail,
    volumeInfo.imageLinks?.extraLarge,
    volumeInfo.imageLinks?.large,
    volumeInfo.imageLinks?.medium,
    volumeInfo.imageLinks?.thumbnail,
    volumeInfo.imageLinks?.smallThumbnail,
  ]
    .filter(Boolean)
    .map((image) => image.replace("http://", "https://"));

  return {
    id: String(
      details.id ||
      details._id ||
      details.bookId ||
      fallbackId ||
      ""
    ),

    title: details.title || volumeInfo.title || "",

    authors:
      details.authors ||
      volumeInfo.authors ||
      ["Unknown Author"],

    description:
      typeof description === "string"
        ? description
        : description?.value || "",

    coverImage: coverCandidates[0] || "",

    coverCandidates: [...new Set(coverCandidates)],

    publisher:
      details.publisher ||
      volumeInfo.publisher ||
      "",

    publishedDate:
      details.publishedDate ||
      volumeInfo.publishedDate ||
      "",

    categories:
      details.categories ||
      details.category ||
      volumeInfo.categories ||
      [],

    source: details.source || "",
    googleBooksId: details.googleBooksId || "",
    openLibraryId: details.openLibraryId || "",
  };
};

// ========================================
// BOOK DETAILS COMPONENT
// ========================================

const BookDetails = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();

  const initialBook = location.state?.book
    ? normalizeBook(location.state.book, id)
    : null;

  const [book, setBook] = useState(initialBook);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [adding, setAdding] = useState(false);
  const [isFavourite, setIsFavourite] = useState(false);

  // ========================================
  // FETCH COMPLETE BOOK DETAILS
  // ========================================

  useEffect(() => {
    let isActive = true;

    const fetchBookDetails = async () => {
      const currentBook = location.state?.book
        ? normalizeBook(location.state.book, id)
        : null;

      setBook(currentBook);
      setError("");
      setLoading(true);

      try {
        let normalizedBook;

        if (currentBook?.source) {
          let externalId = "";

          if (currentBook.source === "Google Books") {
            externalId =
              currentBook.googleBooksId || currentBook.id;
          } else if (currentBook.source === "Open Library") {
            externalId =
              currentBook.openLibraryId || currentBook.id;
          }

          if (externalId) {
            const response = await api.get(
              "/books/external-details",
              {
                params: {
                  source: currentBook.source,
                  id: externalId,
                },
              }
            );

            const fetchedBook = normalizeBook(
              response.data.book,
              id
            );

            const mergedCoverCandidates = [
              ...(currentBook.coverCandidates || []),
              ...(fetchedBook.coverCandidates || []),
            ];

            normalizedBook = {
              ...currentBook,
              ...fetchedBook,

              id: currentBook.id,
              source: currentBook.source,
              googleBooksId: currentBook.googleBooksId,
              openLibraryId: currentBook.openLibraryId,

              authors:
                fetchedBook.authors?.[0] === "Unknown Author"
                  ? currentBook.authors
                  : fetchedBook.authors,

              description:
                fetchedBook.description ||
                currentBook.description,

              coverImage:
                fetchedBook.coverImage ||
                currentBook.coverImage,

              coverCandidates: [
                ...new Set(mergedCoverCandidates),
              ],

              publisher:
                fetchedBook.publisher ||
                currentBook.publisher,

              publishedDate:
                fetchedBook.publishedDate ||
                currentBook.publishedDate,

              categories:
                fetchedBook.categories?.length
                  ? fetchedBook.categories
                  : currentBook.categories,
            };
          } else {
            normalizedBook = currentBook;
          }
        } else {
          const response = await api.get(`/books/${id}`);

          normalizedBook = normalizeBook(
            response.data.book || response.data,
            id
          );
        }

        if (isActive) {
          setBook(normalizedBook);
        }
      } catch (err) {
        console.error("Fetch book error:", err);

        if (isActive && !currentBook) {
          setError(
            err.response?.data?.message ||
            "Unable to load book details."
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    fetchBookDetails();

    return () => {
      isActive = false;
    };
  }, [id, location.state]);

  // ========================================
  // TRY NEXT AVAILABLE COVER
  // ========================================

  const handleCoverError = (event) => {
    const image = event.currentTarget;
    const candidates = book?.coverCandidates || [];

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
  // ADD BOOK TO LIBRARY
  // ========================================

  const handleAddToLibrary = async () => {
    if (!book) return;

    try {
      setAdding(true);
      setMessage("");

      const bookData = normalizeBook(book, id);

      if (!bookData.id || !bookData.title) {
        setMessage("Book ID or title is missing.");
        return;
      }

      const payload = {
        book: {
          id: bookData.id,
          title: bookData.title,
          authors: bookData.authors,
          description: bookData.description,
          coverImage: bookData.coverImage,
          publisher: bookData.publisher,
          publishedDate: bookData.publishedDate,
          categories: bookData.categories,
        },
        status: "Want to Read",
      };

      const response = await api.post("/library", payload);

      setMessage(
        response.data.message ||
        "Book added to your library successfully!"
      );
    } catch (err) {
      console.error("Add book error:", err.response?.data || err);

      setMessage(
        err.response?.data?.message ||
        "Unable to add book. Please try again."
      );
    } finally {
      setAdding(false);
    }
  };

  // ========================================
  // LOADING SCREEN
  // ========================================

  if (loading) {
    return (
      <div className="book-details-status">
        <LoaderCircle size={30} className="loading-icon" />
        <p>Loading book details...</p>
      </div>
    );
  }

  // ========================================
  // ERROR SCREEN
  // ========================================

  if (error || !book) {
    return (
      <div className="book-details-status">
        <h2>Book not found</h2>

        <p>
          {error || "The requested book could not be found."}
        </p>

        <button onClick={() => navigate("/explore")}>
          <ArrowLeft size={17} />
          Back to Explore
        </button>
      </div>
    );
  }

  // ========================================
  // BOOK INFORMATION
  // ========================================

  const authors = Array.isArray(book.authors)
    ? book.authors.join(", ")
    : book.authors || "Unknown Author";

  const categories = Array.isArray(book.categories)
    ? book.categories.join(", ")
    : book.categories || "Not specified";

  // ========================================
  // BOOK DETAILS UI
  // ========================================

  return (
    <div className="book-details-page">

      <button
        className="back-to-explore"
        onClick={() => navigate("/explore")}
      >
        <ArrowLeft size={18} />
        Back to Explore
      </button>

      <section className="book-details-container">

        <div className="book-details-cover">
          <img
            src={
              book.coverCandidates?.[0] ||
              "/placeholder-book.png"
            }
            data-cover-index="0"
            alt={book.title}
            onError={handleCoverError}
          />
        </div>

        <div className="book-details-info">

          <span className="book-details-label">
            BOOK DETAILS
          </span>

          <h1>{book.title || "Untitled Book"}</h1>

          <p className="book-details-author">
            By {authors}
          </p>

          <div className="book-details-meta">

            <div>
              <BookOpen size={18} />
              <span>{categories}</span>
            </div>

            <div>
              <Calendar size={18} />
              <span>
                {book.publishedDate ||
                  "Publication date unavailable"}
              </span>
            </div>

            <div>
              <span className="meta-label">Publisher:</span>
              <span>{book.publisher || "Not available"}</span>
            </div>

          </div>

          <div className="book-details-actions">

            <button
              className="add-to-library-btn"
              onClick={handleAddToLibrary}
              disabled={adding}
            >
              {adding ? (
                <LoaderCircle
                  size={18}
                  className="loading-icon"
                />
              ) : (
                <Plus size={18} />
              )}

              {adding ? "Adding..." : "Add to My Library"}
            </button>

            <button
              className={`book-favourite-btn ${isFavourite ? "active" : ""
                }`}
              onClick={() => setIsFavourite(!isFavourite)}
              aria-label="Toggle favourite"
            >
              <Heart
                size={20}
                fill={isFavourite ? "currentColor" : "none"}
              />
            </button>

          </div>

          {message && (
            <p className="book-details-message">
              {message}
            </p>
          )}

        </div>
      </section>

      <section className="book-description-section">
        <h2>About This Book</h2>

        <p>
          {book.description ||
            "No description is available for this book."}
        </p>
      </section>

    </div>
  );
};

export default BookDetails;
