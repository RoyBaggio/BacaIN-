// =====================================
// BACA.IN JAVASCRIPT
// =====================================


// ICONS
lucide.createIcons();


// =====================================
// DARK MODE
// =====================================

const themeToggle = document.getElementById("themeToggle");

themeToggle.addEventListener("click", function () {

    document.body.classList.toggle("dark");

    const isDark = document.body.classList.contains("dark");

    localStorage.setItem("bacaTheme", isDark ? "dark" : "light");

    themeToggle.innerHTML = isDark
        ? '<i data-lucide="sun"></i>'
        : '<i data-lucide="moon"></i>';

    lucide.createIcons();

});

if (localStorage.getItem("bacaTheme") === "dark") {
    document.body.classList.add("dark");
    themeToggle.innerHTML = '<i data-lucide="sun"></i>';
    lucide.createIcons();
}


// =====================================
// DOCUMENT READER
// =====================================

const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");
const documentContent = document.getElementById("documentContent");
const documentStatus = document.getElementById("documentStatus");

let extractedText = "";
let currentUtterance = null;
let textChunks = [];
let chunkIndex = 0;
let isPaused = false;
let currentDocumentKey = "";
let currentDocumentTitle = "";

if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}


fileInput.addEventListener("change", async function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const extension = file.name.split(".").pop().toLowerCase();
    if (!["pdf", "txt"].includes(extension)) {
        alert("Format file tidak didukung.");
        fileInput.value = "";
        return;
    }
    try {
        speechSynthesis.cancel();
        extractedText = "";
        currentPdf = null;
        currentDocumentKey = "upload:" + file.name + ":" + file.size + ":" + file.lastModified;
        currentDocumentTitle = file.name;
        currentPageNumber = 1;
        isPaused = false;
        chunkIndex = 0;
        fileName.textContent = file.name;
        documentStatus.textContent = "Processing...";
        documentContent.className = "document-content";
        documentContent.textContent = "Loading document...";
        pdfToolbar.style.display = "none";
        playBtn.disabled = pauseBtn.disabled = stopBtn.disabled = true;
        if (extension === "txt") {
            extractedText = await file.text();
            if (!extractedText.trim()) throw new Error("File TXT kosong atau tidak memiliki teks.");
            documentContent.className = "document-content text-document";
            documentContent.textContent = extractedText;
            documentStatus.textContent = "Document Ready";
            ttsStatus.textContent = "Document successfully loaded. Ready to listen.";
            playBtn.disabled = pauseBtn.disabled = stopBtn.disabled = false;
        } else {
            await loadPdfData(await file.arrayBuffer());
            renderBookmarks();
        }
    } catch (error) {
        documentStatus.textContent = "Failed";
        documentContent.textContent = error.message || "Gagal memproses dokumen.";
        ttsStatus.textContent = "Unable to load document.";
        console.error("Document load error:", error);
        alert("Gagal membaca dokumen: " + (error.message || error));
    }
});

// TEXT TO SPEECH
// =====================================

const playBtn = document.getElementById("playBtn");
const pauseBtn = document.getElementById("pauseBtn");
const stopBtn = document.getElementById("stopBtn");

const speedSelect = document.getElementById("speedSelect");
const voiceSelect = document.getElementById("voiceSelect");

const ttsStatus = document.getElementById("ttsStatus");

// ================================
// PDF VIEWER VARIABLES
// ================================

let currentPdf = null;
let pdfScale = 1;
let currentPageNumber = 1;
let pdfRenderToken = 0;

const pdfToolbar = document.getElementById("pdfToolbar");

const currentPageLabel = document.getElementById("currentPage");
const totalPagesLabel = document.getElementById("totalPages");

const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");

const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomInBtn = document.getElementById("zoomInBtn");

const zoomLevel = document.getElementById("zoomLevel");
const savePageBookmarkBtn = document.getElementById("savePageBookmarkBtn");


function updatePdfToolbar() {

    if (!currentPdf) return;

    currentPageLabel.textContent = currentPageNumber;
    totalPagesLabel.textContent = currentPdf.numPages;

    zoomLevel.textContent = Math.round(pdfScale * 100) + "%";

    prevPageBtn.disabled = currentPageNumber <= 1;
    nextPageBtn.disabled = currentPageNumber >= currentPdf.numPages;

    zoomOutBtn.disabled = pdfScale <= 0.6;
    zoomInBtn.disabled = pdfScale >= 2;

}


// ================================
// RENDER PDF PAGES
// ================================

async function renderPdfPages() {

    if (!currentPdf) return;

    const renderToken = ++pdfRenderToken;

    documentContent.className = "document-content pdf-document";

    documentContent.innerHTML =
        '<div class="pdf-pages" id="pdfPages"></div>';

    const pagesContainer = document.getElementById("pdfPages");

    for (let pageNumber = 1; pageNumber <= currentPdf.numPages; pageNumber++) {

        if (renderToken !== pdfRenderToken) return;

        const page = await currentPdf.getPage(pageNumber);

        const viewport = page.getViewport({
            scale: pdfScale
        });

        const canvas = document.createElement("canvas");

        const context = canvas.getContext("2d");

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const pageWrapper = document.createElement("div");

        pageWrapper.className = "pdf-page";
        pageWrapper.id = "pdf-page-" + pageNumber;

        pageWrapper.appendChild(canvas);

        pagesContainer.appendChild(pageWrapper);

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;

    }

    updatePdfToolbar();
    if (window.IntersectionObserver) {
        if (window.pdfPageObserver) window.pdfPageObserver.disconnect();
        window.pdfPageObserver = new IntersectionObserver(function (entries) {
            const visible = entries.filter(entry => entry.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
            if (visible) {
                const pageNo = Number(visible.target.id.replace("pdf-page-", ""));
                if (pageNo) currentPageNumber = pageNo;
                updatePdfToolbar();
            }
        }, { root: documentContent, threshold: [0.25, 0.5, 0.75] });
        document.querySelectorAll(".pdf-page").forEach(page => window.pdfPageObserver.observe(page));
    }
}


// ================================
// LOAD PDF
// ================================

async function loadPdfData(data) {

    if (!window.pdfjsLib) {
        throw new Error("PDF.js gagal dimuat.");
    }

    currentPdf = await pdfjsLib.getDocument({
        data: new Uint8Array(data)
    }).promise;

    extractedText = "";

    // Ambil teks untuk kebutuhan TTS
    for (let i = 1; i <= currentPdf.numPages; i++) {

        const page = await currentPdf.getPage(i);

        const content = await page.getTextContent();

        const pageText = content.items
            .map(function (item) {
                return item.str;
            })
            .join(" ");

        extractedText += "\n\n" + pageText;

    }

    if (!extractedText.trim()) {
        throw new Error("PDF tidak memiliki teks yang dapat dibaca untuk TTS.");
    }

    currentPageNumber = 1;
    pdfScale = 1;

    pdfToolbar.style.display = "flex";
    savePageBookmarkBtn.disabled = false;

    await renderPdfPages();

    playBtn.disabled = false;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;

    documentStatus.textContent = "PDF Ready";

    ttsStatus.textContent =
        "PDF siap dibaca. Tekan Play jika ingin mendengarkan.";

}


// ================================
// PDF NAVIGATION
// ================================

prevPageBtn.addEventListener("click", function () {

    if (currentPdf && currentPageNumber > 1) {

        currentPageNumber--;

        updatePdfToolbar();

        document.getElementById("pdf-page-" + currentPageNumber)
            .scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

    }

});


nextPageBtn.addEventListener("click", function () {

    if (currentPdf && currentPageNumber < currentPdf.numPages) {

        currentPageNumber++;

        updatePdfToolbar();

        document.getElementById("pdf-page-" + currentPageNumber)
            .scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

    }

});


// ================================
// PDF ZOOM
// ================================

zoomOutBtn.addEventListener("click", async function () {

    if (currentPdf && pdfScale > 0.6) {

        pdfScale = Math.max(0.6, Number((pdfScale - 0.2).toFixed(1)));

        await renderPdfPages();

    }

});


zoomInBtn.addEventListener("click", async function () {

    if (currentPdf && pdfScale < 2) {

        pdfScale = Math.min(2, Number((pdfScale + 0.2).toFixed(1)));

        await renderPdfPages();

    }

});


function loadVoices() {

    const voices = speechSynthesis.getVoices();

    voiceSelect.innerHTML = "";

    const defaultOption = document.createElement("option");

    defaultOption.value = "";
    defaultOption.textContent = "Default Voice";

    voiceSelect.appendChild(defaultOption);

    voices.forEach(function (voice, index) {

        const option = document.createElement("option");

        option.value = index;
        option.textContent = voice.name + " (" + voice.lang + ")";

        voiceSelect.appendChild(option);

    });

}

loadVoices();

if ("onvoiceschanged" in speechSynthesis) {
    speechSynthesis.onvoiceschanged = loadVoices;
}


function splitText(text, maxLength = 180) {

    const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];

    const chunks = [];

    let current = "";

    sentences.forEach(function (sentence) {

        if ((current + sentence).length > maxLength && current) {

            chunks.push(current);

            current = "";

        }

        current += sentence;

    });

    if (current.trim()) {
        chunks.push(current);
    }

    return chunks;

}


function speakNext() {

    if (chunkIndex >= textChunks.length) {

        ttsStatus.textContent = "Reading completed.";

        currentUtterance = null;

        return;

    }

    currentUtterance = new SpeechSynthesisUtterance(
        textChunks[chunkIndex]
    );

    currentUtterance.rate = Number(speedSelect.value);

    const voices = speechSynthesis.getVoices();

    if (voiceSelect.value !== "") {

        currentUtterance.voice = voices[Number(voiceSelect.value)];

    }

    currentUtterance.lang = "id-ID";

    currentUtterance.onend = function () {

        if (!isPaused) {

            chunkIndex++;

            speakNext();

        }

    };

    currentUtterance.onerror = function (event) {

        if (event.error !== "canceled" && event.error !== "interrupted") {
            ttsStatus.textContent = "TTS error: " + event.error;
        }

    };

    speechSynthesis.speak(currentUtterance);

    ttsStatus.textContent =
        "Reading part " + (chunkIndex + 1) + " of " + textChunks.length;

}


playBtn.addEventListener("click", function () {

    if (!extractedText.trim()) {

        alert("Upload dokumen terlebih dahulu.");

        return;

    }

    if (!("speechSynthesis" in window)) {

        alert("Browser tidak mendukung Text-to-Speech.");

        return;

    }

    if (speechSynthesis.paused && isPaused) {

        isPaused = false;

        speechSynthesis.resume();

        ttsStatus.textContent = "Resuming audio...";

        return;

    }

    speechSynthesis.cancel();

    textChunks = splitText(extractedText);

    chunkIndex = 0;

    isPaused = false;

    speakNext();

});


pauseBtn.addEventListener("click", function () {

    if (speechSynthesis.speaking && !speechSynthesis.paused) {

        speechSynthesis.pause();

        isPaused = true;

        ttsStatus.textContent = "Audio paused.";

    }

});


stopBtn.addEventListener("click", function () {

    speechSynthesis.cancel();

    isPaused = false;

    chunkIndex = 0;

    currentUtterance = null;

    ttsStatus.textContent = "Audio stopped.";

});
 

// =====================================
// EBOOK LIBRARY - LOCAL PDF
// =====================================

const bookGrid = document.getElementById("bookGrid");
const bookSearch = document.getElementById("bookSearch");
const categoryFilter = document.getElementById("categoryFilter");

let searchTimer = null;

const books = [
    {
        title: "Adik Kecil Dan Kucing",
        author: "Belum diisi",
        category: "Cerita Anak",
        pdf: "books/Adik Kecil Dan Kucing.pdf",
        cover: "covers/Adik Kecil Dan Kucing-Covers.png"
    },
    {
        title: "Bolang Sahabat Alam",
        author: "Belum diisi",
        category: "Cerita Anak",
        pdf: "books/Bolang Sahabat Alam.pdf",
        cover: "covers/Bolang Sahabat Alam-Covers.png"
    },
    {
        title: "Cerita Putri Gema",
        author: "Belum diisi",
        category: "Dongeng",
        pdf: "books/Cerita Putri Gema.pdf",
        cover: "covers/Cerita Putri Gema-Covers.png"
    },
    {
        title: "Kiti dan Balon Udara",
        author: "Belum diisi",
        category: "Cerita Anak",
        pdf: "books/Kiti dan Balon Udara.pdf",
        cover: "covers/Kiti dan Balon Udara-Covers.png"
    },
    {
        title: "Mimpi Loni",
        author: "Belum diisi",
        category: "Cerita Anak",
        pdf: "books/Mimpi Loni.pdf",
        cover: "covers/Mimpi Loni-Covers.png"
    },
    {
        title: "Uli ingin sendiri",
        author: "Belum diisi",
        category: "Cerita Anak",
        pdf: "books/Uli ingin sendiri.pdf",
        cover: "covers/Uli ingin sendiri-Covers.png"
    }
];


// =====================================
// BOOKMARKS: favorite books and saved PDF pages
const BOOKMARK_STORAGE_KEY = "bacainBookmarks";
const bookmarkList = document.getElementById("bookmarkList");
const bookmarkCount = document.getElementById("bookmarkCount");

function getBookmarks() {
    try {
        const value = JSON.parse(localStorage.getItem(BOOKMARK_STORAGE_KEY) || '{"favorites":[],"pages":[]}');
        return { favorites: Array.isArray(value.favorites) ? value.favorites : [], pages: Array.isArray(value.pages) ? value.pages : [] };
    } catch (error) {
        return { favorites: [], pages: [] };
    }
}
function saveBookmarks(data) {
    localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(data));
    renderBookmarks();
    renderBooks();
}
function isFavorite(book) {
    return getBookmarks().favorites.some(item => item.pdf === book.pdf);
}
function toggleFavorite(book) {
    const data = getBookmarks();
    const i = data.favorites.findIndex(item => item.pdf === book.pdf);
    if (i >= 0) data.favorites.splice(i, 1);
    else data.favorites.push({ title: book.title, pdf: book.pdf });
    saveBookmarks(data);
}
function addCurrentPageBookmark() {
    if (!currentPdf || !currentDocumentKey) return;
    const data = getBookmarks();
    if (data.pages.some(item => item.documentKey === currentDocumentKey && item.page === currentPageNumber)) {
        alert("Halaman ini sudah tersimpan di bookmark.");
        return;
    }
    data.pages.push({ documentKey: currentDocumentKey, title: currentDocumentTitle || fileName.textContent, page: currentPageNumber });
    saveBookmarks(data);
    ttsStatus.textContent = "Page " + currentPageNumber + " saved to bookmarks.";
}
function removeBookmark(type, key) {
    const data = getBookmarks();
    if (type === "favorite") data.favorites = data.favorites.filter(item => item.pdf !== key);
    else data.pages = data.pages.filter(item => item.documentKey + ":" + item.page !== key);
    saveBookmarks(data);
}
function safeBookmarkText(value) {
    return String(value || "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
}
function renderBookmarks() {
    const data = getBookmarks();
    const total = data.favorites.length + data.pages.length;
    bookmarkCount.textContent = total + " saved";
    bookmarkList.innerHTML = "";
    if (!total) {
        bookmarkList.innerHTML = '<p class="bookmark-empty">No bookmarks yet. Save a favorite book or a page while reading.</p>';
        return;
    }
    data.favorites.forEach(item => {
        const row = document.createElement("div");
        row.className = "bookmark-item";
        const label = document.createElement("div");
        label.innerHTML = '<strong>★ ' + safeBookmarkText(item.title) + '</strong><span>Favorite book</span>';
        const actions = document.createElement("div");
        actions.className = "bookmark-actions";
        const read = document.createElement("button");
        read.textContent = "Read";
        read.addEventListener("click", () => {
            const book = books.find(entry => entry.pdf === item.pdf);
            if (book) readBook(book);
        });
        const remove = document.createElement("button");
        remove.textContent = "Remove";
        remove.addEventListener("click", () => removeBookmark("favorite", item.pdf));
        actions.append(read, remove);
        row.append(label, actions);
        bookmarkList.appendChild(row);
    });
    data.pages.forEach(item => {
        const row = document.createElement("div");
        row.className = "bookmark-item";
        const label = document.createElement("div");
        label.innerHTML = '<strong>▣ ' + safeBookmarkText(item.title) + '</strong><span>Page ' + item.page + '</span>';
        const actions = document.createElement("div");
        actions.className = "bookmark-actions";
        const go = document.createElement("button");
        go.textContent = "Go to page";
        go.disabled = item.documentKey !== currentDocumentKey || !currentPdf;
        go.title = go.disabled ? "Reopen this document to use the page bookmark" : "Jump to saved page";
        go.addEventListener("click", () => {
            currentPageNumber = item.page;
            updatePdfToolbar();
            const target = document.getElementById("pdf-page-" + item.page);
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        const remove = document.createElement("button");
        remove.textContent = "Remove";
        remove.addEventListener("click", () => removeBookmark("page", item.documentKey + ":" + item.page));
        actions.append(go, remove);
        row.append(label, actions);
        bookmarkList.appendChild(row);
    });
}
savePageBookmarkBtn.addEventListener("click", addCurrentPageBookmark);

// DISPLAY BOOKS
// =====================================

function renderBooks() {

    const keyword = bookSearch.value.toLowerCase();
    const category = categoryFilter.value;

    const filteredBooks = books.filter(function (book) {

        const matchesSearch =
            book.title.toLowerCase().includes(keyword) ||
            book.author.toLowerCase().includes(keyword);

        const matchesCategory =
            category === "all" || book.category === category;

        return matchesSearch && matchesCategory;

    });

    bookGrid.innerHTML = "";

    if (filteredBooks.length === 0) {
        bookGrid.innerHTML = "<p>Buku tidak ditemukan.</p>";
        return;
    }

    filteredBooks.forEach(function (book) {

        const card = document.createElement("div");
        card.className = "book-card";

        const cover = document.createElement("div");
        cover.className = "book-cover";

        const coverImage = document.createElement("img");
        coverImage.src = book.cover;
        coverImage.alt = "Cover " + book.title;
        coverImage.loading = "lazy";
        coverImage.onerror = function () {
            coverImage.remove();
            cover.textContent = "📚";
            cover.classList.add("no-cover");
        };
        cover.appendChild(coverImage);

        const info = document.createElement("div");
        info.className = "book-info";

        const title = document.createElement("h3");
        title.textContent = book.title;

        const author = document.createElement("p");
        author.textContent = book.author + " • " + book.category;

        const button = document.createElement("button");
        button.textContent = "Read Book";

        button.addEventListener("click", function () {
            readBook(book);
        });
        const favoriteButton = document.createElement("button");
        favoriteButton.type = "button";
        favoriteButton.className = "favorite-book-btn";
        favoriteButton.textContent = isFavorite(book) ? "★ Bookmarked" : "☆ Add Bookmark";
        favoriteButton.addEventListener("click", () => toggleFavorite(book));

        info.appendChild(title);
        info.appendChild(author);
        info.appendChild(button);
        info.appendChild(favoriteButton);

        card.appendChild(cover);
        card.appendChild(info);

        bookGrid.appendChild(card);

    });

    lucide.createIcons();

}


// =====================================
// READ LOCAL PDF
// =====================================

async function readBook(book) {

    try {

        documentStatus.textContent = "Loading PDF...";

        ttsStatus.textContent = "Opening book...";
        currentDocumentKey = "library:" + book.pdf;
        currentDocumentTitle = book.title;

        // Hentikan audio sebelumnya
        speechSynthesis.cancel();

        extractedText = "";

        isPaused = false;
        chunkIndex = 0;

        currentPdf = null;

        pdfToolbar.style.display = "none";

        playBtn.disabled = true;
        pauseBtn.disabled = true;
        stopBtn.disabled = true;

        documentContent.className = "document-content";

        documentContent.textContent = "Loading PDF document...";

        // Ambil PDF lokal
        const response = await fetch(encodeURI(book.pdf));

        if (!response.ok) {
            throw new Error("PDF tidak ditemukan. HTTP " + response.status);
        }

        const buffer = await response.arrayBuffer();

        // Render PDF dan ambil teks untuk TTS
        await loadPdfData(buffer);
        renderBookmarks();

        fileName.textContent = book.title;

        documentContent.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

    }

    catch (error) {

        documentStatus.textContent = "Failed";

        ttsStatus.textContent = "Failed to load book.";

        console.error("PDF Reading Error:", error);

        alert("Gagal membuka buku:\n" + error.message);

    }

}


// =====================================
// SEARCH BOOKS
// =====================================

bookSearch.addEventListener("input", function () {

    clearTimeout(searchTimer);

    searchTimer = setTimeout(function () {
        renderBooks();
    }, 300);

});


// =====================================
// CATEGORY FILTER
// =====================================

categoryFilter.innerHTML = `
    <option value="all">Semua Kategori</option>
    <option value="Cerita Anak">Cerita Anak</option>
    <option value="Dongeng">Dongeng</option>
`;

categoryFilter.addEventListener("change", renderBooks);


// =====================================
// INITIAL LOAD
// =====================================

renderBooks();
renderBookmarks();


// =====================================
// BOOKSTORE MAPS
// =====================================

let map = L.map("map").setView([-6.9147, 107.6098], 12);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
}).addTo(map);

let userMarker = null;

let storeMarkers = [];


function setMapStatus(message) {

    document.getElementById("mapStatus").textContent = message;

}


function locateUser() {

    if (!navigator.geolocation) {

        setMapStatus("Browser tidak mendukung GPS.");

        return;

    }

    setMapStatus("Getting your location...");

    navigator.geolocation.getCurrentPosition(

        function (position) {

            const lat = position.coords.latitude;

            const lng = position.coords.longitude;

            map.setView([lat, lng], 14);

            if (userMarker) {
                map.removeLayer(userMarker);
            }

            userMarker = L.marker([lat, lng])
                .addTo(map)
                .bindPopup("Your Location")
                .openPopup();

            setMapStatus("Your location successfully detected.");

        },

        function (error) {

            setMapStatus("Location unavailable. Please allow location access.");

        },

        {
            enableHighAccuracy: true,
            timeout: 10000
        }

    );

}


document.getElementById("locateBtn").addEventListener("click", locateUser);


// =====================================
// SEARCH NEARBY BOOKSTORES
// =====================================

async function searchBookstores() {

    if (!userMarker) {

        setMapStatus("Please detect your location first.");

        locateUser();

        return;

    }

    setMapStatus("Searching nearby bookstores...");

    const position = userMarker.getLatLng();

    const lat = position.lat;

    const lng = position.lng;

    const query = `
        [out:json][timeout:25];
        (
            node["shop"="books"](around:5000,${lat},${lng});
            way["shop"="books"](around:5000,${lat},${lng});
            relation["shop"="books"](around:5000,${lat},${lng});
        );
        out center tags;
    `;

    try {

        const response = await fetch(
        "https://ovp.dresel.systems/api-as/interpreter",
         {
        method: "POST",
        body: new URLSearchParams({
            data: query
        })
      }
        );

        if (!response.ok) {
            throw new Error("Overpass API Error: HTTP " + response.status);
        }

        const data = await response.json();

        if (data.remark) {
         throw new Error(data.remark);
}

        storeMarkers.forEach(function (marker) {
            map.removeLayer(marker);
        });

        storeMarkers = [];

        const storeList = document.getElementById("storeList");

        storeList.innerHTML = "";

        if (data.elements.length === 0) {

            setMapStatus("No bookstores found within 5 km.");

            return;

        }

        data.elements.forEach(function (store) {

            const storeLat = store.lat || store.center?.lat;

            const storeLng = store.lon || store.center?.lon;

            if (storeLat === undefined || storeLng === undefined) {
                return;
            }

            const name = store.tags.name || "Unnamed Bookstore";

            const marker = L.marker([storeLat, storeLng])
                .addTo(map)
                .bindPopup("<b>" + name + "</b>");

            storeMarkers.push(marker);

            const item = document.createElement("div");

            item.className = "store-item";

            const heading = document.createElement("h4");

            heading.textContent = name;

            const description = document.createElement("p");

            description.textContent =
                store.tags["addr:street"] || "Address not available";

            const link = document.createElement("a");

            link.textContent = "Get Directions →";

            link.href =
                "https://www.google.com/maps/dir/?api=1&destination=" +
                storeLat + "," + storeLng;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            item.appendChild(heading);

            item.appendChild(description);

            item.appendChild(link);

            storeList.appendChild(item);

        });

        setMapStatus(
            data.elements.length + " bookstore locations found."
        );

    }

     catch (error) {

    setMapStatus("Unable to retrieve bookstore data.");

    console.error("Bookstore API Error:", error);

    }

}


document.getElementById("searchStoreBtn").addEventListener(
    "click",
    searchBookstores
);




// =====================================
// SCAN TO SPEECH (OCR)
// =====================================

const scanImageInput = document.getElementById("scanImageInput");
const scanCamera = document.getElementById("scanCamera");
const scanCaptureCanvas = document.getElementById("scanCaptureCanvas");
const scanImagePreview = document.getElementById("scanImagePreview");
const startCameraBtn = document.getElementById("startCameraBtn");
const captureImageBtn = document.getElementById("captureImageBtn");
const stopCameraBtn = document.getElementById("stopCameraBtn");
const runOcrBtn = document.getElementById("runOcrBtn");
const useScanTextBtn = document.getElementById("useScanTextBtn");
const scanTextResult = document.getElementById("scanTextResult");
const ocrResultStatus = document.getElementById("ocrResultStatus");
const ocrProgressWrap = document.getElementById("ocrProgressWrap");
const ocrProgressBar = document.getElementById("ocrProgressBar");
const ocrPercent = document.getElementById("ocrPercent");
const ocrStatus = document.getElementById("ocrStatus");

let scanImageSource = null;
let scanCameraStream = null;

function setScanImage(source) {
    scanImageSource = source;
    scanImagePreview.src = source;
    scanImagePreview.hidden = false;
    scanCamera.hidden = true;
    runOcrBtn.disabled = false;
    scanTextResult.value = "";
    useScanTextBtn.disabled = true;
    ocrResultStatus.textContent = "Image ready for OCR";
}

scanImageInput.addEventListener("change", function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Please select a valid image file.");
        scanImageInput.value = "";
        return;
    }

    if (file.size > 12 * 1024 * 1024) {
        alert("Image is too large. Please choose an image smaller than 12 MB.");
        scanImageInput.value = "";
        return;
    }

    const reader = new FileReader();
    reader.onload = function () {
        setScanImage(reader.result);
    };
    reader.onerror = function () {
        ocrResultStatus.textContent = "Unable to read image";
    };
    reader.readAsDataURL(file);
});

async function stopScanCamera() {
    if (scanCameraStream) {
        scanCameraStream.getTracks().forEach(function (track) { track.stop(); });
        scanCameraStream = null;
    }
    scanCamera.srcObject = null;
    scanCamera.hidden = true;
    startCameraBtn.disabled = false;
    captureImageBtn.disabled = true;
    stopCameraBtn.disabled = true;
}

startCameraBtn.addEventListener("click", async function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Camera access is not supported by this browser. Use localhost or HTTPS, or upload an image instead.");
        return;
    }

    try {
        scanCameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false
        });
        scanCamera.srcObject = scanCameraStream;
        scanCamera.hidden = false;
        scanImagePreview.hidden = true;
        await scanCamera.play();
        startCameraBtn.disabled = true;
        captureImageBtn.disabled = false;
        stopCameraBtn.disabled = false;
        runOcrBtn.disabled = true;
        ocrResultStatus.textContent = "Camera is ready";
    } catch (error) {
        console.error("Camera Error:", error);
        alert("Cannot access camera. Please allow camera permission or use Upload Image.");
    }
});

captureImageBtn.addEventListener("click", function () {
    if (!scanCamera.videoWidth || !scanCamera.videoHeight) {
        alert("Camera is not ready yet. Please try again.");
        return;
    }

    scanCaptureCanvas.width = scanCamera.videoWidth;
    scanCaptureCanvas.height = scanCamera.videoHeight;
    const context = scanCaptureCanvas.getContext("2d");
    context.drawImage(scanCamera, 0, 0, scanCaptureCanvas.width, scanCaptureCanvas.height);
    setScanImage(scanCaptureCanvas.toDataURL("image/jpeg", 0.92));
    stopScanCamera();
});

stopCameraBtn.addEventListener("click", stopScanCamera);

runOcrBtn.addEventListener("click", async function () {
    if (!scanImageSource) return;
    if (!window.Tesseract) {
        alert("OCR engine failed to load. Check your internet connection and reload the page.");
        return;
    }

    runOcrBtn.disabled = true;
    useScanTextBtn.disabled = true;
    ocrProgressWrap.hidden = false;
    ocrProgressBar.style.width = "0%";
    ocrPercent.textContent = "0%";
    ocrStatus.textContent = "Starting OCR...";
    ocrResultStatus.textContent = "Processing image...";

    try {
        const result = await Tesseract.recognize(scanImageSource, "ind+eng", {
            logger: function (message) {
                if (message.status) ocrStatus.textContent = message.status;
                if (typeof message.progress === "number") {
                    const percent = Math.round(message.progress * 100);
                    ocrProgressBar.style.width = percent + "%";
                    ocrPercent.textContent = percent + "%";
                }
            }
        });

        const recognizedText = (result.data.text || "").trim();
        scanTextResult.value = recognizedText;

        if (!recognizedText) {
            ocrResultStatus.textContent = "No text detected";
            ocrStatus.textContent = "Try a clearer image with better lighting.";
            return;
        }

        ocrProgressBar.style.width = "100%";
        ocrPercent.textContent = "100%";
        ocrStatus.textContent = "OCR completed. You can edit the result.";
        ocrResultStatus.textContent = "Text recognized successfully";
        useScanTextBtn.disabled = false;
    } catch (error) {
        console.error("OCR Error:", error);
        ocrResultStatus.textContent = "OCR failed";
        ocrStatus.textContent = "Could not recognize this image. Please try again.";
        alert("OCR failed. Please check your connection and try another image.");
    } finally {
        runOcrBtn.disabled = false;
    }
});

scanTextResult.addEventListener("input", function () {
    useScanTextBtn.disabled = !scanTextResult.value.trim();
});

useScanTextBtn.addEventListener("click", function () {
    const text = scanTextResult.value.trim();
    if (!text) return;

    // Reuse the existing PDF/TXT Text-to-Speech pipeline.
    speechSynthesis.cancel();
    extractedText = text;
    currentDocumentKey = "scan:" + Date.now();
    currentDocumentTitle = "Scanned image text";
    textChunks = [];
    chunkIndex = 0;
    isPaused = false;
    currentUtterance = null;
    currentPdf = null;
    pdfToolbar.style.display = "none";
    documentContent.className = "document-content text-document";
    documentContent.textContent = text;
    fileName.textContent = "Scanned image text";
    documentStatus.textContent = "Scan text ready";
    ttsStatus.textContent = "Scanned text loaded. Press Play to listen.";
    playBtn.disabled = false;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;

    documentContent.scrollIntoView({ behavior: "smooth", block: "center" });
});

window.addEventListener("beforeunload", function () {
    if (scanCameraStream) {
        scanCameraStream.getTracks().forEach(function (track) { track.stop(); });
    }
});


// =====================================
// END
// =====================================