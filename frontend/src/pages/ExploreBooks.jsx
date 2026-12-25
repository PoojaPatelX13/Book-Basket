
// Convert different API book formats into one format
const normalizeBook = (data) => {
  const details = data?.book || data || {};
  const volumeInfo = details.volumeInfo || {};

  const openLibraryId = details.openLibraryId || "";

  const openLibraryKey = openLibraryId
    .replace("/works/", "")
    .replace("/books/", "");

  const coverCandidates = [
    details.coverImage,
    details.image,
    details.imageLinks?.thumbnail,
    volumeInfo.imageLinks?.thumbnail,

    openLibraryKey
      ? `https://covers.openlibrary.org/b/olid/${openLibraryKey}-L.jpg?default=false`
      : "",

    details.googleBooksId
      ? `https://books.google.com/books/content?id=${details.googleBooksId}&printsec=frontcover&img=1&zoom=1&source=gbs_api`
      : "",
  ]
    .filter(Boolean)
    .map((url) => url.replace("http://", "https://"))
    .filter((url, index, array) => array.indexOf(url) === index);

  const book = {
    id: String(
      details.id ||
      details._id ||
      details.googleBooksId ||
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

    categories:
      details.categories ||
      details.category ||
      volumeInfo.categories ||
      [],

    // Preserve external API information
    source: details.source || "",
    googleBooksId: details.googleBooksId || "",
    openLibraryId: openLibraryId,
  };

  book.placeholderCover = createBookPlaceholder(book);

  return book;
};
